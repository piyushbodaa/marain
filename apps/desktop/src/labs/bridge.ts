import type {
  ApiConfig,
  EnvironmentInfo,
  ExportProjectResult,
  OpenPathResult,
  ProviderCallRequest,
  ProviderCallResponse,
  SafeCommandResult,
  Zero2AIBridgeAPI,
} from './types';

const DEFAULT_BROWSER_WORKSPACE = '~/Marain-Projects';
const SHELL_META_RE = /[&|;><`$()\r\n\0\\*?]/;
const CONTROL_CHAR_RE = /[\x00-\x08\x0b-\x1f\x7f]/;
const BLOCKED_CMD_RE =
  /\b(rm|rmdir|sudo|su|mkfs|dd|shutdown|reboot|poweroff|halt|kill|pkill|killall|chmod|chown|mv\s+\/|curl|wget|nc|netcat|ssh|scp|bash|sh|zsh|dash|fish|python|python3|perl|ruby|php|eval|exec)\b/i;
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;
const SENSITIVE_DOT_SEGMENT_RE = /^\.(ssh|gnupg|aws|kube|docker|netrc|bashrc|zshrc|profile|git)$/i;

function getRawBridge(): Partial<Zero2AIBridgeAPI> | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.marain ?? window.zero2ai;
}

export function isDesktopBridgeAvailable(): boolean {
  const api = getRawBridge();
  return Boolean(api && typeof api.exportProject === 'function');
}

export function isByokReady(apiConfig: ApiConfig): boolean {
  return (
    apiConfig.mode === 'byok' &&
    (apiConfig.provider === 'ollama' ||
      Boolean(apiConfig.hasSavedKey) ||
      apiConfig.apiKey.trim().length > 0)
  );
}

export function sanitizeFolderName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'my-marain-project';
}

export function escapeInlineStyle(css: string): string {
  return css.replace(/<\/style/gi, '<\\/style');
}

export function escapeInlineScript(js: string): string {
  return js.replace(/<\/script/gi, '<\\/script');
}

function triggerBrowserDownload(
  filename: string,
  content: string,
  mime = 'text/html;charset=utf-8'
): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}

export async function exportProject(
  folderName: string,
  files: Record<string, string>
): Promise<ExportProjectResult> {
  const safeName = sanitizeFolderName(folderName);
  const api = getRawBridge();

  if (api?.exportProject) {
    try {
      const res = await api.exportProject(safeName, files);
      return { ...res, simulated: false };
    } catch (err) {
      return {
        ok: false,
        path: '',
        error: err instanceof Error ? err.message : 'Failed to export project via desktop bridge.',
      };
    }
  }

  // Graceful web preview fallback: download standalone index.html if present, else a combined text bundle
  const primaryHtml = files['index.html'];
  const downloadFilename = primaryHtml ? `${safeName}.html` : `${safeName}.txt`;
  let downloaded = false;

  if (primaryHtml) {
    let bundled = primaryHtml;
    if (files['styles.css']) {
      const safeCss = escapeInlineStyle(files['styles.css']);
      const styleLinkRe = /<link[^>]*href=["'](?:\.\/)?styles\.css["'][^>]*>/i;
      if (styleLinkRe.test(bundled)) {
        bundled = bundled.replace(styleLinkRe, () => `<style>\n${safeCss}\n</style>`);
      } else if (/<\/head>/i.test(bundled)) {
        bundled = bundled.replace(/<\/head>/i, () => `<style>\n${safeCss}\n</style>\n</head>`);
      } else {
        bundled = `<style>\n${safeCss}\n</style>\n${bundled}`;
      }
    }
    const jsEntry = files['script.js'] || files['app.js'];
    if (jsEntry) {
      const safeJs = escapeInlineScript(jsEntry);
      const scriptTagRe = /<script[^>]*src=["'](?:\.\/)?(?:script|app)\.js["'][^>]*>\s*<\/script>/i;
      if (scriptTagRe.test(bundled)) {
        bundled = bundled.replace(scriptTagRe, () => `<script>\n${safeJs}\n</script>`);
      } else if (/<\/body>/i.test(bundled)) {
        bundled = bundled.replace(/<\/body>/i, () => `<script>\n${safeJs}\n</script>\n</body>`);
      } else {
        bundled = `${bundled}\n<script>\n${safeJs}\n</script>`;
      }
    }
    downloaded = triggerBrowserDownload(downloadFilename, bundled, 'text/html;charset=utf-8');
  } else {
    const combined = Object.entries(files)
      .map(([file, text]) => `=== ${file} ===\n${text}\n`)
      .join('\n');
    downloaded = triggerBrowserDownload(downloadFilename, combined, 'text/plain;charset=utf-8');
  }

  if (!downloaded) {
    return {
      ok: false,
      path: '',
      error: `Could not trigger browser download for ${downloadFilename}. Launch the Marain Studio Desktop app to save directly to disk.`,
      simulated: true,
    };
  }

  return {
    ok: true,
    path: `${DEFAULT_BROWSER_WORKSPACE}/${safeName} (downloaded as ${downloadFilename} in browser preview)`,
    simulated: true,
  };
}

export async function openPath(targetPath: string): Promise<OpenPathResult> {
  const api = getRawBridge();
  if (api?.openPath) {
    try {
      return await api.openPath(targetPath);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not open folder.',
      };
    }
  }
  return {
    ok: false,
    error: 'Opening local folders is available inside the Marain Studio Desktop app.',
  };
}

export async function getEnvironmentInfo(): Promise<EnvironmentInfo> {
  const api = getRawBridge();
  if (api?.getEnvironmentInfo) {
    try {
      const info = await api.getEnvironmentInfo();
      return { ...info, isDesktopApp: true };
    } catch {
      // Fall through to safe fallback
    }
  }
  return {
    platform: 'web-preview',
    homeDir: '/home/learner',
    defaultWorkspace: DEFAULT_BROWSER_WORKSPACE,
    installedTools: {
      node: false,
      git: false,
      claude: false,
      ollama: false,
    },
    isDesktopApp: false,
  };
}

// Safe simulated Linux command fallback when running in web preview outside Electron
function createInitialSimDirs(): Set<string> {
  return new Set<string>([DEFAULT_BROWSER_WORKSPACE, `${DEFAULT_BROWSER_WORKSPACE}/demo-site`]);
}

let simDirs = createInitialSimDirs();

export function resetSimulatedSandbox(): void {
  simDirs = createInitialSimDirs();
}

function normalizeSimCwd(rawCwd?: string): string {
  const candidate = (rawCwd || DEFAULT_BROWSER_WORKSPACE).trim().replace(/\/+$/, '');
  if (!candidate || candidate === '~' || candidate === '~/Zero2AI-Projects') {
    return DEFAULT_BROWSER_WORKSPACE;
  }
  if (candidate.startsWith('~/Zero2AI-Projects/')) {
    return `${DEFAULT_BROWSER_WORKSPACE}${candidate.slice('~/Zero2AI-Projects'.length)}`;
  }
  if (candidate === DEFAULT_BROWSER_WORKSPACE || candidate.startsWith(`${DEFAULT_BROWSER_WORKSPACE}/`)) {
    return candidate;
  }
  return DEFAULT_BROWSER_WORKSPACE;
}

function resolveSimulatedRelativePath(
  currentDir: string,
  rawTarget: string
): { ok: true; path: string; segmentsFromRoot: string[] } | { ok: false; error: string } {
  const target = rawTarget.trim();
  if (!target) {
    return { ok: false, error: 'Missing path argument.' };
  }
  if (target.startsWith('/') || /^[a-zA-Z]:/.test(target)) {
    return {
      ok: false,
      error: `Blocked for safety: paths must stay inside ${DEFAULT_BROWSER_WORKSPACE}.`,
    };
  }

  let baseSegments: string[];
  let relPart: string;

  if (target === '~' || target === DEFAULT_BROWSER_WORKSPACE || target === '~/Zero2AI-Projects') {
    return { ok: true, path: DEFAULT_BROWSER_WORKSPACE, segmentsFromRoot: [] };
  } else if (target.startsWith(`${DEFAULT_BROWSER_WORKSPACE}/`)) {
    baseSegments = [];
    relPart = target.slice(DEFAULT_BROWSER_WORKSPACE.length + 1);
  } else if (target.startsWith('~/')) {
    return {
      ok: false,
      error: `Blocked for safety: paths must stay inside ${DEFAULT_BROWSER_WORKSPACE}.`,
    };
  } else {
    baseSegments =
      currentDir === DEFAULT_BROWSER_WORKSPACE
        ? []
        : currentDir.slice(DEFAULT_BROWSER_WORKSPACE.length + 1).split('/').filter(Boolean);
    relPart = target;
  }

  const parts = relPart.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  const resolved = [...baseSegments];

  for (const seg of parts) {
    if (seg === '..') {
      if (resolved.length === 0) {
        return {
          ok: false,
          error: `Blocked for safety: cannot navigate above ${DEFAULT_BROWSER_WORKSPACE}.`,
        };
      }
      resolved.pop();
      continue;
    }
    if (!SAFE_SEGMENT_RE.test(seg) || SENSITIVE_DOT_SEGMENT_RE.test(seg)) {
      return {
        ok: false,
        error: `Blocked for safety: invalid path segment "${seg}".`,
      };
    }
    resolved.push(seg);
  }

  const fullPath =
    resolved.length === 0
      ? DEFAULT_BROWSER_WORKSPACE
      : `${DEFAULT_BROWSER_WORKSPACE}/${resolved.join('/')}`;
  return { ok: true, path: fullPath, segmentsFromRoot: resolved };
}

function parseSimpleArgs(trimmed: string): { ok: true; args: string[] } | { ok: false; error: string } {
  const args: string[] = [];
  let cur = '';
  let inToken = false;
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      inToken = true;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (inToken) {
        args.push(cur);
        cur = '';
        inToken = false;
      }
      continue;
    }
    inToken = true;
    cur += ch;
  }

  if (quote !== null) {
    return { ok: false, error: 'Unclosed quote in command.' };
  }
  if (inToken) {
    args.push(cur);
  }
  return { ok: true, args };
}

export async function runSafeCommand(
  command: string,
  cwd?: string
): Promise<SafeCommandResult> {
  const api = getRawBridge();
  if (api?.runSafeCommand) {
    try {
      const res = await api.runSafeCommand(command, cwd);
      return { ...res, simulated: false };
    } catch (err) {
      return {
        ok: false,
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Command execution failed.',
        exitCode: 1,
        cwd: cwd || DEFAULT_BROWSER_WORKSPACE,
      };
    }
  }

  const currentDir = normalizeSimCwd(cwd);
  const trimmed = command.trim();

  if (!trimmed) {
    return { ok: true, stdout: '', stderr: '', exitCode: 0, cwd: currentDir, simulated: true };
  }

  if (SHELL_META_RE.test(trimmed) || CONTROL_CHAR_RE.test(trimmed)) {
    return {
      ok: false,
      stdout: '',
      stderr:
        'Blocked by Marain safety sandbox: shell operators (&, |, ;, >, <, `, $, (, ), \\, *, ?) are not allowed.',
      exitCode: 126,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (BLOCKED_CMD_RE.test(trimmed)) {
    return {
      ok: false,
      stdout: '',
      stderr:
        'Blocked by Marain safety sandbox: destructive or privileged commands (including rm, sudo, and shell interpreters) are not allowed.',
      exitCode: 126,
      cwd: currentDir,
      simulated: true,
    };
  }

  const parsed = parseSimpleArgs(trimmed);
  if (!parsed.ok) {
    return {
      ok: false,
      stdout: '',
      stderr: parsed.error,
      exitCode: 1,
      cwd: currentDir,
      simulated: true,
    };
  }

  const [binary, ...rest] = parsed.args;
  if (!binary) {
    return { ok: true, stdout: '', stderr: '', exitCode: 0, cwd: currentDir, simulated: true };
  }

  if (binary === 'pwd') {
    if (rest.length > 0) {
      return {
        ok: false,
        stdout: '',
        stderr: 'pwd does not accept extra arguments in the safe sandbox.',
        exitCode: 1,
        cwd: currentDir,
        simulated: true,
      };
    }
    return {
      ok: true,
      stdout: currentDir.replace(/^~/, '/home/learner'),
      stderr: '',
      exitCode: 0,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (binary === 'ls') {
    const targetArgs = rest.filter((arg) => !arg.startsWith('-'));
    const flagArgs = rest.filter((arg) => arg.startsWith('-'));
    const invalidFlag = flagArgs.find((f) => !/^-[la1]+$/.test(f));
    if (invalidFlag) {
      return {
        ok: false,
        stdout: '',
        stderr: `ls: unsupported option "${invalidFlag}" in safe sandbox.`,
        exitCode: 1,
        cwd: currentDir,
        simulated: true,
      };
    }
    let listDir = currentDir;
    if (targetArgs.length > 0) {
      const resolved = resolveSimulatedRelativePath(currentDir, targetArgs[0]);
      if (!resolved.ok) {
        return {
          ok: false,
          stdout: '',
          stderr: resolved.error,
          exitCode: 1,
          cwd: currentDir,
          simulated: true,
        };
      }
      if (!simDirs.has(resolved.path)) {
        return {
          ok: false,
          stdout: '',
          stderr: `ls: cannot access '${targetArgs[0]}': No such file or directory`,
          exitCode: 1,
          cwd: currentDir,
          simulated: true,
        };
      }
      listDir = resolved.path;
    }

    const prefix = `${listDir}/`;
    const childDirs = Array.from(simDirs)
      .filter((d) => d.startsWith(prefix) && !d.slice(prefix.length).includes('/'))
      .map((d) => `${d.slice(prefix.length)}/`)
      .sort();

    const staticFiles =
      listDir === DEFAULT_BROWSER_WORKSPACE
        ? ['README.txt']
        : listDir === `${DEFAULT_BROWSER_WORKSPACE}/demo-site`
          ? ['CLAUDE.md', 'index.html', 'styles.css']
          : [];

    const entries = [...childDirs, ...staticFiles];
    return {
      ok: true,
      stdout: entries.length > 0 ? entries.join('  ') : '(empty directory)',
      stderr: '',
      exitCode: 0,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (binary === 'mkdir') {
    const recursive = rest.includes('-p');
    const paths = rest.filter((arg) => arg !== '-p');
    const invalidFlag = paths.find((arg) => arg.startsWith('-'));
    if (invalidFlag || paths.length === 0) {
      return {
        ok: false,
        stdout: '',
        stderr: 'Usage: mkdir [-p] <folder-name>',
        exitCode: 1,
        cwd: currentDir,
        simulated: true,
      };
    }

    const created: string[] = [];
    for (const rawTarget of paths) {
      const resolved = resolveSimulatedRelativePath(currentDir, rawTarget);
      if (!resolved.ok) {
        return {
          ok: false,
          stdout: '',
          stderr: resolved.error,
          exitCode: 1,
          cwd: currentDir,
          simulated: true,
        };
      }
      if (resolved.segmentsFromRoot.length === 0) {
        continue;
      }

      if (recursive) {
        let cursor = DEFAULT_BROWSER_WORKSPACE;
        for (const seg of resolved.segmentsFromRoot) {
          cursor = `${cursor}/${seg}`;
          simDirs.add(cursor);
        }
      } else {
        const parentPath =
          resolved.segmentsFromRoot.length === 1
            ? DEFAULT_BROWSER_WORKSPACE
            : `${DEFAULT_BROWSER_WORKSPACE}/${resolved.segmentsFromRoot.slice(0, -1).join('/')}`;
        if (!simDirs.has(parentPath)) {
          return {
            ok: false,
            stdout: '',
            stderr: `mkdir: cannot create directory '${rawTarget}': No such file or directory (use mkdir -p for nested folders)`,
            exitCode: 1,
            cwd: currentDir,
            simulated: true,
          };
        }
        simDirs.add(resolved.path);
      }
      created.push(rawTarget.replace(/\/+$/, '') + '/');
    }

    return {
      ok: true,
      stdout: created.length > 0 ? `Created folder: ${created.join(', ')}` : '',
      stderr: '',
      exitCode: 0,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (binary === 'cd') {
    if (rest.length > 1) {
      return {
        ok: false,
        stdout: '',
        stderr: 'cd accepts at most one directory argument.',
        exitCode: 1,
        cwd: currentDir,
        simulated: true,
      };
    }
    const dest = rest[0] || '~';
    const resolved = resolveSimulatedRelativePath(currentDir, dest);
    if (!resolved.ok) {
      return {
        ok: false,
        stdout: '',
        stderr: resolved.error,
        exitCode: 1,
        cwd: currentDir,
        simulated: true,
      };
    }
    if (!simDirs.has(resolved.path)) {
      return {
        ok: false,
        stdout: '',
        stderr: `cd: no such directory: ${dest}`,
        exitCode: 1,
        cwd: currentDir,
        simulated: true,
      };
    }
    return {
      ok: true,
      stdout: '',
      stderr: '',
      exitCode: 0,
      cwd: resolved.path,
      simulated: true,
    };
  }

  if (binary === 'node') {
    if (rest.length === 1 && (rest[0] === '-v' || rest[0] === '--version')) {
      return {
        ok: true,
        stdout: 'v22.14.0 (simulated in browser preview — open Marain Desktop app for real host shell)',
        stderr: '',
        exitCode: 0,
        cwd: currentDir,
        simulated: true,
      };
    }
    return {
      ok: false,
      stdout: '',
      stderr:
        'Blocked by Marain safety sandbox: only "node -v" / "node --version" is allowed here (arbitrary code execution like "node -e" is blocked).',
      exitCode: 126,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (binary === 'git') {
    if (rest.length === 1 && rest[0] === '--version') {
      return {
        ok: true,
        stdout: 'git version 2.47.0 (simulated in browser preview)',
        stderr: '',
        exitCode: 0,
        cwd: currentDir,
        simulated: true,
      };
    }
    if (rest.length === 1 && rest[0] === 'status') {
      return {
        ok: true,
        stdout: 'On branch main\nnothing to commit, working tree clean (simulated in browser preview)',
        stderr: '',
        exitCode: 0,
        cwd: currentDir,
        simulated: true,
      };
    }
    return {
      ok: false,
      stdout: '',
      stderr:
        'In browser preview, try "git --version" or "git status". Launch the Marain Studio Desktop app for full safe Git inspection.',
      exitCode: 126,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (binary === 'claude') {
    if (rest.length === 1 && rest[0] === '--version') {
      return {
        ok: true,
        stdout: 'Install in your real desktop terminal with: npm install -g @anthropic-ai/claude-code',
        stderr: '',
        exitCode: 0,
        cwd: currentDir,
        simulated: true,
      };
    }
    return {
      ok: false,
      stdout: '',
      stderr: 'In the sandbox, run "claude --version" or use the Guided Safe Terminal Dojo tab above.',
      exitCode: 126,
      cwd: currentDir,
      simulated: true,
    };
  }

  if (binary === 'echo') {
    return {
      ok: true,
      stdout: rest.join(' '),
      stderr: '',
      exitCode: 0,
      cwd: currentDir,
      simulated: true,
    };
  }

  return {
    ok: false,
    stdout: '',
    stderr: `Blocked or unsupported command in Marain browser preview sandbox: "${binary}". Allowed commands: pwd, ls, cd, mkdir, echo, node -v, git --version, git status, claude --version.`,
    exitCode: 126,
    cwd: currentDir,
    simulated: true,
  };
}

function validateLoopbackOllamaUrl(
  rawUrl?: string
): { ok: true; url: string } | { ok: false; error: string } {
  const candidate = (rawUrl ?? 'http://localhost:11434').trim();
  if (!candidate) {
    return { ok: true, url: 'http://localhost:11434' };
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      error: 'Invalid Ollama URL. Use http://localhost:11434 or http://127.0.0.1:11434.',
    };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Ollama URL must use http:// or https://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Ollama URL cannot include embedded credentials.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]' && host !== '::1') {
    return {
      ok: false,
      error:
        'For safety, Ollama URL must point to a local loopback address (localhost, 127.0.0.1, or [::1]).',
    };
  }
  if (parsed.search || parsed.hash) {
    return { ok: false, error: 'Ollama URL cannot contain query parameters or fragments.' };
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    return { ok: false, error: 'Ollama URL should be an origin only (e.g. http://localhost:11434).' };
  }
  return { ok: true, url: parsed.origin };
}

export async function testProviderCall(
  req: ProviderCallRequest
): Promise<ProviderCallResponse> {
  const api = getRawBridge();
  const normalizedReq: ProviderCallRequest = {
    ...req,
    apiKey: req.apiKey?.trim() || undefined,
  };

  if (api?.testProviderCall) {
    try {
      const res = await api.testProviderCall(normalizedReq);
      return { ...res, simulated: false };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Live provider request failed.',
        simulated: false,
      };
    }
  }

  // In browser preview, Ollama loopback can sometimes be reached directly
  if (normalizedReq.provider === 'ollama') {
    const urlCheck = validateLoopbackOllamaUrl(normalizedReq.baseUrl);
    if (!urlCheck.ok) {
      return { ok: false, latencyMs: 0, error: urlCheck.error };
    }

    const start = performance.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);

    try {
      const messages: Array<{ role: string; content: string }> = [];
      if (normalizedReq.systemPrompt?.trim()) {
        messages.push({ role: 'system', content: normalizedReq.systemPrompt.trim() });
      }
      messages.push({ role: 'user', content: normalizedReq.prompt });

      const response = await fetch(`${urlCheck.url}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: normalizedReq.model || 'llama3.2',
          stream: false,
          messages,
        }),
        signal: controller.signal,
      });
      const latencyMs = Math.round(performance.now() - start);
      if (!response.ok) {
        return {
          ok: false,
          rawStatus: response.status,
          latencyMs,
          error: `Ollama responded with HTTP ${response.status}. Make sure Ollama is running locally and the model is pulled.`,
        };
      }
      const data = (await response.json()) as {
        message?: { content?: string };
        response?: string;
        prompt_eval_count?: number;
        eval_count?: number;
      };
      const text =
        typeof data.message?.content === 'string'
          ? data.message.content
          : typeof data.response === 'string'
            ? data.response
            : '';
      return {
        ok: true,
        text,
        inputTokens: data.prompt_eval_count ?? Math.ceil(normalizedReq.prompt.length / 4),
        outputTokens: data.eval_count ?? Math.ceil(text.length / 4),
        latencyMs,
        rawStatus: response.status,
        simulated: false,
      };
    } catch (err) {
      const isAbort =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: isAbort
          ? 'Local Ollama request timed out after 30 seconds. Make sure Ollama is running and the model is ready.'
          : 'Could not reach local Ollama from browser preview. Start Ollama or run inside the Marain Studio Desktop app.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return {
    ok: false,
    error:
      'Live cloud API calls run via the Electron Desktop main process (to keep your API key encrypted and safe from browser CORS). Switch to Practice Mode or launch the Marain Studio Desktop app!',
  };
}

export function buildProviderCallRequest(
  apiConfig: ApiConfig,
  prompt: string,
  systemPrompt?: string
): ProviderCallRequest {
  const defaultModels: Record<ApiConfig['provider'], string> = {
    openai: 'gpt-4o-mini',
    anthropic: 'claude-sonnet-4-20250514',
    gemini: 'gemini-2.5-flash',
    ollama: 'llama3.2',
  };

  const trimmedKey = apiConfig.apiKey.trim();

  return {
    provider: apiConfig.provider,
    apiKey: apiConfig.provider === 'ollama' ? undefined : trimmedKey || undefined,
    baseUrl:
      apiConfig.provider === 'ollama' ? apiConfig.ollamaUrl || 'http://localhost:11434' : undefined,
    model: apiConfig.model.trim() || defaultModels[apiConfig.provider],
    systemPrompt,
    prompt,
  };
}
