import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export const MAX_OUTPUT_BYTES = 64 * 1024; // 64 KB output cap
export const MAX_COMMAND_LENGTH = 500;
export const MAX_EXPORT_FILES = 50;
export const MAX_EXPORT_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PROGRESS_BYTES = 512 * 1024; // 512 KB
export const MAX_PROVIDER_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB

export type CloudProviderId = 'openai' | 'anthropic' | 'gemini';
export type ProviderId = CloudProviderId | 'ollama';

export const PINNED_PROVIDER_BASE_URLS: Record<CloudProviderId, string> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
};

const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const SHELL_META_RE = /[&|;><`$()\r\n\0]/;
const CONTROL_CHAR_RE = /[\x00-\x08\x0b-\x1f\x7f]/;
const DEEP_TRAVERSAL_RE = /\.\.[/\\]\.\./;
export const SENSITIVE_DOT_SEGMENT_RE = /^\.(git|ssh|gnupg|aws|kube|docker|netrc|bashrc|zshrc|profile)$/i;
const SAFE_MODEL_RE = /^[A-Za-z0-9._:/-]{1,128}$/;
const SAFE_GIT_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._~^/-]{0,63}$/;
const SAFE_BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/;

export function getDefaultWorkspaceDir(homeDir: string = os.homedir()): string {
  const primary = path.join(homeDir, 'Marain-Projects');
  const legacy = path.join(homeDir, 'Zero2AI-Projects');

  try {
    if (fs.existsSync(primary)) {
      return primary;
    }
    if (fs.existsSync(legacy)) {
      const st = fs.lstatSync(legacy);
      if (st.isDirectory() && !st.isSymbolicLink()) {
        return legacy;
      }
    }
  } catch {
    // Fall through to primary
  }

  return primary;
}

export function ensureWorkspaceDir(homeDir: string = os.homedir()): string {
  const workspace = getDefaultWorkspaceDir(homeDir);
  try {
    fs.mkdirSync(workspace, { recursive: true });
  } catch {
    // Ignore if already exists or cannot create
  }
  return workspace;
}

export function isPathInside(parent: string, candidate: string): boolean {
  const resolvedParent = path.resolve(parent);
  const resolvedCandidate = path.resolve(candidate);
  if (resolvedCandidate === resolvedParent) {
    return true;
  }
  const rel = path.relative(resolvedParent, resolvedCandidate);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

export function sanitizeFolderName(name: string): string {
  if (typeof name !== 'string' || name.includes('\0')) {
    return 'my-ai-project';
  }
  const cleaned = name
    .trim()
    .replace(/[/\\]+/g, '-')
    .replace(/\.\.+/g, '-')
    .replace(/[^a-zA-Z0-9._\-\s]/g, '')
    .replace(/\s+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 64)
    .replace(/^[.-]+|[.-]+$/g, '');

  if (!cleaned || cleaned === '.' || cleaned === '..' || WINDOWS_RESERVED_RE.test(cleaned)) {
    return 'my-ai-project';
  }
  return cleaned;
}

export function truncateOutput(text: string, maxBytes: number = MAX_OUTPUT_BYTES): string {
  const buf = Buffer.from(text, 'utf8');
  if (buf.length <= maxBytes) {
    return text;
  }
  let end = maxBytes;
  while (end > 0 && (buf[end] & 0xc0) === 0x80) {
    end--;
  }
  return buf.subarray(0, end).toString('utf8') + '\n... [output truncated at 64 KB limit]';
}

export function buildSafeEnv(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env
): Record<string, string> {
  if (platform === 'win32') {
    const safe: Record<string, string> = {};
    const keys = [
      'PATH',
      'Path',
      'SystemRoot',
      'SYSTEMROOT',
      'COMSPEC',
      'ComSpec',
      'USERPROFILE',
      'APPDATA',
      'LOCALAPPDATA',
      'PATHEXT',
      'TEMP',
      'TMP',
    ];
    for (const key of keys) {
      const value = env[key];
      if (typeof value === 'string' && value.length > 0) {
        safe[key] = value;
      }
    }
    if (!safe.PATH && !safe.Path) {
      safe.PATH = env.PATH || env.Path || '';
    }
    return safe;
  }

  const home = env.HOME || os.homedir();
  const basePath = env.PATH || '/usr/local/bin:/usr/bin:/bin';
  const extraDirs = [
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    path.posix.join(home, '.local', 'bin'),
    path.posix.join(home, '.npm-global', 'bin'),
  ];
  const segments = basePath.split(':').filter(Boolean);
  for (const dir of extraDirs) {
    if (!segments.includes(dir)) segments.push(dir);
  }

  return {
    PATH: segments.join(':'),
    HOME: home,
    LANG: env.LANG || 'en_US.UTF-8',
    TERM: 'xterm-256color',
  };
}

export function validateOllamaUrl(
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
    return { ok: false, error: 'Invalid Ollama URL. Use http://localhost:11434 or http://127.0.0.1:11434.' };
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
      error: 'For safety, Ollama URL must point to a local loopback address (localhost, 127.0.0.1, or [::1]).',
    };
  }
  if (parsed.search || parsed.hash) {
    return { ok: false, error: 'Ollama URL cannot contain query parameters or fragments.' };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (cleanPath && cleanPath !== '') {
    return { ok: false, error: 'Ollama URL should be an origin only (e.g. http://localhost:11434).' };
  }

  return { ok: true, url: parsed.origin };
}

export function validateModelName(model: unknown): { ok: true; model: string } | { ok: false; error: string } {
  if (typeof model !== 'string') {
    return { ok: false, error: 'Model name must be a string.' };
  }
  const trimmed = model.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please choose a model name first.' };
  }
  if (!SAFE_MODEL_RE.test(trimmed) || trimmed.includes('..')) {
    return { ok: false, error: 'Invalid model name format.' };
  }
  return { ok: true, model: trimmed };
}

export function getValidatedDevServerUrl(isPackaged: boolean, envUrl?: string): string | null {
  if (isPackaged || !envUrl || typeof envUrl !== 'string') {
    return null;
  }
  try {
    const parsed = new URL(envUrl.trim());
    if (parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'localhost' && host !== '127.0.0.1') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function scrubSecretsFromText(text: string, secret?: string): string {
  let out = String(text || '');
  if (secret && secret.length >= 6) {
    out = out.split(secret).join('[REDACTED]');
  }
  out = out.replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
  return out;
}

export function resolveSafeWorkingDir(
  requestedCwd: string | undefined,
  workspace: string = ensureWorkspaceDir(),
  homeDir: string = os.homedir()
): { ok: boolean; dir: string; error?: string } {
  let realWorkspace: string;
  try {
    fs.mkdirSync(workspace, { recursive: true });
    realWorkspace = fs.realpathSync(workspace);
  } catch {
    return { ok: false, dir: workspace, error: 'Workspace directory is unavailable.' };
  }

  if (!requestedCwd || !requestedCwd.trim()) {
    return { ok: true, dir: realWorkspace };
  }

  const raw = requestedCwd.trim();
  if (raw.includes('\0') || CONTROL_CHAR_RE.test(raw)) {
    return { ok: false, dir: realWorkspace, error: 'Invalid characters in working directory.' };
  }

  let candidate: string;
  if (raw === '~') {
    candidate = realWorkspace;
  } else if (raw.startsWith('~/')) {
    candidate = path.resolve(homeDir, raw.slice(2));
  } else if (path.isAbsolute(raw)) {
    candidate = path.resolve(raw);
  } else {
    candidate = path.resolve(realWorkspace, raw);
  }

  if (!fs.existsSync(candidate)) {
    return { ok: false, dir: realWorkspace, error: `Directory not found: ${candidate}` };
  }

  let realCandidate: string;
  try {
    realCandidate = fs.realpathSync(candidate);
  } catch {
    return { ok: false, dir: realWorkspace, error: `Directory not accessible: ${candidate}` };
  }

  if (!isPathInside(realWorkspace, realCandidate)) {
    return {
      ok: false,
      dir: realWorkspace,
      error: `For safety, commands are restricted to ${realWorkspace}.`,
    };
  }

  let st: fs.Stats;
  try {
    st = fs.lstatSync(realCandidate);
  } catch {
    return { ok: false, dir: realWorkspace, error: `Directory not accessible: ${candidate}` };
  }

  if (!st.isDirectory()) {
    return { ok: false, dir: realWorkspace, error: `Not a directory: ${candidate}` };
  }

  return { ok: true, dir: realCandidate };
}

export function validateOpenPathTarget(
  targetPath: unknown,
  workspace: string = ensureWorkspaceDir()
): { ok: true; realTarget: string } | { ok: false; error: string } {
  if (typeof targetPath !== 'string' || !targetPath.trim() || targetPath.includes('\0')) {
    return { ok: false, error: 'Invalid directory path.' };
  }

  let realWorkspace: string;
  try {
    realWorkspace = fs.realpathSync(workspace);
  } catch {
    return { ok: false, error: 'Workspace directory does not exist.' };
  }

  const resolved = path.resolve(targetPath.trim());
  if (!fs.existsSync(resolved)) {
    return { ok: false, error: 'Target folder does not exist.' };
  }

  let realTarget: string;
  try {
    realTarget = fs.realpathSync(resolved);
  } catch {
    return { ok: false, error: 'Target folder could not be resolved.' };
  }

  if (!isPathInside(realWorkspace, realTarget)) {
    return {
      ok: false,
      error: `Blocked for safety: only folders inside ${realWorkspace} can be opened.`,
    };
  }

  let st: fs.Stats;
  try {
    st = fs.lstatSync(realTarget);
  } catch {
    return { ok: false, error: 'Target folder could not be inspected.' };
  }

  if (!st.isDirectory()) {
    return { ok: false, error: 'Blocked for safety: only directories can be opened.' };
  }

  return { ok: true, realTarget };
}

function lstatIfExists(target: string): fs.Stats | null {
  try {
    return fs.lstatSync(target);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') {
      return null;
    }
    throw err;
  }
}

export interface ValidatedExportPlan {
  realWorkspace: string;
  targetDir: string;
  entries: Array<{ relPath: string; destFile: string; content: string }>;
}

export function validateExportProjectPlan(
  folderName: unknown,
  files: unknown,
  workspace: string = ensureWorkspaceDir()
): { ok: true; plan: ValidatedExportPlan } | { ok: false; error: string } {
  if (typeof folderName !== 'string' || folderName.includes('\0')) {
    return { ok: false, error: 'Invalid project folder name.' };
  }

  if (!files || typeof files !== 'object' || Array.isArray(files)) {
    return { ok: false, error: 'No files were provided to export.' };
  }

  const rawEntries = Object.entries(files as Record<string, unknown>);
  if (rawEntries.length === 0) {
    return { ok: false, error: 'No files were provided to export.' };
  }
  if (rawEntries.length > MAX_EXPORT_FILES) {
    return {
      ok: false,
      error: `Too many files to export (max ${MAX_EXPORT_FILES} files per project).`,
    };
  }

  let realWorkspace: string;
  try {
    fs.mkdirSync(workspace, { recursive: true });
    realWorkspace = fs.realpathSync(workspace);
  } catch {
    return { ok: false, error: 'Workspace directory is unavailable.' };
  }

  const safeFolder = sanitizeFolderName(folderName);
  const targetDir = path.resolve(realWorkspace, safeFolder);
  if (!isPathInside(realWorkspace, targetDir) || targetDir === realWorkspace) {
    return { ok: false, error: 'Invalid project folder name.' };
  }

  try {
    const existingTargetStat = lstatIfExists(targetDir);
    if (existingTargetStat) {
      if (existingTargetStat.isSymbolicLink() || !existingTargetStat.isDirectory()) {
        return { ok: false, error: 'Export folder cannot be a symlink or regular file.' };
      }
      const realTargetDir = fs.realpathSync(targetDir);
      if (!isPathInside(realWorkspace, realTargetDir) || realTargetDir === realWorkspace) {
        return { ok: false, error: 'Export folder resolves outside the workspace.' };
      }
    }
  } catch {
    return { ok: false, error: 'Could not verify export folder safety.' };
  }

  let totalBytes = 0;
  const validatedEntries: Array<{ relPath: string; destFile: string; content: string }> = [];

  for (const [rawRelPath, rawContent] of rawEntries) {
    if (typeof rawRelPath !== 'string' || !rawRelPath.trim() || rawRelPath.includes('\0')) {
      return { ok: false, error: 'Unsafe file path rejected.' };
    }
    if (typeof rawContent !== 'string') {
      return { ok: false, error: `Invalid file content for "${rawRelPath}".` };
    }

    totalBytes += Buffer.byteLength(rawContent, 'utf8');
    if (totalBytes > MAX_EXPORT_TOTAL_BYTES) {
      return {
        ok: false,
        error: 'Project export exceeds the 10 MB total size limit.',
      };
    }

    if (
      path.isAbsolute(rawRelPath) ||
      /^[a-zA-Z]:/.test(rawRelPath) ||
      rawRelPath.startsWith('\\\\') ||
      rawRelPath.startsWith('//')
    ) {
      return { ok: false, error: `Unsafe absolute file path rejected: "${rawRelPath}"` };
    }

    const segments = rawRelPath.split(/[/\\]+/);
    if (segments.length === 0 || segments.some((s) => !s || s === '.' || s === '..')) {
      return { ok: false, error: `Unsafe file path rejected: "${rawRelPath}"` };
    }

    for (const seg of segments) {
      if (seg.includes('\0') || CONTROL_CHAR_RE.test(seg)) {
        return { ok: false, error: `Unsafe characters in path: "${rawRelPath}"` };
      }
      if (WINDOWS_RESERVED_RE.test(seg)) {
        return { ok: false, error: `Reserved filename rejected: "${rawRelPath}"` };
      }
      if (seg === '.git' || SENSITIVE_DOT_SEGMENT_RE.test(seg)) {
        return { ok: false, error: `Restricted path segment rejected: "${rawRelPath}"` };
      }
    }

    const relPath = path.join(...segments);
    const destFile = path.resolve(targetDir, relPath);
    if (!isPathInside(targetDir, destFile) || destFile === targetDir) {
      return { ok: false, error: `Path traversal rejected for "${rawRelPath}"` };
    }

    // Check every existing intermediate directory and destination file for symlinks
    let cursor = targetDir;
    for (let i = 0; i < segments.length - 1; i++) {
      cursor = path.join(cursor, segments[i]);
      try {
        const st = lstatIfExists(cursor);
        if (st) {
          if (st.isSymbolicLink() || !st.isDirectory()) {
            return { ok: false, error: `Symlink or non-directory component rejected: "${rawRelPath}"` };
          }
          if (!isPathInside(realWorkspace, fs.realpathSync(cursor))) {
            return { ok: false, error: `Directory resolves outside workspace: "${rawRelPath}"` };
          }
        }
      } catch {
        return { ok: false, error: `Could not verify directory safety for "${rawRelPath}".` };
      }
    }

    try {
      const destStat = lstatIfExists(destFile);
      if (destStat) {
        if (destStat.isSymbolicLink() || destStat.isDirectory()) {
          return { ok: false, error: `Destination cannot be a symlink or directory: "${rawRelPath}"` };
        }
      }
    } catch {
      return { ok: false, error: `Could not verify destination safety for "${rawRelPath}".` };
    }

    validatedEntries.push({ relPath, destFile, content: rawContent });
  }

  return {
    ok: true,
    plan: {
      realWorkspace,
      targetDir,
      entries: validatedEntries,
    },
  };
}

export interface ParsedToken {
  value: string;
  quoted: boolean;
}

export function parseCommandArgs(
  command: string
): { ok: true; args: string[]; tokens: ParsedToken[] } | { ok: false; error: string } {
  if (typeof command !== 'string') {
    return { ok: false, error: 'Command must be a string.' };
  }
  const trimmed = command.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a command to run.' };
  }
  if (trimmed.length > MAX_COMMAND_LENGTH) {
    return {
      ok: false,
      error: `Command is too long (max ${MAX_COMMAND_LENGTH} characters in safe sandbox).`,
    };
  }
  if (SHELL_META_RE.test(trimmed)) {
    return {
      ok: false,
      error:
        'Blocked for safety: shell operators (&, |, ;, >, <, `, $, (, )) and multi-line commands are not allowed in the safe sandbox.',
    };
  }
  if (CONTROL_CHAR_RE.test(trimmed)) {
    return { ok: false, error: 'Blocked for safety: control characters are not allowed.' };
  }

  const tokens: ParsedToken[] = [];
  let current = '';
  let inToken = false;
  let tokenQuoted = false;
  let quoteChar: '"' | "'" | null = null;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];

    if (quoteChar !== null) {
      if (ch === quoteChar) {
        quoteChar = null;
      } else if (ch === '\\') {
        return {
          ok: false,
          error: 'Blocked for safety: backslash escapes are not allowed in the safe sandbox.',
        };
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      quoteChar = ch;
      inToken = true;
      tokenQuoted = true;
      continue;
    }

    if (ch === '\\') {
      return {
        ok: false,
        error: 'Blocked for safety: backslash escapes are not allowed in the safe sandbox.',
      };
    }

    if (ch === '*' || ch === '?') {
      return {
        ok: false,
        error: 'Blocked for safety: wildcard glob characters (* and ?) are not allowed in the safe sandbox.',
      };
    }

    if (ch === ' ' || ch === '\t') {
      if (inToken) {
        tokens.push({ value: current, quoted: tokenQuoted });
        current = '';
        inToken = false;
        tokenQuoted = false;
      }
      continue;
    }

    inToken = true;
    current += ch;
  }

  if (quoteChar !== null) {
    return { ok: false, error: 'Unclosed quote in command.' };
  }

  if (inToken) {
    tokens.push({ value: current, quoted: tokenQuoted });
  }

  if (tokens.length === 0) {
    return { ok: false, error: 'Please enter a valid command.' };
  }

  return {
    ok: true,
    args: tokens.map((t) => t.value),
    tokens,
  };
}

export function resolveSafePathArg(
  rawArg: string,
  workingDir: string,
  realWorkspace: string,
  options: { mustExist: boolean; allowDirectory?: boolean; homeDir?: string }
): { ok: true; resolvedPath: string } | { ok: false; error: string } {
  const homeDir = options.homeDir ?? os.homedir();
  const arg = rawArg.trim();

  if (!arg || arg.includes('\0') || CONTROL_CHAR_RE.test(arg)) {
    return { ok: false, error: `Invalid path argument: "${rawArg}"` };
  }
  if (arg.includes('*') || arg.includes('?')) {
    return { ok: false, error: `Wildcard characters are not allowed in path: "${rawArg}"` };
  }
  if (DEEP_TRAVERSAL_RE.test(arg)) {
    return { ok: false, error: 'Blocked for safety: deep parent traversal (../..) is not allowed.' };
  }

  const segments = arg.split(/[/\\]+/).filter(Boolean);
  for (const seg of segments) {
    if (SENSITIVE_DOT_SEGMENT_RE.test(seg)) {
      return { ok: false, error: `Blocked for safety: accessing sensitive dotfiles ("${seg}") is not allowed.` };
    }
  }

  let effectiveHomeDir = homeDir;
  try {
    effectiveHomeDir = fs.realpathSync(homeDir);
  } catch {
    effectiveHomeDir = path.resolve(homeDir);
  }

  let candidate: string;
  if (arg === '~') {
    candidate = realWorkspace;
  } else if (arg.startsWith('~/')) {
    candidate = path.resolve(effectiveHomeDir, arg.slice(2));
  } else if (path.isAbsolute(arg)) {
    candidate = path.resolve(arg);
  } else {
    candidate = path.resolve(workingDir, arg);
  }

  if (!isPathInside(realWorkspace, candidate)) {
    return {
      ok: false,
      error: `Blocked for safety: path "${rawArg}" is outside your safe workspace (${realWorkspace}).`,
    };
  }

  if (options.mustExist) {
    let realCandidate: string;
    try {
      realCandidate = fs.realpathSync(candidate);
    } catch {
      return { ok: false, error: `Path not found: ${rawArg}` };
    }
    if (!isPathInside(realWorkspace, realCandidate)) {
      return {
        ok: false,
        error: `Blocked for safety: symlink "${rawArg}" points outside your workspace.`,
      };
    }
    if (options.allowDirectory === false) {
      const st = fs.lstatSync(realCandidate);
      if (st.isDirectory()) {
        return { ok: false, error: `Expected a file, got a directory: ${rawArg}` };
      }
    }
    return { ok: true, resolvedPath: realCandidate };
  }

  // Target may not exist yet: walk up to nearest existing ancestor and verify realpath containment
  let ancestor = candidate;
  while (!fs.existsSync(ancestor)) {
    const parent = path.dirname(ancestor);
    if (parent === ancestor) break;
    ancestor = parent;
  }

  let realAncestor: string;
  try {
    realAncestor = fs.realpathSync(ancestor);
  } catch {
    return { ok: false, error: `Cannot resolve parent path for "${rawArg}".` };
  }

  if (!isPathInside(realWorkspace, realAncestor)) {
    return {
      ok: false,
      error: `Blocked for safety: target "${rawArg}" resolves outside your workspace.`,
    };
  }

  // Also ensure candidate itself is not an existing symlink escaping workspace
  try {
    const existing = lstatIfExists(candidate);
    if (existing?.isSymbolicLink()) {
      const realTarget = fs.realpathSync(candidate);
      if (!isPathInside(realWorkspace, realTarget)) {
        return {
          ok: false,
          error: `Blocked for safety: symlink "${rawArg}" points outside your workspace.`,
        };
      }
    }
  } catch {
    return { ok: false, error: `Blocked for safety: invalid symlink "${rawArg}".` };
  }

  const tail = path.relative(ancestor, candidate);
  return { ok: true, resolvedPath: path.resolve(realAncestor, tail) };
}

export type SafeCommandPlan =
  | { kind: 'cd'; targetDir: string }
  | {
      kind: 'builtin';
      command: string;
      args: string[];
      paths: string[];
      flags: Set<string>;
      lineCount?: number;
      findOpts?: { maxDepth: number; type?: 'f' | 'd'; name?: string };
    }
  | { kind: 'execFile'; binary: string; args: string[] };

export function validateSafeCommandPlan(
  command: string,
  workingDir: string,
  workspace: string = ensureWorkspaceDir(),
  homeDir: string = os.homedir()
): { ok: true; plan: SafeCommandPlan } | { ok: false; error: string } {
  const parsed = parseCommandArgs(command);
  if (!parsed.ok) {
    return parsed;
  }

  let realWorkspace: string;
  let realWorkingDir: string;
  try {
    realWorkspace = fs.realpathSync(workspace);
    realWorkingDir = fs.realpathSync(workingDir);
  } catch {
    return { ok: false, error: 'Safe workspace directory is unavailable.' };
  }

  if (!isPathInside(realWorkspace, realWorkingDir)) {
    return { ok: false, error: `Working directory must stay inside ${realWorkspace}.` };
  }

  const [binary, ...rest] = parsed.args;

  if (binary.includes('/') || binary.includes('\\') || binary.startsWith('.')) {
    return {
      ok: false,
      error: `Blocked for safety: direct executable paths ("${binary}") are not allowed.`,
    };
  }

  // 1. cd
  if (binary === 'cd') {
    if (rest.length > 1) {
      return { ok: false, error: 'cd accepts at most one directory argument.' };
    }
    const targetArg = rest[0] ?? '~';
    const resolved = resolveSafePathArg(targetArg, realWorkingDir, realWorkspace, {
      mustExist: true,
      allowDirectory: true,
      homeDir,
    });
    if (!resolved.ok) {
      return resolved;
    }
    if (!fs.lstatSync(resolved.resolvedPath).isDirectory()) {
      return { ok: false, error: `cd: not a directory: ${targetArg}` };
    }
    return { ok: true, plan: { kind: 'cd', targetDir: resolved.resolvedPath } };
  }

  // 2. pwd
  if (binary === 'pwd') {
    if (rest.length > 0) {
      return { ok: false, error: 'pwd does not accept extra arguments in the safe sandbox.' };
    }
    return { ok: true, plan: { kind: 'builtin', command: 'pwd', args: [], paths: [], flags: new Set() } };
  }

  // 3. echo
  if (binary === 'echo') {
    return {
      ok: true,
      plan: { kind: 'builtin', command: 'echo', args: rest, paths: [], flags: new Set() },
    };
  }

  // 4. ls
  if (binary === 'ls') {
    const flags = new Set<string>();
    const paths: string[] = [];
    for (const arg of rest) {
      if (arg.startsWith('-')) {
        if (!/^-[la1h]+$/.test(arg)) {
          return { ok: false, error: `Unsupported ls flag "${arg}". Try: ls, ls -l, ls -a, or ls -la.` };
        }
        for (const ch of arg.slice(1)) flags.add(ch);
      } else {
        const res = resolveSafePathArg(arg, realWorkingDir, realWorkspace, {
          mustExist: true,
          allowDirectory: true,
          homeDir,
        });
        if (!res.ok) return res;
        paths.push(res.resolvedPath);
      }
    }
    if (paths.length === 0) {
      paths.push(realWorkingDir);
    }
    return { ok: true, plan: { kind: 'builtin', command: 'ls', args: rest, paths, flags } };
  }

  // 5. cat
  if (binary === 'cat') {
    if (rest.length === 0) {
      return { ok: false, error: 'Usage: cat <file>' };
    }
    const paths: string[] = [];
    for (const arg of rest) {
      if (arg.startsWith('-')) {
        return { ok: false, error: `Unsupported cat flag "${arg}".` };
      }
      const res = resolveSafePathArg(arg, realWorkingDir, realWorkspace, {
        mustExist: true,
        allowDirectory: false,
        homeDir,
      });
      if (!res.ok) return res;
      paths.push(res.resolvedPath);
    }
    return { ok: true, plan: { kind: 'builtin', command: 'cat', args: rest, paths, flags: new Set() } };
  }

  // 6. head / tail
  if (binary === 'head' || binary === 'tail') {
    let lineCount = 10;
    const paths: string[] = [];
    for (let i = 0; i < rest.length; i++) {
      const arg = rest[i];
      if (arg === '-n') {
        const next = rest[++i];
        if (!next || !/^\d+$/.test(next)) {
          return { ok: false, error: `${binary} -n requires a positive integer.` };
        }
        lineCount = Math.min(200, Math.max(1, Number(next)));
      } else if (/^-\d+$/.test(arg)) {
        lineCount = Math.min(200, Math.max(1, Number(arg.slice(1))));
      } else if (arg.startsWith('-')) {
        return { ok: false, error: `Unsupported ${binary} flag "${arg}". Use -n <lines>.` };
      } else {
        const res = resolveSafePathArg(arg, realWorkingDir, realWorkspace, {
          mustExist: true,
          allowDirectory: false,
          homeDir,
        });
        if (!res.ok) return res;
        paths.push(res.resolvedPath);
      }
    }
    if (paths.length === 0) {
      return { ok: false, error: `Usage: ${binary} [-n 10] <file>` };
    }
    return {
      ok: true,
      plan: { kind: 'builtin', command: binary, args: rest, paths, flags: new Set(), lineCount },
    };
  }

  // 7. wc / stat
  if (binary === 'wc' || binary === 'stat') {
    const flags = new Set<string>();
    const paths: string[] = [];
    for (const arg of rest) {
      if (binary === 'wc' && /^-[lwc]+$/.test(arg)) {
        for (const ch of arg.slice(1)) flags.add(ch);
      } else if (arg.startsWith('-')) {
        return { ok: false, error: `Unsupported ${binary} flag "${arg}".` };
      } else {
        const res = resolveSafePathArg(arg, realWorkingDir, realWorkspace, {
          mustExist: true,
          allowDirectory: binary === 'stat',
          homeDir,
        });
        if (!res.ok) return res;
        paths.push(res.resolvedPath);
      }
    }
    if (paths.length === 0) {
      return { ok: false, error: `Usage: ${binary} <file>` };
    }
    return { ok: true, plan: { kind: 'builtin', command: binary, args: rest, paths, flags } };
  }

  // 8. mkdir
  if (binary === 'mkdir') {
    const flags = new Set<string>();
    const paths: string[] = [];
    for (const arg of rest) {
      if (arg === '-p') {
        flags.add('p');
      } else if (arg.startsWith('-')) {
        return { ok: false, error: `Unsupported mkdir flag "${arg}". Only -p is allowed.` };
      } else {
        const res = resolveSafePathArg(arg, realWorkingDir, realWorkspace, {
          mustExist: false,
          allowDirectory: true,
          homeDir,
        });
        if (!res.ok) return res;
        paths.push(res.resolvedPath);
      }
    }
    if (paths.length === 0) {
      return { ok: false, error: 'Usage: mkdir [-p] <folder>' };
    }
    return { ok: true, plan: { kind: 'builtin', command: 'mkdir', args: rest, paths, flags } };
  }

  // 9. touch
  if (binary === 'touch') {
    const paths: string[] = [];
    for (const arg of rest) {
      if (arg.startsWith('-')) {
        return { ok: false, error: `Unsupported touch flag "${arg}".` };
      }
      const res = resolveSafePathArg(arg, realWorkingDir, realWorkspace, {
        mustExist: false,
        allowDirectory: false,
        homeDir,
      });
      if (!res.ok) return res;
      paths.push(res.resolvedPath);
    }
    if (paths.length === 0) {
      return { ok: false, error: 'Usage: touch <file>' };
    }
    return { ok: true, plan: { kind: 'builtin', command: 'touch', args: rest, paths, flags: new Set() } };
  }

  // 10. cp / mv
  if (binary === 'cp' || binary === 'mv') {
    const positional = rest.filter((a) => !a.startsWith('-'));
    const badFlag = rest.find((a) => a.startsWith('-'));
    if (badFlag) {
      return { ok: false, error: `Unsupported ${binary} flag "${badFlag}".` };
    }
    if (positional.length !== 2) {
      return { ok: false, error: `Usage: ${binary} <source> <destination>` };
    }
    const src = resolveSafePathArg(positional[0], realWorkingDir, realWorkspace, {
      mustExist: true,
      allowDirectory: binary === 'mv',
      homeDir,
    });
    if (!src.ok) return src;
    const dst = resolveSafePathArg(positional[1], realWorkingDir, realWorkspace, {
      mustExist: false,
      allowDirectory: true,
      homeDir,
    });
    if (!dst.ok) return dst;
    return {
      ok: true,
      plan: {
        kind: 'builtin',
        command: binary,
        args: rest,
        paths: [src.resolvedPath, dst.resolvedPath],
        flags: new Set(),
      },
    };
  }

  // 11. Developer tools (strict subcommand allowlists, executed via execFile with shell: false)
  if (binary === 'node' || binary === 'npm' || binary === 'claude') {
    if (rest.length === 1 && (rest[0] === '--version' || rest[0] === '-v')) {
      return { ok: true, plan: { kind: 'execFile', binary, args: [rest[0]] } };
    }
    return {
      ok: false,
      error: `Blocked for safety: in the sandbox, "${binary}" only supports --version or -v.`,
    };
  }

  if (binary === 'python3') {
    if (rest.length === 1 && (rest[0] === '--version' || rest[0] === '-V')) {
      return { ok: true, plan: { kind: 'execFile', binary: 'python3', args: [rest[0]] } };
    }
    return {
      ok: false,
      error: 'Blocked for safety: arbitrary Python execution is disabled; only "python3 --version" is allowed.',
    };
  }

  if (binary === 'ollama') {
    if (rest.length === 1 && (rest[0] === '--version' || rest[0] === '-v' || rest[0] === 'list')) {
      return { ok: true, plan: { kind: 'execFile', binary: 'ollama', args: [rest[0]] } };
    }
    return {
      ok: false,
      error: 'Blocked for safety: "ollama" only supports --version, -v, or list in the sandbox.',
    };
  }

  if (binary === 'find') {
    // Run find as a cross-platform Node builtin (avoids Windows System32\find.exe and symlink traversal).
    let rootPath = realWorkingDir;
    let i = 0;
    if (rest.length > 0 && !rest[0].startsWith('-')) {
      const target = resolveSafePathArg(rest[0], realWorkingDir, realWorkspace, {
        mustExist: true,
        allowDirectory: true,
        homeDir,
      });
      if (!target.ok) return target;
      rootPath = target.resolvedPath;
      i = 1;
    }

    let maxDepth = 5;
    let typeFilter: 'f' | 'd' | undefined;
    let nameFilter: string | undefined;

    while (i < rest.length) {
      const flag = rest[i];
      if (flag === '-maxdepth') {
        const val = rest[i + 1];
        if (!val || !/^[1-5]$/.test(val)) {
          return { ok: false, error: 'find -maxdepth must be between 1 and 5.' };
        }
        maxDepth = Number(val);
        i += 2;
      } else if (flag === '-type') {
        const val = rest[i + 1];
        if (val !== 'f' && val !== 'd') {
          return { ok: false, error: 'find -type only allows f or d.' };
        }
        typeFilter = val;
        i += 2;
      } else if (flag === '-name') {
        const val = rest[i + 1];
        if (!val || val.startsWith('-') || !/^[A-Za-z0-9._-]+$/.test(val)) {
          return { ok: false, error: 'find -name requires a simple filename.' };
        }
        nameFilter = val;
        i += 2;
      } else {
        return {
          ok: false,
          error: `Blocked for safety: find option "${flag}" is not allowed in the sandbox.`,
        };
      }
    }
    return {
      ok: true,
      plan: {
        kind: 'builtin',
        command: 'find',
        args: rest,
        paths: [rootPath],
        flags: new Set(),
        findOpts: { maxDepth, type: typeFilter, name: nameFilter },
      },
    };
  }

  if (binary === 'git') {
    if (rest.length === 0) {
      return { ok: false, error: 'Try: git status, git log, git diff, git branch, or git --version.' };
    }
    const sub = rest[0];
    const subArgs = rest.slice(1);

    if (sub === '--version' || sub === '-v') {
      if (subArgs.length > 0) return { ok: false, error: 'git --version takes no extra arguments.' };
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: [sub] } };
    }

    if (sub === 'status') {
      const allowed = subArgs.every((a) => a === '-s' || a === '--short');
      if (!allowed || subArgs.length > 1) {
        return { ok: false, error: 'git status only supports optional -s / --short.' };
      }
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: ['status', ...subArgs] } };
    }

    if (sub === 'log') {
      const safeLogArgs: string[] = ['log'];
      for (let i = 0; i < subArgs.length; i++) {
        const a = subArgs[i];
        if (a === '--oneline' || a === '--stat' || a === '--graph') {
          safeLogArgs.push(a);
        } else if (a === '-n') {
          const n = subArgs[++i];
          if (!n || !/^\d+$/.test(n) || Number(n) < 1 || Number(n) > 50) {
            return { ok: false, error: 'git log -n requires a number between 1 and 50.' };
          }
          safeLogArgs.push('-n', n);
        } else if (/^-\d+$/.test(a) && Number(a.slice(1)) >= 1 && Number(a.slice(1)) <= 50) {
          safeLogArgs.push(a);
        } else {
          return { ok: false, error: `Blocked for safety: git log option "${a}" is not allowed.` };
        }
      }
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: safeLogArgs } };
    }

    if (sub === 'diff') {
      const safeDiffArgs: string[] = ['diff'];
      let afterDashDash = false;
      for (const a of subArgs) {
        if (a === '--' && !afterDashDash) {
          afterDashDash = true;
          safeDiffArgs.push('--');
          continue;
        }
        if (!afterDashDash && (a === '--stat' || a === '--staged' || a === '--cached')) {
          safeDiffArgs.push(a);
        } else if (a.startsWith('-')) {
          return { ok: false, error: `Blocked for safety: git diff option "${a}" is not allowed.` };
        } else {
          const fileCheck = resolveSafePathArg(a, realWorkingDir, realWorkspace, {
            mustExist: false,
            allowDirectory: true,
            homeDir,
          });
          if (!fileCheck.ok) return fileCheck;
          safeDiffArgs.push(path.relative(realWorkingDir, fileCheck.resolvedPath) || '.');
        }
      }
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: safeDiffArgs } };
    }

    if (sub === 'branch') {
      if (subArgs.length === 0) {
        return { ok: true, plan: { kind: 'execFile', binary: 'git', args: ['branch'] } };
      }
      if (subArgs.length === 1 && (subArgs[0] === '-a' || subArgs[0] === '--list')) {
        return { ok: true, plan: { kind: 'execFile', binary: 'git', args: ['branch', subArgs[0]] } };
      }
      return { ok: false, error: 'git branch is read-only in the sandbox (no flags or -a/--list).' };
    }

    if (sub === 'show') {
      const safeShowArgs: string[] = ['show'];
      for (const a of subArgs) {
        if (a === '--stat') {
          safeShowArgs.push(a);
        } else if (SAFE_GIT_REF_RE.test(a) && !a.includes('..')) {
          safeShowArgs.push(a);
        } else {
          return { ok: false, error: `Blocked for safety: invalid git show argument "${a}".` };
        }
      }
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: safeShowArgs } };
    }

    if (sub === 'init') {
      if (subArgs.length === 0) {
        return { ok: true, plan: { kind: 'execFile', binary: 'git', args: ['init'] } };
      }
      if (
        subArgs.length === 2 &&
        subArgs[0] === '-b' &&
        SAFE_BRANCH_RE.test(subArgs[1]) &&
        !subArgs[1].includes('..')
      ) {
        return { ok: true, plan: { kind: 'execFile', binary: 'git', args: ['init', '-b', subArgs[1]] } };
      }
      return { ok: false, error: 'git init only supports optional -b <branch>.' };
    }

    if (sub === 'add') {
      if (subArgs.length === 0) {
        return { ok: false, error: 'Usage: git add <file> (or git add .)' };
      }
      const safeAddArgs: string[] = ['add', '--'];
      for (const a of subArgs) {
        if (a.startsWith('-')) {
          return { ok: false, error: `Unsupported git add flag "${a}".` };
        }
        const fileCheck = resolveSafePathArg(a, realWorkingDir, realWorkspace, {
          mustExist: false,
          allowDirectory: true,
          homeDir,
        });
        if (!fileCheck.ok) return fileCheck;
        safeAddArgs.push(path.relative(realWorkingDir, fileCheck.resolvedPath) || '.');
      }
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: safeAddArgs } };
    }

    if (sub === 'commit') {
      if (subArgs.length === 2 && subArgs[0] === '-m' && subArgs[1].trim().length > 0 && subArgs[1].length <= 200) {
        return {
          ok: true,
          plan: { kind: 'execFile', binary: 'git', args: ['commit', '-m', subArgs[1]] },
        };
      }
      return { ok: false, error: 'Usage: git commit -m "Your commit message"' };
    }

    if (sub === 'checkout') {
      if (subArgs.length < 2 || subArgs[0] !== '--') {
        return {
          ok: false,
          error: 'For safety, git checkout only supports restoring files with: git checkout -- <file>',
        };
      }
      const safeCheckoutArgs: string[] = ['checkout', '--'];
      for (const a of subArgs.slice(1)) {
        if (a.startsWith('-')) {
          return { ok: false, error: `Invalid file path "${a}" for git checkout.` };
        }
        const fileCheck = resolveSafePathArg(a, realWorkingDir, realWorkspace, {
          mustExist: false,
          allowDirectory: false,
          homeDir,
        });
        if (!fileCheck.ok) return fileCheck;
        const relPath = path.relative(realWorkingDir, fileCheck.resolvedPath);
        if (!relPath || relPath === '.') {
          return { ok: false, error: 'Please specify a file path to restore with git checkout -- <file>.' };
        }
        safeCheckoutArgs.push(relPath);
      }
      return { ok: true, plan: { kind: 'execFile', binary: 'git', args: safeCheckoutArgs } };
    }

    return {
      ok: false,
      error: `Blocked for safety: "git ${sub}" is not in the safe sandbox allowlist.`,
    };
  }

  return {
    ok: false,
    error: `Command "${binary}" is not in the beginner safe-sandbox allowlist. Try: pwd, ls, cd, mkdir, touch, cat, head, tail, wc, stat, cp, mv, echo, node --version, npm --version, git status, claude --version, or ollama list.`,
  };
}
