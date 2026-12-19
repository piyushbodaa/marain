import { app, BrowserWindow, ipcMain, protocol, safeStorage, session, shell } from 'electron';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  buildSafeEnv,
  ensureWorkspaceDir,
  getValidatedDevServerUrl,
  isPathInside,
  MAX_OUTPUT_BYTES,
  MAX_PROGRESS_BYTES,
  MAX_PROVIDER_RESPONSE_BYTES,
  PINNED_PROVIDER_BASE_URLS,
  resolveSafeWorkingDir,
  scrubSecretsFromText,
  SENSITIVE_DOT_SEGMENT_RE,
  truncateOutput,
  validateExportProjectPlan,
  validateModelName,
  validateOllamaUrl,
  validateOpenPathTarget,
  validateSafeCommandPlan,
  type CloudProviderId,
  type ProviderId,
  type SafeCommandPlan,
} from './security';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'marain-preview',
    privileges: { standard: true, secure: true, supportFetchAPI: false },
  },
]);

const execFileAsync = promisify(execFile);

const COMMAND_TIMEOUT_MS = 15_000;
const MAX_BUILTIN_FILE_BYTES = 2 * 1024 * 1024; // 2 MB cap for cat/head/tail/wc
const MAX_PREVIEW_HTML_BYTES = 2 * 1024 * 1024;
const MAX_PREVIEW_ENTRIES = 12;
const CLOUD_PROVIDERS: ReadonlySet<CloudProviderId> = new Set(['openai', 'anthropic', 'gemini']);
const ALL_PROVIDERS: ReadonlyArray<ProviderId> = ['openai', 'anthropic', 'gemini', 'ollama'];

const EXPECTED_DIST_DIR = path.resolve(__dirname, '../dist');
const ACTIVE_DEV_ORIGIN = getValidatedDevServerUrl(app.isPackaged, process.env.VITE_DEV_SERVER_URL);

let mainWindow: BrowserWindow | null = null;
let progressWriteChain: Promise<void> = Promise.resolve();
let secretsWriteChain: Promise<void> = Promise.resolve();

// Bounded store of sandboxed Lab 5/6 preview HTML documents served over marain-preview://
const previewStore = new Map<string, string>();

// In-memory fallback ONLY if OS keychain encryption (safeStorage) is unavailable.
// Never written to disk in plaintext.
const ephemeralSessionKeys = new Map<CloudProviderId, string>();

interface StoredSecretEntry {
  encrypted: true;
  cipherBase64: string;
  last4: string;
}

interface SecretsFilePayload {
  version: 1;
  keys: Partial<Record<CloudProviderId, StoredSecretEntry>>;
}

interface ApiKeyStatusEntry {
  hasKey: boolean;
  last4?: string;
  encrypted?: boolean;
}

type ApiKeyStatusMap = Record<ProviderId, ApiKeyStatusEntry>;

function isCloudProvider(provider: unknown): provider is CloudProviderId {
  return typeof provider === 'string' && CLOUD_PROVIDERS.has(provider as CloudProviderId);
}

function getProgressFilePath(): string {
  return path.join(app.getPath('userData'), 'progress.json');
}

function getSecretsFilePath(): string {
  return path.join(app.getPath('userData'), 'secrets.enc.json');
}

function ensurePrivateUserDataDir(filePath: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') {
    try {
      fs.chmodSync(dir, 0o700);
    } catch {
      // Ignore chmod failures on non-POSIX filesystems
    }
  }
}

function atomicWritePrivateJsonSync(filePath: string, serialized: string): void {
  ensurePrivateUserDataDir(filePath);
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(filePath, 0o600);
      } catch {
        // Ignore chmod errors
      }
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {
      // Ignore cleanup errors
    }
    throw err;
  }
}

function readSecretsFileSync(): SecretsFilePayload {
  const filePath = getSecretsFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { version: 1, keys: {} };
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SecretsFilePayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.keys || typeof parsed.keys !== 'object') {
      return { version: 1, keys: {} };
    }
    const cleanKeys: Partial<Record<CloudProviderId, StoredSecretEntry>> = {};
    for (const provider of CLOUD_PROVIDERS) {
      const entry = parsed.keys[provider];
      if (
        entry &&
        entry.encrypted === true &&
        typeof entry.cipherBase64 === 'string' &&
        entry.cipherBase64.length > 0 &&
        typeof entry.last4 === 'string'
      ) {
        cleanKeys[provider] = {
          encrypted: true,
          cipherBase64: entry.cipherBase64,
          last4: entry.last4.slice(-4),
        };
      }
    }
    return { version: 1, keys: cleanKeys };
  } catch {
    return { version: 1, keys: {} };
  }
}

function queueSecretsWrite(mutator: (current: SecretsFilePayload) => SecretsFilePayload): Promise<void> {
  const next = secretsWriteChain.then(() => {
    const current = readSecretsFileSync();
    const updated = mutator(current);
    atomicWritePrivateJsonSync(getSecretsFilePath(), JSON.stringify(updated, null, 2));
  });
  secretsWriteChain = next.catch(() => {});
  return next;
}

function maskLast4(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 4) {
    return trimmed;
  }
  return trimmed.slice(-4);
}

async function storeProviderApiKey(
  provider: CloudProviderId,
  apiKey: string
): Promise<{ ok: boolean; encrypted: boolean; last4?: string; error?: string }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return { ok: false, encrypted: false, error: 'API key cannot be empty.' };
  }
  if (trimmed.length > 512 || /[\r\n\0]/.test(trimmed)) {
    return { ok: false, encrypted: false, error: 'Invalid API key format.' };
  }

  const last4 = maskLast4(trimmed);
  const canEncrypt = safeStorage.isEncryptionAvailable();

  if (canEncrypt) {
    const encryptedBuf = safeStorage.encryptString(trimmed);
    const cipherBase64 = encryptedBuf.toString('base64');
    ephemeralSessionKeys.delete(provider);
    await queueSecretsWrite((current) => ({
      version: 1,
      keys: {
        ...current.keys,
        [provider]: {
          encrypted: true,
          cipherBase64,
          last4,
        },
      },
    }));
    return { ok: true, encrypted: true, last4 };
  }

  // OS keyring unavailable: keep strictly in main-process RAM for this session, never plaintext on disk.
  ephemeralSessionKeys.set(provider, trimmed);
  return { ok: true, encrypted: false, last4 };
}

async function clearProviderApiKey(provider: CloudProviderId): Promise<{ ok: boolean }> {
  ephemeralSessionKeys.delete(provider);
  try {
    await queueSecretsWrite((current) => {
      const nextKeys = { ...current.keys };
      delete nextKeys[provider];
      return { version: 1, keys: nextKeys };
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function getDecryptedProviderApiKey(provider: CloudProviderId): string {
  const sessionKey = ephemeralSessionKeys.get(provider);
  if (sessionKey) {
    return sessionKey;
  }
  if (!safeStorage.isEncryptionAvailable()) {
    return '';
  }
  const secrets = readSecretsFileSync();
  const entry = secrets.keys[provider];
  if (!entry) {
    return '';
  }
  try {
    return safeStorage.decryptString(Buffer.from(entry.cipherBase64, 'base64')).trim();
  } catch {
    return '';
  }
}

function getApiKeyStatusMap(): ApiKeyStatusMap {
  const secrets = readSecretsFileSync();
  const canEncrypt = safeStorage.isEncryptionAvailable();
  const status: ApiKeyStatusMap = {
    openai: { hasKey: false },
    anthropic: { hasKey: false },
    gemini: { hasKey: false },
    ollama: { hasKey: true, encrypted: false },
  };

  for (const provider of CLOUD_PROVIDERS) {
    const sessionKey = ephemeralSessionKeys.get(provider);
    if (sessionKey) {
      status[provider] = {
        hasKey: true,
        last4: maskLast4(sessionKey),
        encrypted: false,
      };
      continue;
    }

    const entry = secrets.keys[provider];
    if (entry && canEncrypt) {
      status[provider] = {
        hasKey: true,
        last4: entry.last4,
        encrypted: true,
      };
    }
  }

  return status;
}

function stripSecretsFromProgressPayload(progress: unknown): Record<string, unknown> | null {
  if (!progress || typeof progress !== 'object' || Array.isArray(progress)) {
    return null;
  }
  const clone: Record<string, unknown> = { ...(progress as Record<string, unknown>) };
  if (clone.apiConfig && typeof clone.apiConfig === 'object' && !Array.isArray(clone.apiConfig)) {
    const apiClone = { ...(clone.apiConfig as Record<string, unknown>) };
    apiClone.apiKey = '';
    delete apiClone.hasSavedKey;
    clone.apiConfig = apiClone;
  }
  return clone;
}

function queueProgressWrite(progress: unknown): Promise<void> {
  const sanitized = stripSecretsFromProgressPayload(progress);
  if (!sanitized) {
    return Promise.resolve();
  }
  const serialized = JSON.stringify(sanitized, null, 2);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_PROGRESS_BYTES) {
    return Promise.reject(new Error('Progress payload exceeds 512 KB limit.'));
  }

  const next = progressWriteChain.then(() => {
    atomicWritePrivateJsonSync(getProgressFilePath(), serialized);
  });
  progressWriteChain = next.catch(() => {});
  return next;
}

function readInitialThemeSync(): 'light' | 'dark' {
  try {
    const filePath = getProgressFilePath();
    if (!fs.existsSync(filePath)) {
      return 'light';
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as { theme?: unknown };
    return parsed?.theme === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function assertTrustedSender(event: Electron.IpcMainInvokeEvent): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    throw new Error('Unauthorized IPC sender: window unavailable.');
  }
  if (event.sender !== mainWindow.webContents) {
    throw new Error('Unauthorized IPC sender: unexpected webContents.');
  }
  const mainFrame = mainWindow.webContents.mainFrame;
  if (!event.senderFrame || event.senderFrame !== mainFrame) {
    throw new Error('Unauthorized IPC sender: non-main frame blocked.');
  }

  const senderUrl = event.senderFrame.url || '';
  let parsed: URL;
  try {
    parsed = new URL(senderUrl);
  } catch {
    throw new Error('Unauthorized IPC sender: invalid origin.');
  }

  if (!app.isPackaged && ACTIVE_DEV_ORIGIN) {
    if (parsed.origin !== ACTIVE_DEV_ORIGIN) {
      throw new Error('Unauthorized IPC sender: unexpected dev origin.');
    }
    return;
  }

  if (parsed.protocol !== 'file:') {
    throw new Error('Unauthorized IPC sender: expected packaged file origin.');
  }

  const senderFilePath = path.resolve(fileURLToPath(parsed));
  if (!isPathInside(EXPECTED_DIST_DIR, senderFilePath)) {
    throw new Error('Unauthorized IPC sender: file outside app bundle.');
  }
}

async function checkToolInstalled(tool: string): Promise<boolean> {
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    await execFileAsync(cmd, [tool], {
      timeout: 3000,
      shell: false,
      env: buildSafeEnv(),
    });
    return true;
  } catch {
    return false;
  }
}

function readBoundedTextFile(filePath: string): string {
  const st = fs.lstatSync(filePath);
  if (st.size > MAX_BUILTIN_FILE_BYTES) {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.allocUnsafe(MAX_BUILTIN_FILE_BYTES);
      const bytesRead = fs.readSync(fd, buf, 0, MAX_BUILTIN_FILE_BYTES, 0);
      return buf.subarray(0, bytesRead).toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  }
  return fs.readFileSync(filePath, 'utf8');
}

function formatModeShort(st: fs.Stats): string {
  const prefix = st.isDirectory() ? 'd' : st.isSymbolicLink() ? 'l' : '-';
  const mode = st.mode & 0o777;
  const bits = ['r', 'w', 'x'];
  let perms = '';
  for (let shift = 6; shift >= 0; shift -= 3) {
    const triad = (mode >> shift) & 7;
    for (let b = 0; b < 3; b++) {
      perms += triad & (4 >> b) ? bits[b] : '-';
    }
  }
  return prefix + perms;
}

function copyFileNoFollow(src: string, dst: string): void {
  const noFollow = fs.constants.O_NOFOLLOW ?? 0;
  const srcFd = fs.openSync(src, fs.constants.O_RDONLY | noFollow);
  try {
    const st = fs.fstatSync(srcFd);
    if (!st.isFile()) {
      throw new Error('Source is not a regular file.');
    }
    if (st.size > MAX_BUILTIN_FILE_BYTES) {
      throw new Error('File exceeds the 2 MB copy safety limit.');
    }
    const buf = Buffer.allocUnsafe(st.size);
    let offset = 0;
    while (offset < st.size) {
      const n = fs.readSync(srcFd, buf, offset, st.size - offset, offset);
      if (n === 0) break;
      offset += n;
    }
    const dstFd = fs.openSync(
      dst,
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | noFollow,
      0o644
    );
    try {
      fs.writeFileSync(dstFd, buf.subarray(0, offset));
    } finally {
      fs.closeSync(dstFd);
    }
  } finally {
    fs.closeSync(srcFd);
  }
}

function validateSafeTargetPath(dst: string, realWorkspace: string): string | null {
  const base = path.basename(dst);
  if (SENSITIVE_DOT_SEGMENT_RE.test(base)) {
    return `Blocked for safety: cannot write to sensitive path "${base}".`;
  }
  const parentReal = fs.realpathSync(path.dirname(dst));
  if (!isPathInside(realWorkspace, parentReal)) {
    return 'Blocked for safety: destination resolves outside your workspace.';
  }
  if (fs.existsSync(dst)) {
    const st = fs.lstatSync(dst);
    if (st.isSymbolicLink()) {
      return 'Blocked for safety: refusing to overwrite a symbolic link.';
    }
  }
  return null;
}

function executeBuiltinCommand(
  plan: Extract<SafeCommandPlan, { kind: 'builtin' }>,
  workingDir: string,
  realWorkspace: string
): { ok: boolean; stdout: string; stderr: string; exitCode: number } {
  try {
    switch (plan.command) {
      case 'pwd':
        return { ok: true, stdout: `${workingDir}\n`, stderr: '', exitCode: 0 };

      case 'echo':
        return { ok: true, stdout: `${plan.args.join(' ')}\n`, stderr: '', exitCode: 0 };

      case 'ls': {
        const showAll = plan.flags.has('a');
        const longFmt = plan.flags.has('l');
        const onePerLine = plan.flags.has('1') || longFmt;
        const blocks: string[] = [];

        for (const target of plan.paths) {
          const st = fs.lstatSync(target);
          if (!st.isDirectory()) {
            const name = path.basename(target);
            blocks.push(
              longFmt
                ? `${formatModeShort(st)} ${String(st.size).padStart(8)} ${st.mtime.toISOString().slice(0, 16).replace('T', ' ')} ${name}`
                : name
            );
            continue;
          }

          const entries = fs
            .readdirSync(target, { withFileTypes: true })
            .filter((e) => showAll || !e.name.startsWith('.'))
            .sort((a, b) => a.name.localeCompare(b.name));

          const lines = entries.map((entry) => {
            const suffix = entry.isDirectory() ? '/' : '';
            if (!longFmt) {
              return `${entry.name}${suffix}`;
            }
            const entryPath = path.join(target, entry.name);
            const est = fs.lstatSync(entryPath);
            const mtime = est.mtime.toISOString().slice(0, 16).replace('T', ' ');
            return `${formatModeShort(est)} ${String(est.size).padStart(8)} ${mtime} ${entry.name}${suffix}`;
          });

          const header = plan.paths.length > 1 ? `${path.relative(workingDir, target) || '.'}:\n` : '';
          blocks.push(header + lines.join(onePerLine ? '\n' : '  '));
        }

        const out = blocks.join('\n\n');
        return { ok: true, stdout: out ? `${out}\n` : '', stderr: '', exitCode: 0 };
      }

      case 'cat': {
        const chunks = plan.paths.map((p) => readBoundedTextFile(p));
        return { ok: true, stdout: chunks.join(''), stderr: '', exitCode: 0 };
      }

      case 'head':
      case 'tail': {
        const count = plan.lineCount ?? 10;
        const chunks = plan.paths.map((p) => {
          const text = readBoundedTextFile(p);
          const lines = text.split(/\r?\n/);
          const slice = plan.command === 'head' ? lines.slice(0, count) : lines.slice(-count);
          const prefix = plan.paths.length > 1 ? `==> ${path.basename(p)} <==\n` : '';
          return prefix + slice.join('\n');
        });
        return { ok: true, stdout: `${chunks.join('\n')}\n`, stderr: '', exitCode: 0 };
      }

      case 'wc': {
        const rows = plan.paths.map((p) => {
          const text = readBoundedTextFile(p);
          const lines = text === '' ? 0 : text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
          const words = text.trim() ? text.trim().split(/\s+/).length : 0;
          const bytes = Buffer.byteLength(text, 'utf8');
          const showAll = plan.flags.size === 0;
          const cols: string[] = [];
          if (showAll || plan.flags.has('l')) cols.push(String(lines).padStart(6));
          if (showAll || plan.flags.has('w')) cols.push(String(words).padStart(6));
          if (showAll || plan.flags.has('c')) cols.push(String(bytes).padStart(6));
          return `${cols.join(' ')} ${path.relative(workingDir, p) || path.basename(p)}`;
        });
        return { ok: true, stdout: `${rows.join('\n')}\n`, stderr: '', exitCode: 0 };
      }

      case 'stat': {
        const rows = plan.paths.map((p) => {
          const st = fs.lstatSync(p);
          const kind = st.isDirectory() ? 'directory' : st.isSymbolicLink() ? 'symlink' : 'regular file';
          return [
            `  File: ${path.relative(workingDir, p) || '.'}`,
            `  Type: ${kind}`,
            `  Size: ${st.size} bytes`,
            `  Mode: ${formatModeShort(st)}`,
            `Modify: ${st.mtime.toISOString()}`,
          ].join('\n');
        });
        return { ok: true, stdout: `${rows.join('\n\n')}\n`, stderr: '', exitCode: 0 };
      }

      case 'mkdir': {
        const recursive = plan.flags.has('p');
        for (const p of plan.paths) {
          fs.mkdirSync(p, { recursive });
        }
        return { ok: true, stdout: '', stderr: '', exitCode: 0 };
      }

      case 'touch': {
        const now = new Date();
        for (const p of plan.paths) {
          if (fs.existsSync(p)) {
            fs.utimesSync(p, now, now);
          } else {
            fs.writeFileSync(p, '', { encoding: 'utf8', flag: 'wx' });
          }
        }
        return { ok: true, stdout: '', stderr: '', exitCode: 0 };
      }

      case 'cp': {
        const [src, dstRaw] = plan.paths;
        let dst = dstRaw;
        if (fs.existsSync(dst) && fs.lstatSync(dst).isDirectory()) {
          dst = path.join(dst, path.basename(src));
        }
        const err = validateSafeTargetPath(dst, realWorkspace);
        if (err) {
          return { ok: false, stdout: '', stderr: err, exitCode: 126 };
        }
        copyFileNoFollow(src, dst);
        return { ok: true, stdout: '', stderr: '', exitCode: 0 };
      }

      case 'mv': {
        const [src, dstRaw] = plan.paths;
        let dst = dstRaw;
        if (fs.existsSync(dst) && fs.lstatSync(dst).isDirectory()) {
          dst = path.join(dst, path.basename(src));
        }
        const err = validateSafeTargetPath(dst, realWorkspace);
        if (err) {
          return { ok: false, stdout: '', stderr: err, exitCode: 126 };
        }
        fs.renameSync(src, dst);
        return { ok: true, stdout: '', stderr: '', exitCode: 0 };
      }

      case 'find': {
        const rootTarget = plan.paths[0] || workingDir;
        const { maxDepth = 5, type, name } = plan.findOpts ?? {};
        const matches: string[] = [];
        const walk = (dir: string, depth: number) => {
          if (depth > maxDepth || matches.length >= 1000) return;
          const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
          for (const entry of entries) {
            if (SENSITIVE_DOT_SEGMENT_RE.test(entry.name)) continue;
            const full = path.join(dir, entry.name);
            let st: fs.Stats;
            try {
              st = fs.lstatSync(full);
            } catch {
              continue;
            }
            if (st.isSymbolicLink()) continue;
            const isDir = st.isDirectory();
            const isFile = st.isFile();
            const typeOk = !type || (type === 'd' ? isDir : isFile);
            const nameOk = !name || entry.name === name;
            if (typeOk && nameOk) {
              const rel = path.relative(workingDir, full).replaceAll('\\', '/');
              matches.push(rel.startsWith('.') ? rel : `./${rel}`);
            }
            if (isDir && depth < maxDepth) {
              walk(full, depth + 1);
            }
          }
        };
        const rootStat = fs.lstatSync(rootTarget);
        if (!rootStat.isSymbolicLink()) {
          const relRoot = path.relative(workingDir, rootTarget).replaceAll('\\', '/') || '.';
          const rootTypeOk = !type || (type === 'd' ? rootStat.isDirectory() : rootStat.isFile());
          const rootNameOk = !name || path.basename(rootTarget) === name;
          if (rootTypeOk && rootNameOk) matches.push(relRoot);
          if (rootStat.isDirectory()) walk(rootTarget, 1);
        }
        return { ok: true, stdout: matches.length ? `${matches.join('\n')}\n` : '', stderr: '', exitCode: 0 };
      }

      default:
        return { ok: false, stdout: '', stderr: `Unsupported command: ${plan.command}`, exitCode: 126 };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Filesystem command failed.';
    return { ok: false, stdout: '', stderr: msg, exitCode: 1 };
  }
}

async function readBoundedResponseText(
  response: Response,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      return { ok: false, error: 'Provider response exceeded the 2 MB safety limit.' };
    }
    return { ok: true, text };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, error: 'Provider response exceeded the 2 MB safety limit.' };
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const combined = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
  return { ok: true, text: combined.toString('utf8') };
}

function extractUpstreamErrorMessage(json: Record<string, unknown> | null, rawText: string, rawStatus: number): string {
  const errField = json?.error;
  if (typeof errField === 'string' && errField.trim()) {
    return errField.trim().slice(0, 240);
  }
  if (errField && typeof errField === 'object') {
    const nested = (errField as Record<string, unknown>).message;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim().slice(0, 240);
    }
  }
  if (typeof json?.message === 'string' && json.message.trim()) {
    return json.message.trim().slice(0, 240);
  }
  const snippet = rawText.trim().slice(0, 240);
  return snippet || `HTTP ${rawStatus}`;
}

interface ProviderCallRequest {
  provider: ProviderId;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  systemPrompt?: string;
  prompt: string;
}

async function handleProviderCall(rawReq: unknown) {
  const start = Date.now();
  let effectiveApiKey = '';
  let providerLabel: ProviderId | 'unknown' = 'unknown';
  let ollamaDisplayUrl = 'http://localhost:11434';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);

  try {
    if (!rawReq || typeof rawReq !== 'object' || Array.isArray(rawReq)) {
      return { ok: false, latencyMs: 0, error: 'Invalid provider request.' };
    }

    const req = rawReq as Partial<ProviderCallRequest>;
    const provider = req.provider;
    if (!provider || !ALL_PROVIDERS.includes(provider)) {
      return { ok: false, latencyMs: 0, error: `Unsupported provider: ${String(provider)}` };
    }
    providerLabel = provider;

    const modelCheck = validateModelName(req.model);
    if (!modelCheck.ok) {
      return { ok: false, latencyMs: 0, error: modelCheck.error };
    }
    const model = modelCheck.model;

    if (typeof req.prompt !== 'string' || !req.prompt.trim()) {
      return { ok: false, latencyMs: 0, error: 'Prompt cannot be empty.' };
    }
    const prompt = req.prompt.trim();
    if (prompt.length > 64_000) {
      return { ok: false, latencyMs: 0, error: 'Prompt exceeds maximum length.' };
    }

    const systemPrompt =
      typeof req.systemPrompt === 'string' && req.systemPrompt.trim()
        ? req.systemPrompt.trim().slice(0, 16_000)
        : undefined;

    const providedKey = typeof req.apiKey === 'string' ? req.apiKey.trim() : '';
    if (isCloudProvider(provider)) {
      effectiveApiKey = providedKey || getDecryptedProviderApiKey(provider);
      if (!effectiveApiKey) {
        return {
          ok: false,
          latencyMs: 0,
          error: `No API key saved for ${provider}. Add your key in API & Mode Settings, or switch to Practice Mode.`,
        };
      }
    }

    let url = '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let body: Record<string, unknown> = {};

    if (provider === 'openai') {
      url = `${PINNED_PROVIDER_BASE_URLS.openai}/chat/completions`;
      headers.Authorization = `Bearer ${effectiveApiKey}`;
      const messages: Array<{ role: string; content: string }> = [];
      if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
      messages.push({ role: 'user', content: prompt });
      body = { model, messages };
    } else if (provider === 'anthropic') {
      url = `${PINNED_PROVIDER_BASE_URLS.anthropic}/v1/messages`;
      headers['x-api-key'] = effectiveApiKey;
      headers['anthropic-version'] = '2023-06-01';
      body = {
        model,
        max_tokens: 2048,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        messages: [{ role: 'user', content: prompt }],
      };
    } else if (provider === 'gemini') {
      url = `${PINNED_PROVIDER_BASE_URLS.gemini}/models/${encodeURIComponent(model)}:generateContent`;
      headers['x-goog-api-key'] = effectiveApiKey;
      body = {
        ...(systemPrompt
          ? { system_instruction: { parts: [{ text: systemPrompt }] } }
          : {}),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      };
    } else {
      const ollamaCheck = validateOllamaUrl(typeof req.baseUrl === 'string' ? req.baseUrl : undefined);
      if (!ollamaCheck.ok) {
        return { ok: false, latencyMs: 0, error: ollamaCheck.error };
      }
      ollamaDisplayUrl = ollamaCheck.url;
      url = `${ollamaCheck.url}/api/chat`;
      const messages: Array<{ role: string; content: string }> = [];
      if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
      messages.push({ role: 'user', content: prompt });
      body = { model, stream: false, messages };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      redirect: 'error',
      signal: controller.signal,
    });

    const latencyMs = Date.now() - start;
    const rawStatus = response.status;
    const bodyRead = await readBoundedResponseText(response, MAX_PROVIDER_RESPONSE_BYTES);
    if (!bodyRead.ok) {
      return { ok: false, latencyMs, rawStatus, error: bodyRead.error };
    }

    const rawText = bodyRead.text;
    let json: Record<string, unknown> | null = null;
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        json = parsed as Record<string, unknown>;
      }
    } catch {
      json = null;
    }

    if (!response.ok) {
      const upstreamMsg = scrubSecretsFromText(
        extractUpstreamErrorMessage(json, rawText, rawStatus),
        effectiveApiKey
      );
      let friendly = `Provider returned HTTP ${rawStatus}: ${upstreamMsg}`;
      if (rawStatus === 401 || rawStatus === 403) {
        friendly = `Authentication failed (HTTP ${rawStatus}). Double-check that your ${provider} API key is active and saved completely.`;
      } else if (rawStatus === 429) {
        friendly = `Rate limit or credit limit reached (HTTP 429). Check your ${provider} billing cap or wait a moment.`;
      } else if (rawStatus === 404) {
        friendly = `Model "${model}" was not found on ${provider} (HTTP 404). Try selecting another model in Settings.`;
      }
      return { ok: false, latencyMs, rawStatus, error: friendly };
    }

    let text = '';
    let inputTokens: number | undefined;
    let outputTokens: number | undefined;

    if (provider === 'openai') {
      const choices = Array.isArray(json?.choices) ? (json.choices as Array<Record<string, unknown>>) : [];
      const message = choices[0]?.message as Record<string, unknown> | undefined;
      text = typeof message?.content === 'string' ? message.content : '';
      const usage = json?.usage as Record<string, unknown> | undefined;
      inputTokens = typeof usage?.prompt_tokens === 'number' ? usage.prompt_tokens : undefined;
      outputTokens = typeof usage?.completion_tokens === 'number' ? usage.completion_tokens : undefined;
    } else if (provider === 'anthropic') {
      const blocks = Array.isArray(json?.content) ? (json.content as Array<Record<string, unknown>>) : [];
      text = blocks
        .filter((b) => b?.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text as string)
        .join('\n');
      const usage = json?.usage as Record<string, unknown> | undefined;
      inputTokens = typeof usage?.input_tokens === 'number' ? usage.input_tokens : undefined;
      outputTokens = typeof usage?.output_tokens === 'number' ? usage.output_tokens : undefined;
    } else if (provider === 'gemini') {
      const candidates = Array.isArray(json?.candidates)
        ? (json.candidates as Array<Record<string, unknown>>)
        : [];
      const content = candidates[0]?.content as Record<string, unknown> | undefined;
      const parts = Array.isArray(content?.parts) ? (content.parts as Array<Record<string, unknown>>) : [];
      text = parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('\n');
      const usage = json?.usageMetadata as Record<string, unknown> | undefined;
      inputTokens = typeof usage?.promptTokenCount === 'number' ? usage.promptTokenCount : undefined;
      outputTokens = typeof usage?.candidatesTokenCount === 'number' ? usage.candidatesTokenCount : undefined;
    } else {
      const message = json?.message as Record<string, unknown> | undefined;
      text =
        typeof message?.content === 'string'
          ? message.content
          : typeof json?.response === 'string'
            ? json.response
            : '';
      inputTokens = typeof json?.prompt_eval_count === 'number' ? json.prompt_eval_count : undefined;
      outputTokens = typeof json?.eval_count === 'number' ? json.eval_count : undefined;
    }

    return {
      ok: true,
      text,
      inputTokens,
      outputTokens,
      latencyMs,
      rawStatus,
    };
  } catch (err: unknown) {
    const latencyMs = Date.now() - start;
    const errObj = err as { name?: string; message?: string } | null;
    if (errObj?.name === 'AbortError') {
      return { ok: false, latencyMs, error: 'Request timed out after 30 seconds.' };
    }
    if (providerLabel === 'ollama') {
      return {
        ok: false,
        latencyMs,
        error: `Could not connect to local Ollama at ${ollamaDisplayUrl}. Make sure Ollama is running (try "ollama serve").`,
      };
    }
    const safeMsg = scrubSecretsFromText(errObj?.message || 'Network request failed.', effectiveApiKey);
    return {
      ok: false,
      latencyMs,
      error: `Network error calling ${providerLabel}: ${safeMsg}`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function writeFileNoFollow(destFile: string, content: string): void {
  const noFollowFlag = typeof fs.constants.O_NOFOLLOW === 'number' ? fs.constants.O_NOFOLLOW : 0;
  const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | noFollowFlag;
  const fd = fs.openSync(destFile, flags, 0o644);
  try {
    fs.writeFileSync(fd, content, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

function registerIpcHandlers() {
  ipcMain.handle('zero2ai:saveApiKey', async (event, provider: unknown, apiKey: unknown) => {
    assertTrustedSender(event);
    if (!isCloudProvider(provider)) {
      return { ok: false, encrypted: false, error: 'API keys are only stored for cloud providers (openai, anthropic, gemini).' };
    }
    if (typeof apiKey !== 'string') {
      return { ok: false, encrypted: false, error: 'API key must be a string.' };
    }
    try {
      return await storeProviderApiKey(provider, apiKey);
    } catch (err: unknown) {
      return {
        ok: false,
        encrypted: false,
        error: err instanceof Error ? err.message : 'Failed to save encrypted API key.',
      };
    }
  });

  ipcMain.handle('zero2ai:clearApiKey', async (event, provider: unknown) => {
    assertTrustedSender(event);
    if (!isCloudProvider(provider)) {
      return { ok: false };
    }
    return clearProviderApiKey(provider);
  });

  ipcMain.handle('zero2ai:getApiKeyStatus', async (event) => {
    assertTrustedSender(event);
    return getApiKeyStatusMap();
  });

  ipcMain.handle(
    'zero2ai:exportProject',
    async (event, folderName: unknown, files: unknown) => {
      assertTrustedSender(event);
      try {
        const workspace = ensureWorkspaceDir();
        const validation = validateExportProjectPlan(folderName, files, workspace);
        if (!validation.ok) {
          return { ok: false, path: '', error: validation.error };
        }

        const { realWorkspace, targetDir, entries } = validation.plan;
        fs.mkdirSync(targetDir, { recursive: true });

        const realTargetDir = fs.realpathSync(targetDir);
        if (!isPathInside(realWorkspace, realTargetDir) || realTargetDir === realWorkspace) {
          return { ok: false, path: '', error: 'Export directory resolves outside workspace.' };
        }

        for (const entry of entries) {
          const parentDir = path.dirname(entry.destFile);
          fs.mkdirSync(parentDir, { recursive: true });
          const realParent = fs.realpathSync(parentDir);
          if (!isPathInside(realTargetDir, realParent)) {
            return {
              ok: false,
              path: '',
              error: `Export path escaped workspace: "${entry.relPath}"`,
            };
          }
          writeFileNoFollow(entry.destFile, entry.content);
        }

        return { ok: true, path: realTargetDir };
      } catch (err: unknown) {
        return {
          ok: false,
          path: '',
          error: err instanceof Error ? err.message : 'Failed to export project files.',
        };
      }
    }
  );

  ipcMain.handle('zero2ai:openPath', async (event, targetPath: unknown) => {
    assertTrustedSender(event);
    try {
      const workspace = ensureWorkspaceDir();
      const check = validateOpenPathTarget(targetPath, workspace);
      if (!check.ok) {
        return { ok: false, error: check.error };
      }
      const errMsg = await shell.openPath(check.realTarget);
      if (errMsg) {
        return { ok: false, error: errMsg };
      }
      return { ok: true };
    } catch (err: unknown) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to open directory.',
      };
    }
  });

  ipcMain.handle('zero2ai:runSafeCommand', async (event, command: unknown, cwd?: unknown) => {
    assertTrustedSender(event);
    const workspace = ensureWorkspaceDir();
    const dirCheck = resolveSafeWorkingDir(typeof cwd === 'string' ? cwd : undefined, workspace);
    if (!dirCheck.ok) {
      return {
        ok: false,
        stdout: '',
        stderr: dirCheck.error || 'Invalid working directory.',
        exitCode: 1,
        cwd: dirCheck.dir,
      };
    }

    const workingDir = dirCheck.dir;
    const planCheck = validateSafeCommandPlan(String(command ?? ''), workingDir, workspace);
    if (!planCheck.ok) {
      return {
        ok: false,
        stdout: '',
        stderr: planCheck.error,
        exitCode: 126,
        cwd: workingDir,
      };
    }

    const { plan } = planCheck;
    if (plan.kind === 'cd') {
      return {
        ok: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
        cwd: plan.targetDir,
      };
    }

    if (plan.kind === 'builtin') {
      const realWorkspace = fs.realpathSync(workspace);
      const res = executeBuiltinCommand(plan, workingDir, realWorkspace);
      return {
        ok: res.ok,
        stdout: truncateOutput(res.stdout),
        stderr: truncateOutput(res.stderr),
        exitCode: res.exitCode,
        cwd: workingDir,
      };
    }

    const nullDev = process.platform === 'win32' ? 'NUL' : '/dev/null';
    const isGitOp = plan.binary === 'git' && plan.args[0] !== '--version' && plan.args[0] !== '-v';
    const gitSub = isGitOp ? plan.args[0] : '';
    const gitExtraFlags = ['diff', 'log', 'show'].includes(gitSub) ? ['--no-ext-diff', '--no-textconv'] : [];
    const execArgs = isGitOp
      ? [
          '-c', `core.hooksPath=${nullDev}`,
          '-c', 'core.fsmonitor=false',
          '-c', 'core.pager=cat',
          '-c', 'diff.external=',
          '-c', `core.attributesFile=${nullDev}`,
          '-c', 'safe.bareRepository=explicit',
          gitSub,
          ...gitExtraFlags,
          ...plan.args.slice(1),
        ]
      : plan.args;

    const childEnv = isGitOp
      ? {
          ...buildSafeEnv(),
          GIT_CONFIG_NOSYSTEM: '1',
          GIT_CONFIG_GLOBAL: nullDev,
          GIT_PAGER: 'cat',
          GIT_EXTERNAL_DIFF: '',
        }
      : buildSafeEnv();

    try {
      const { stdout, stderr } = await execFileAsync(plan.binary, execArgs, {
        cwd: workingDir,
        shell: false,
        timeout: COMMAND_TIMEOUT_MS,
        maxBuffer: MAX_OUTPUT_BYTES * 2,
        env: childEnv,
      });
      return {
        ok: true,
        stdout: truncateOutput(stdout || ''),
        stderr: truncateOutput(stderr || ''),
        exitCode: 0,
        cwd: workingDir,
      };
    } catch (err: unknown) {
      const e = err as {
        code?: number | string;
        killed?: boolean;
        signal?: string;
        stdout?: string;
        stderr?: string;
        message?: string;
      };
      const exitCode = typeof e?.code === 'number' ? e.code : 1;
      const timedOut = Boolean(e?.killed && e?.signal === 'SIGTERM');
      const notFound = e?.code === 'ENOENT';
      return {
        ok: false,
        stdout: truncateOutput(e?.stdout || ''),
        stderr: truncateOutput(
          timedOut
            ? 'Command timed out after 15 seconds.'
            : notFound
              ? `Command "${plan.binary}" is not installed on this machine.`
              : e?.stderr || e?.message || 'Command failed.'
        ),
        exitCode,
        cwd: workingDir,
      };
    }
  });

  ipcMain.handle('zero2ai:testProviderCall', async (event, req: unknown) => {
    assertTrustedSender(event);
    return handleProviderCall(req);
  });

  ipcMain.handle('zero2ai:getEnvironmentInfo', async (event) => {
    assertTrustedSender(event);
    const defaultWorkspace = ensureWorkspaceDir();
    const [node, git, claude, ollama] = await Promise.all([
      checkToolInstalled('node'),
      checkToolInstalled('git'),
      checkToolInstalled('claude'),
      checkToolInstalled('ollama'),
    ]);

    return {
      platform: process.platform,
      homeDir: os.homedir(),
      defaultWorkspace,
      installedTools: { node, git, claude, ollama },
      isDesktopApp: true,
    };
  });

  ipcMain.handle('zero2ai:loadProgress', async (event) => {
    assertTrustedSender(event);
    try {
      const filePath = getProgressFilePath();
      if (!fs.existsSync(filePath)) {
        return null;
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }

      // Automatic migration: scrub any legacy plaintext apiKey from progress.json into safeStorage
      const apiConfig = parsed.apiConfig as Record<string, unknown> | undefined;
      if (apiConfig && typeof apiConfig === 'object' && !Array.isArray(apiConfig)) {
        const legacyKey = typeof apiConfig.apiKey === 'string' ? apiConfig.apiKey.trim() : '';
        if (legacyKey) {
          if (isCloudProvider(apiConfig.provider)) {
            await storeProviderApiKey(apiConfig.provider, legacyKey).catch(() => {});
          }
          apiConfig.apiKey = '';
          delete apiConfig.hasSavedKey;
          await queueProgressWrite(parsed).catch(() => {});
        } else {
          apiConfig.apiKey = '';
        }
      }

      return parsed;
    } catch {
      return null;
    }
  });

  ipcMain.handle('zero2ai:saveProgress', async (event, progress: unknown) => {
    assertTrustedSender(event);
    try {
      await queueProgressWrite(progress);
    } catch {
      // Ignore write errors so renderer never crashes
    }
  });

  ipcMain.handle('marain:registerPreview', async (event, html: unknown) => {
    assertTrustedSender(event);
    if (typeof html !== 'string' || Buffer.byteLength(html, 'utf8') > MAX_PREVIEW_HTML_BYTES) {
      throw new Error('Invalid or oversized preview HTML payload.');
    }
    const id = crypto.randomBytes(12).toString('hex');
    previewStore.set(id, html);
    while (previewStore.size > MAX_PREVIEW_ENTRIES) {
      const oldest = previewStore.keys().next().value;
      if (oldest) previewStore.delete(oldest);
    }
    return `marain-preview://sandbox/${id}`;
  });
}

function resolveAppIconPath(): string | undefined {
  const candidates = [
    path.join(__dirname, '../build/icon.png'),
    path.join(process.resourcesPath || '', 'build/icon.png'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function registerPreviewProtocol() {
  const previewCsp =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'self';";
  protocol.handle('marain-preview', (request) => {
    try {
      const parsed = new URL(request.url);
      const id = parsed.pathname.replace(/^\/+/, '');
      const html = previewStore.get(id);
      if (!html) {
        return new Response('Preview expired', { status: 404, headers: { 'Content-Type': 'text/plain' } });
      }
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': previewCsp,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return new Response('Invalid preview URL', { status: 400, headers: { 'Content-Type': 'text/plain' } });
    }
  });
}

function configureSessionSecurity() {
  const defaultSession = session.defaultSession;

  defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  defaultSession.setPermissionCheckHandler(() => false);

  const cspHeader =
    !app.isPackaged && ACTIVE_DEV_ORIGIN
      ? `default-src 'self'; script-src 'self' 'unsafe-inline' ${ACTIVE_DEV_ORIGIN}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src 'self' blob: marain-preview:; connect-src 'self' ${ACTIVE_DEV_ORIGIN} ${ACTIVE_DEV_ORIGIN.replace(/^http:/, 'ws:')}; object-src 'none'; base-uri 'none'; form-action 'none';`
      : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src 'self' blob: marain-preview:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none';";

  defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.url.startsWith('marain-preview://')) {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }
    const responseHeaders = { ...(details.responseHeaders || {}) };
    for (const key of Object.keys(responseHeaders)) {
      if (key.toLowerCase() === 'content-security-policy') {
        delete responseHeaders[key];
      }
    }
    responseHeaders['Content-Security-Policy'] = [cspHeader];
    callback({ responseHeaders });
  });
}

function createMainWindow() {
  const initialTheme = readInitialThemeSync();
  const iconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'Marain Studio',
    backgroundColor: initialTheme === 'dark' ? '#020617' : '#FAFAF7',
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });

  // Block all unexpected navigations, redirects, and webview attachments
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });
  mainWindow.webContents.on('will-redirect', (event) => {
    event.preventDefault();
  });
  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        shell.openExternal(parsed.toString()).catch(() => {});
      }
    } catch {
      // Ignore invalid URLs
    }
    return { action: 'deny' };
  });

  if (!app.isPackaged && ACTIVE_DEV_ORIGIN) {
    mainWindow.loadURL(ACTIVE_DEV_ORIGIN);
  } else {
    mainWindow.loadFile(path.join(EXPECTED_DIST_DIR, 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    ensureWorkspaceDir();
    registerPreviewProtocol();
    configureSessionSecurity();
    registerIpcHandlers();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
