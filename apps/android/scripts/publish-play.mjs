#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ANDROID_DIR = path.resolve(__dirname, "..");
export const REPO_ROOT = path.resolve(ANDROID_DIR, "..", "..");
export const GRADLE_PATH = path.join(ANDROID_DIR, "app", "build.gradle.kts");
export const AAB_PATH = path.join(
  ANDROID_DIR,
  "app",
  "build",
  "outputs",
  "bundle",
  "release",
  "app-release.aab",
);
export const DEFAULT_KEY_PATH = path.join(ANDROID_DIR, "play-service-account.json");
export const DEFAULT_PACKAGE_NAME = "app.marain.learn";
export const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";
export const PLAY_SCOPE = "https://www.googleapis.com/auth/androidpublisher";
export const PLAY_API_BASE = "https://androidpublisher.googleapis.com/androidpublisher/v3";
export const PLAY_UPLOAD_BASE = "https://androidpublisher.googleapis.com/upload/androidpublisher/v3";
export const MAX_RELEASE_NOTES_LENGTH = 500;
export const VALID_TRACKS = new Set(["internal", "alpha", "beta", "production"]);
export const VALID_STATUSES = new Set(["completed", "draft"]);
export const VERSION_NAME_REGEX =
  /^[0-9]+(?:\.[0-9]+){1,3}(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export const PACKAGE_NAME_REGEX = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;
export const ALLOWED_TOKEN_HOSTS = new Set(["oauth2.googleapis.com", "accounts.google.com"]);
export const OAUTH_TIMEOUT_MS = 30_000;
export const API_TIMEOUT_MS = 30_000;
export const UPLOAD_TIMEOUT_MS = 300_000;

const USAGE = `Marain Google Play Developer API v3 Uploader (zero-dependency)

Usage:
  ./publish-internal.sh [options]
  node apps/android/scripts/publish-play.mjs [options]

Options:
  --track <name>            Release track: internal (default), alpha, beta, production
  --notes "<text>"          en-US release notes (max ${MAX_RELEASE_NOTES_LENGTH} chars; default generated)
  --bump                    Auto-increment versionCode in apps/android/app/build.gradle.kts
  --version-name <X.Y.Z>    Update versionName in apps/android/app/build.gradle.kts
  --skip-build              Upload existing signed app-release.aab without rebuilding
  --allow-version-mismatch  Allow uploading an AAB whose versionCode differs from build.gradle.kts
  --key <path>              Service account JSON file path (default: $PLAY_SERVICE_ACCOUNT_JSON
                            or apps/android/play-service-account.json; inline JSON disallowed here)
  --status <state>          Release status: completed (default) or draft
  --dry-run                 Validate config, version, notes, keystore (unless --skip-build),
                            key (if present), and AAB, and print planned API steps without
                            making network calls
  -h, --help                Show this help message

Examples:
  ./publish-internal.sh --dry-run --skip-build --notes "v1.2.0 internal test"
  ./publish-internal.sh --skip-build --notes "v1.2.0 — Initial internal test release"
  ./publish-internal.sh --bump --notes "v1.2.1 — Bug fixes and polish"
  ./publish-internal.sh --skip-build --status draft --notes "v1.2.0 draft upload"
`;

export function escapePosixShellArg(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

export function parseArgs(argv) {
  const opts = {
    track: "internal",
    notes: null,
    bump: false,
    versionName: null,
    skipBuild: false,
    allowVersionMismatch: false,
    key: null,
    status: "completed",
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    let flag = arg;
    let inlineVal = null;

    if (arg.startsWith("--") && arg.includes("=")) {
      const idx = arg.indexOf("=");
      flag = arg.slice(0, idx);
      inlineVal = arg.slice(idx + 1);
    }

    const readValue = (name) => {
      if (inlineVal !== null) return inlineVal;
      if (i + 1 >= argv.length) {
        throw new Error(`Missing value for ${name}`);
      }
      const next = argv[i + 1];
      if (next.startsWith("-")) {
        throw new Error(
          `Missing value for ${name} (got flag "${next}"; use ${name}=... if the value intentionally starts with "-")`,
        );
      }
      return argv[++i];
    };

    switch (flag) {
      case "-h":
      case "--help":
        opts.help = true;
        break;
      case "--track":
        opts.track = readValue("--track");
        break;
      case "--notes":
        opts.notes = readValue("--notes");
        break;
      case "--bump":
        if (inlineVal !== null) {
          throw new Error("--bump does not accept a value");
        }
        opts.bump = true;
        break;
      case "--version-name":
        opts.versionName = readValue("--version-name");
        break;
      case "--skip-build":
        if (inlineVal !== null) {
          throw new Error("--skip-build does not accept a value");
        }
        opts.skipBuild = true;
        break;
      case "--allow-version-mismatch":
        if (inlineVal !== null) {
          throw new Error("--allow-version-mismatch does not accept a value");
        }
        opts.allowVersionMismatch = true;
        break;
      case "--key":
        opts.key = readValue("--key");
        break;
      case "--status":
        opts.status = readValue("--status");
        break;
      case "--dry-run":
        if (inlineVal !== null) {
          throw new Error("--dry-run does not accept a value");
        }
        opts.dryRun = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}\nRun with --help to see supported options.`);
    }
  }

  if (!VALID_TRACKS.has(opts.track)) {
    throw new Error(
      `Invalid --track "${opts.track}". Must be one of: ${[...VALID_TRACKS].join(", ")}.`,
    );
  }
  if (!VALID_STATUSES.has(opts.status)) {
    throw new Error(
      `Invalid --status "${opts.status}". Must be one of: ${[...VALID_STATUSES].join(", ")}.`,
    );
  }
  if (opts.versionName !== null) {
    if (!opts.versionName.trim()) {
      throw new Error("--version-name cannot be empty.");
    }
    if (!VERSION_NAME_REGEX.test(opts.versionName)) {
      throw new Error(
        `Invalid --version-name "${opts.versionName}". Must match semantic version format (e.g. 1.2.3, 1.2.3-rc.1, 1.2.3+build.4).`,
      );
    }
  }
  if (opts.key !== null && !opts.key.trim()) {
    throw new Error("--key cannot be empty.");
  }

  return opts;
}

export function validateReleaseNotes(notes) {
  if (typeof notes !== "string" || notes.trim().length === 0) {
    throw new Error("Release notes cannot be empty.");
  }
  if (notes.length > MAX_RELEASE_NOTES_LENGTH) {
    throw new Error(
      `Release notes exceed Google Play's ${MAX_RELEASE_NOTES_LENGTH}-character limit ` +
        `(${notes.length}/${MAX_RELEASE_NOTES_LENGTH} characters). Shorten --notes and retry.`,
    );
  }
  return notes;
}

/**
 * Replaces Kotlin line (`//`) and block (`/* ... *\/`, including nested) comments
 * with spaces while preserving string/char literals, newlines, and exact character offsets.
 */
export function maskKotlinComments(text) {
  const out = [];
  let i = 0;
  const n = text.length;

  while (i < n) {
    const ch = text[i];
    const next = i + 1 < n ? text[i + 1] : "";

    // Triple-quoted raw string literal
    if (ch === '"' && text[i + 1] === '"' && text[i + 2] === '"') {
      out.push('"', '"', '"');
      i += 3;
      while (i < n) {
        if (text[i] === '"' && text[i + 1] === '"' && text[i + 2] === '"') {
          out.push('"', '"', '"');
          i += 3;
          break;
        }
        out.push(text[i++]);
      }
      continue;
    }

    // Standard double-quoted string literal
    if (ch === '"') {
      out.push(ch);
      i++;
      while (i < n) {
        const c = text[i++];
        out.push(c);
        if (c === "\\" && i < n) {
          out.push(text[i++]);
        } else if (c === '"') {
          break;
        }
      }
      continue;
    }

    // Single-quoted char literal
    if (ch === "'") {
      out.push(ch);
      i++;
      while (i < n) {
        const c = text[i++];
        out.push(c);
        if (c === "\\" && i < n) {
          out.push(text[i++]);
        } else if (c === "'" || c === "\n") {
          break;
        }
      }
      continue;
    }

    // Line comment
    if (ch === "/" && next === "/") {
      out.push(" ", " ");
      i += 2;
      while (i < n && text[i] !== "\n" && text[i] !== "\r") {
        out.push(" ");
        i++;
      }
      continue;
    }

    // Block comment (Kotlin allows nesting)
    if (ch === "/" && next === "*") {
      let depth = 1;
      out.push(" ", " ");
      i += 2;
      while (i < n && depth > 0) {
        if (text[i] === "/" && text[i + 1] === "*") {
          depth++;
          out.push(" ", " ");
          i += 2;
        } else if (text[i] === "*" && text[i + 1] === "/") {
          depth--;
          out.push(" ", " ");
          i += 2;
        } else if (text[i] === "\n" || text[i] === "\r") {
          out.push(text[i++]);
        } else {
          out.push(" ");
          i++;
        }
      }
      continue;
    }

    out.push(ch);
    i++;
  }

  return out.join("");
}

function findDefaultConfigScope(masked) {
  const match = /\bdefaultConfig\s*\{/.exec(masked);
  if (!match) {
    return { start: 0, end: masked.length };
  }

  const openBrace = match.index + match[0].length - 1;
  let depth = 1;
  let i = openBrace + 1;
  const n = masked.length;

  while (i < n && depth > 0) {
    const c = masked[i];
    if (c === '"') {
      i++;
      while (i < n) {
        if (masked[i] === "\\") {
          i += 2;
        } else if (masked[i] === '"') {
          i++;
          break;
        } else {
          i++;
        }
      }
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    if (depth === 0) {
      return { start: openBrace + 1, end: i };
    }
    i++;
  }

  return { start: openBrace + 1, end: n };
}

export function parseGradleConfig(gradleText) {
  const masked = maskKotlinComments(gradleText);
  const scope = findDefaultConfigScope(masked);
  const target = masked.slice(scope.start, scope.end);

  const appIdMatch = target.match(/\bapplicationId\s*=\s*"([^"]+)"/);
  const codeMatch = target.match(/\bversionCode\s*=\s*(\d+)/);
  const nameMatch = target.match(/\bversionName\s*=\s*"([^"]+)"/);

  if (!codeMatch) {
    throw new Error("Could not parse versionCode from build.gradle.kts");
  }
  if (!nameMatch) {
    throw new Error("Could not parse versionName from build.gradle.kts");
  }

  const packageName = appIdMatch ? appIdMatch[1] : DEFAULT_PACKAGE_NAME;
  if (!PACKAGE_NAME_REGEX.test(packageName)) {
    throw new Error(
      `Invalid applicationId "${packageName}" in build.gradle.kts: expected dot-separated package name.`,
    );
  }

  return {
    packageName,
    versionCode: Number.parseInt(codeMatch[1], 10),
    versionName: nameMatch[1],
  };
}

export function updateGradleVersionText(gradleText, { versionCode, versionName }) {
  let updated = gradleText;

  if (versionCode !== undefined) {
    if (!Number.isInteger(versionCode) || versionCode < 1) {
      throw new Error(`Invalid versionCode "${versionCode}": must be a positive integer.`);
    }
    const masked = maskKotlinComments(updated);
    const scope = findDefaultConfigScope(masked);
    const target = masked.slice(scope.start, scope.end);
    const codeRegex = /(\bversionCode\s*=\s*)(\d+)/;
    const match = codeRegex.exec(target);
    if (!match) {
      throw new Error("Could not locate versionCode in build.gradle.kts to update.");
    }
    const start = scope.start + match.index;
    const end = start + match[0].length;
    const replaced = updated
      .slice(start, end)
      .replace(codeRegex, (_, pre) => `${pre}${versionCode}`);
    updated = updated.slice(0, start) + replaced + updated.slice(end);
  }

  if (versionName !== undefined) {
    if (typeof versionName !== "string" || !VERSION_NAME_REGEX.test(versionName)) {
      throw new Error(
        `Invalid versionName "${versionName}". Must match semantic version format (e.g. 1.2.3, 1.2.3-rc.1).`,
      );
    }
    const masked = maskKotlinComments(updated);
    const scope = findDefaultConfigScope(masked);
    const target = masked.slice(scope.start, scope.end);
    const nameRegex = /(\bversionName\s*=\s*")([^"]+)(")/;
    const match = nameRegex.exec(target);
    if (!match) {
      throw new Error("Could not locate versionName in build.gradle.kts to update.");
    }
    const start = scope.start + match.index;
    const end = start + match[0].length;
    const replaced = updated
      .slice(start, end)
      .replace(nameRegex, (_, pre, _old, post) => `${pre}${versionName}${post}`);
    updated = updated.slice(0, start) + replaced + updated.slice(end);
  }

  return updated;
}

export function validateKeystoreProperties(androidDir = ANDROID_DIR) {
  const keystorePropsPath = path.join(androidDir, "keystore.properties");
  if (!fs.existsSync(keystorePropsPath)) {
    throw new Error(
      `Release signing keystore properties not found at: ${keystorePropsPath}\n` +
        `Create apps/android/keystore.properties (gitignored) with storeFile, storePassword, keyAlias, and keyPassword, ` +
        `or pass --skip-build to upload an already-signed AAB.`,
    );
  }

  const rawText = fs.readFileSync(keystorePropsPath, "utf8");
  const props = new Map();
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;
    const sepMatch = line.match(/[=:]/);
    if (!sepMatch) continue;
    const idx = sepMatch.index;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) {
      props.set(key, val);
    }
  }

  const requiredKeys = ["storeFile", "storePassword", "keyAlias", "keyPassword"];
  const missing = requiredKeys.filter((k) => !props.get(k));
  if (missing.length > 0) {
    throw new Error(
      `Incomplete keystore.properties at ${keystorePropsPath}: missing or empty ${missing.join(", ")}.`,
    );
  }

  const rawStoreFile = props.get("storeFile");
  const storeFilePath = path.isAbsolute(rawStoreFile)
    ? rawStoreFile
    : path.resolve(androidDir, rawStoreFile);

  if (!fs.existsSync(storeFilePath) || !fs.statSync(storeFilePath).isFile()) {
    throw new Error(
      `Keystore file referenced by ${keystorePropsPath} does not exist: ${storeFilePath}`,
    );
  }
  if (fs.statSync(storeFilePath).size === 0) {
    throw new Error(`Keystore file is empty (0 bytes): ${storeFilePath}`);
  }

  return {
    keystorePropsPath,
    storeFilePath,
  };
}

export function resolveKeySpec(keyArg, env = process.env) {
  if (keyArg !== null && keyArg !== undefined) {
    const trimmed = keyArg.trim();
    if (!trimmed) {
      throw new Error("--key cannot be empty.");
    }
    if (trimmed.startsWith("{")) {
      throw new Error(
        "Inline JSON is not allowed with --key because CLI arguments are exposed in process lists (/proc) and shell history. " +
          "Pass a JSON file path via --key <path>, or use the PLAY_SERVICE_ACCOUNT_JSON environment variable.",
      );
    }
    return {
      source: "--key",
      inlineJson: null,
      filePath: path.resolve(process.cwd(), trimmed),
    };
  }

  const envRaw = env.PLAY_SERVICE_ACCOUNT_JSON ?? null;
  if (envRaw && envRaw.trim().startsWith("{")) {
    return {
      source: "PLAY_SERVICE_ACCOUNT_JSON (inline JSON)",
      inlineJson: envRaw,
      filePath: null,
    };
  }
  if (envRaw && envRaw.trim().length > 0) {
    return {
      source: "PLAY_SERVICE_ACCOUNT_JSON",
      inlineJson: null,
      filePath: path.resolve(process.cwd(), envRaw.trim()),
    };
  }
  return {
    source: "default",
    inlineJson: null,
    filePath: DEFAULT_KEY_PATH,
  };
}

export function validateServiceAccountKeyObject(obj, label = "service account key") {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error(`Invalid ${label}: expected a JSON object.`);
  }
  if (obj.type && obj.type !== "service_account") {
    throw new Error(
      `Invalid ${label}: expected "type": "service_account", got "${obj.type}".`,
    );
  }
  if (typeof obj.client_email !== "string" || !obj.client_email.includes("@")) {
    throw new Error(`Invalid ${label}: missing or malformed "client_email".`);
  }
  if (typeof obj.private_key !== "string" || !obj.private_key.includes("PRIVATE KEY")) {
    throw new Error(`Invalid ${label}: missing or malformed PEM "private_key".`);
  }

  // Validate PEM structure and enforce RSA key type for RS256 JWT signing without exposing key material.
  let keyObj;
  try {
    keyObj = crypto.createPrivateKey(obj.private_key);
  } catch {
    throw new Error(
      `Invalid ${label}: "private_key" could not be parsed as a valid private key.`,
    );
  }
  if (keyObj.asymmetricKeyType !== "rsa") {
    throw new Error(
      `Invalid ${label}: "private_key" must be an RSA key for RS256 signing (got "${keyObj.asymmetricKeyType || "unknown"}").`,
    );
  }

  const tokenUri =
    typeof obj.token_uri === "string" && obj.token_uri.trim().length > 0
      ? obj.token_uri.trim()
      : DEFAULT_TOKEN_URI;

  let parsedTokenUrl;
  try {
    parsedTokenUrl = new URL(tokenUri);
  } catch {
    throw new Error(`Invalid ${label}: malformed "token_uri" URL.`);
  }
  if (
    parsedTokenUrl.protocol !== "https:" ||
    !ALLOWED_TOKEN_HOSTS.has(parsedTokenUrl.hostname) ||
    parsedTokenUrl.username ||
    parsedTokenUrl.password
  ) {
    throw new Error(
      `Invalid ${label}: untrusted "token_uri" "${tokenUri}". Must use https:// on one of: ${[...ALLOWED_TOKEN_HOSTS].join(", ")}.`,
    );
  }

  return {
    client_email: obj.client_email.trim(),
    private_key: obj.private_key,
    token_uri: tokenUri,
    project_id: typeof obj.project_id === "string" ? obj.project_id : null,
  };
}

export function loadServiceAccountKey(keySpec, { allowMissing = false } = {}) {
  if (keySpec.inlineJson !== null) {
    let parsed;
    try {
      parsed = JSON.parse(keySpec.inlineJson);
    } catch {
      // Never echo raw JSON.parse error snippets for inline credentials.
      throw new Error(
        `Failed to parse ${keySpec.source} as valid JSON (error details redacted to avoid exposing secret material).`,
      );
    }
    return {
      present: true,
      location: keySpec.source,
      key: validateServiceAccountKeyObject(parsed, keySpec.source),
    };
  }

  if (!fs.existsSync(keySpec.filePath)) {
    if (allowMissing) {
      return { present: false, location: keySpec.filePath, key: null };
    }
    throw new Error(
      `Service account key not found at: ${keySpec.filePath}\n` +
        `Place your Google Play service account JSON key at apps/android/play-service-account.json ` +
        `(gitignored), pass --key <path>, or set PLAY_SERVICE_ACCOUNT_JSON.`,
    );
  }

  const rawText = fs.readFileSync(keySpec.filePath, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(`Failed to parse service account key at ${keySpec.filePath} as valid JSON.`);
  }

  return {
    present: true,
    location: keySpec.filePath,
    key: validateServiceAccountKeyObject(parsed, keySpec.filePath),
  };
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export function createServiceAccountJwt(
  serviceAccount,
  { scope = PLAY_SCOPE, nowSec = Math.floor(Date.now() / 1000), ttlSec = 3600 } = {},
) {
  const tokenUri = serviceAccount.token_uri || DEFAULT_TOKEN_URI;
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: serviceAccount.client_email,
    scope,
    aud: tokenUri,
    iat: nowSec,
    exp: nowSec + ttlSec,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(serviceAccount.private_key);

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

async function exchangeJwtForAccessToken(serviceAccount) {
  const tokenUri = serviceAccount.token_uri || DEFAULT_TOKEN_URI;
  const jwt = createServiceAccountJwt(serviceAccount);
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: jwt,
  });

  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS),
  });

  const rawText = await res.text();
  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = null;
  }

  if (!res.ok || !data?.access_token) {
    const detail = data?.error_description || data?.error || rawText || `HTTP ${res.status}`;
    const err = new Error(`OAuth2 token exchange failed (${res.status}): ${detail}`);
    err.httpStatus = res.status;
    err.apiMessage = detail;
    err.stage = "oauth";
    throw err;
  }

  return data.access_token;
}

async function playApiRequest(
  url,
  { method = "GET", accessToken, headers = {}, body, timeoutMs = API_TIMEOUT_MS } = {},
) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...headers,
    },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });

  const rawText = await res.text();
  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const apiMessage =
      data?.error?.message ||
      (Array.isArray(data?.error?.errors) && data.error.errors[0]?.message) ||
      rawText ||
      `HTTP ${res.status}`;
    const err = new Error(`Google Play API error (${res.status}): ${apiMessage}`);
    err.httpStatus = res.status;
    err.apiMessage = apiMessage;
    err.apiBody = data;
    throw err;
  }

  return data;
}

export function buildActionableErrorHint(err, context = {}) {
  const status = err?.httpStatus;
  const msg = String(err?.apiMessage || err?.message || "");
  const lower = msg.toLowerCase();
  const hints = [];

  if (lower.includes("draft") && (lower.includes("only releases") || lower.includes("draft app"))) {
    hints.push(
      `This app is still in "draft" state on Google Play. Re-run with --status draft:\n` +
        `  ./publish-internal.sh --skip-build --status draft --notes ${escapePosixShellArg(context.notes || "Internal test release")}`,
    );
  }

  if (
    status === 403 ||
    lower.includes("permission") ||
    lower.includes("not have sufficient permissions") ||
    lower.includes("forbidden")
  ) {
    const email = context.clientEmail || "<service-account-email>";
    hints.push(
      `403 Permission Denied troubleshooting:\n` +
        `  1. In Google Play Console -> Users and permissions, invite ${email} and grant\n` +
        `     "View app information" + "Release to testing tracks" (or Release manager) on ${context.packageName || DEFAULT_PACKAGE_NAME}.\n` +
        `  2. Ensure "Google Play Android Developer API" (androidpublisher.googleapis.com) is enabled in the GCP project.\n` +
        `  3. Known Google Play quirk: newly granted service account permissions can take up to 24-48h to propagate.\n` +
        `     Tip: making a tiny edit (e.g. re-saving the app description) in Play Console often forces immediate sync.`,
    );
  }

  if (
    status === 404 ||
    lower.includes("package not found") ||
    lower.includes("application not found")
  ) {
    hints.push(
      `Package "${context.packageName || DEFAULT_PACKAGE_NAME}" was not found in Google Play Console.\n` +
        `Google Play requires creating the app and uploading the VERY FIRST .aab manually in Play Console\n` +
        `once before the Play Developer API can upload subsequent releases.`,
    );
  }

  if (
    lower.includes("version code") &&
    (lower.includes("already been used") ||
      lower.includes("already exists") ||
      lower.includes("must be greater"))
  ) {
    hints.push(
      `This versionCode has already been uploaded to Google Play.\n` +
        `Re-run with --bump (without --skip-build) to increment versionCode and rebuild:\n` +
        `  ./publish-internal.sh --bump --notes '...'`,
    );
  }

  if (lower.includes("signed") || lower.includes("certificate") || lower.includes("fingerprint")) {
    hints.push(
      `Signing key mismatch: verify apps/android/keystore.properties and apps/android/marain-upload.jks\n` +
        `match the upload key certificate registered in Play Console -> Setup -> App integrity.`,
    );
  }

  if (err?.stage === "oauth" || lower.includes("invalid_grant") || lower.includes("invalid_jwt")) {
    hints.push(
      `OAuth2 JWT error: check system clock sync (date -u) and confirm the service account key\n` +
        `has not been disabled or deleted in Google Cloud IAM.`,
    );
  }

  return hints;
}

function runStep(cmd, args, cwd, label) {
  console.log(`\n==> ${label}`);
  console.log(`    $ ${cmd} ${args.join(" ")}  (cwd: ${cwd})`);
  const childEnv = { ...process.env };
  delete childEnv.PLAY_SERVICE_ACCOUNT_JSON;
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit", env: childEnv });
  if (res.error) {
    throw new Error(`Failed to start ${cmd}: ${res.error.message}`);
  }
  if (res.status !== 0) {
    throw new Error(`Command failed with exit code ${res.status}: ${cmd} ${args.join(" ")}`);
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB (${bytes.toLocaleString("en-US")} bytes)`;
}

export async function runCli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }

  if (typeof fetch !== "function") {
    throw new Error(
      `Node.js 18+ with global fetch is required (current version: ${process.version}).`,
    );
  }

  if (!fs.existsSync(GRADLE_PATH)) {
    throw new Error(`Android Gradle file not found at: ${GRADLE_PATH}`);
  }

  const gradleText = fs.readFileSync(GRADLE_PATH, "utf8");
  const current = parseGradleConfig(gradleText);

  if (opts.skipBuild && (opts.bump || opts.versionName !== null)) {
    throw new Error(
      "Cannot combine --skip-build with --bump or --version-name: the existing AAB would still " +
        "contain the old versionCode/versionName. Omit --skip-build to rebuild with the new version.",
    );
  }

  const targetVersionCode = opts.bump ? current.versionCode + 1 : current.versionCode;
  const targetVersionName = opts.versionName ?? current.versionName;
  const defaultNotes = `Marain v${targetVersionName} (${targetVersionCode}) — ${opts.track} track release.`;
  const releaseNotes = validateReleaseNotes(opts.notes ?? defaultNotes);

  const keySpec = resolveKeySpec(opts.key);
  const keyResult = loadServiceAccountKey(keySpec, { allowMissing: opts.dryRun });

  const aabExists = fs.existsSync(AAB_PATH);
  const aabSize = aabExists ? fs.statSync(AAB_PATH).size : 0;

  let keystoreValidation = null;
  if (opts.skipBuild) {
    if (!aabExists || aabSize === 0) {
      throw new Error(
        `Signed bundle not found or empty at: ${AAB_PATH}\n` +
          `Omit --skip-build to build it first, or run ./gradlew bundleRelease in apps/android.`,
      );
    }
  } else {
    keystoreValidation = validateKeystoreProperties(ANDROID_DIR);
  }

  const encodedPkg = encodeURIComponent(current.packageName);
  const encodedTrack = encodeURIComponent(opts.track);
  const releaseName = `${targetVersionName} (${targetVersionCode})`;
  const editUrl = `${PLAY_API_BASE}/applications/${encodedPkg}/edits`;
  const uploadUrl = `${PLAY_UPLOAD_BASE}/applications/${encodedPkg}/edits/{editId}/bundles?uploadType=media`;
  const trackUrl = `${PLAY_API_BASE}/applications/${encodedPkg}/edits/{editId}/tracks/${encodedTrack}`;
  const commitUrl = `${PLAY_API_BASE}/applications/${encodedPkg}/edits/{editId}:commit`;

  if (opts.dryRun) {
    console.log("Marain Play Uploader — DRY RUN (no files modified, no network calls)");
    console.log("--------------------------------------------------------------------");
    console.log(`Package ID    : ${current.packageName}`);
    console.log(
      `Version       : ${current.versionName} (${current.versionCode})` +
        (opts.bump || opts.versionName
          ? ` -> would update to ${targetVersionName} (${targetVersionCode})`
          : ""),
    );
    console.log(`Track / Status: ${opts.track} / ${opts.status}`);
    console.log(`Release Name  : ${releaseName}`);
    console.log(
      `Release Notes : (${releaseNotes.length}/${MAX_RELEASE_NOTES_LENGTH} chars) ${releaseNotes}`,
    );
    if (keyResult.present) {
      console.log(
        `Service Key   : OK (${keyResult.location}; client_email=${keyResult.key.client_email})`,
      );
    } else {
      console.log(
        `Service Key   : [MISSING] ${keyResult.location} (place gitignored JSON key here or pass --key / PLAY_SERVICE_ACCOUNT_JSON)`,
      );
    }
    if (aabExists) {
      console.log(`AAB Bundle    : FOUND (${formatBytes(aabSize)}) -> ${AAB_PATH}`);
    } else {
      console.log(`AAB Bundle    : NOT BUILT YET (will be created during build step) -> ${AAB_PATH}`);
    }
    if (!opts.skipBuild && keystoreValidation) {
      console.log(
        `Keystore Props: OK -> ${keystoreValidation.keystorePropsPath} (keystore: ${keystoreValidation.storeFilePath})`,
      );
    }

    console.log("\nPlanned Execution Steps:");
    let step = 1;
    if (opts.bump || opts.versionName) {
      console.log(
        `  ${step++}. Update ${path.relative(REPO_ROOT, GRADLE_PATH)} -> versionName="${targetVersionName}", versionCode=${targetVersionCode}`,
      );
    }
    if (opts.skipBuild) {
      console.log(`  ${step++}. Skip build (--skip-build); reuse ${path.relative(REPO_ROOT, AAB_PATH)}`);
    } else {
      console.log(
        `  ${step++}. Build & verify: npm --prefix packages/curriculum run build && ./sync-curriculum.sh && ./gradlew testDebugUnitTest testReleaseUnitTest bundleRelease --no-daemon`,
      );
    }
    console.log(
      `  ${step++}. Sign RS256 JWT (scope: ${PLAY_SCOPE}) and POST ${keyResult.key?.token_uri || DEFAULT_TOKEN_URI}`,
    );
    console.log(`  ${step++}. POST ${editUrl}  -> editId`);
    console.log(`  ${step++}. POST ${uploadUrl}  (Content-Type: application/octet-stream)`);
    console.log(
      `  ${step++}. PUT  ${trackUrl}  (release="${releaseName}", status="${opts.status}", lang="en-US")`,
    );
    console.log(`  ${step++}. POST ${commitUrl}`);
    console.log("\nDry run validation passed.");
    return 0;
  }

  // Live run
  let gradleModified = false;
  let editId = null;
  let accessToken = null;
  let committed = false;

  try {
    if (opts.bump || opts.versionName !== null) {
      const updatedGradle = updateGradleVersionText(gradleText, {
        versionCode: opts.bump ? targetVersionCode : undefined,
        versionName: opts.versionName !== null ? targetVersionName : undefined,
      });
      fs.writeFileSync(GRADLE_PATH, updatedGradle, "utf8");
      gradleModified = true;
      console.log(
        `Updated ${path.relative(REPO_ROOT, GRADLE_PATH)}: ${current.versionName} (${current.versionCode}) -> ${targetVersionName} (${targetVersionCode})`,
      );
    }

    if (!opts.skipBuild) {
      runStep(
        "npm",
        ["--prefix", path.join(REPO_ROOT, "packages", "curriculum"), "run", "build"],
        REPO_ROOT,
        "Building curriculum bundle",
      );
      runStep("./sync-curriculum.sh", [], ANDROID_DIR, "Syncing curriculum.json into Android assets");
      runStep(
        "./gradlew",
        ["testDebugUnitTest", "testReleaseUnitTest", "bundleRelease", "--no-daemon"],
        ANDROID_DIR,
        "Running unit tests & building signed release AAB",
      );
    }

    if (!fs.existsSync(AAB_PATH)) {
      throw new Error(`Expected signed AAB was not produced at: ${AAB_PATH}`);
    }
    const aabBuffer = fs.readFileSync(AAB_PATH);
    if (aabBuffer.length === 0) {
      throw new Error(`Signed AAB at ${AAB_PATH} is empty (0 bytes).`);
    }

    console.log(`\n==> Publishing ${current.packageName} to Google Play (${opts.track} / ${opts.status})`);
    console.log(`    Bundle        : ${AAB_PATH} (${formatBytes(aabBuffer.length)})`);
    console.log(`    Service Acct  : ${keyResult.key.client_email}`);

    console.log("  [1/5] Exchanging RS256 service account JWT for OAuth2 access token...");
    accessToken = await exchangeJwtForAccessToken(keyResult.key);

    console.log("  [2/5] Creating Play Developer API edit...");
    const edit = await playApiRequest(editUrl, {
      method: "POST",
      accessToken,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    editId = edit?.id;
    if (!editId) {
      throw new Error("Play API did not return an edit id.");
    }
    console.log(`        editId = ${editId}`);

    console.log(`  [3/5] Uploading AAB (${formatBytes(aabBuffer.length)})...`);
    const uploaded = await playApiRequest(
      `${PLAY_UPLOAD_BASE}/applications/${encodedPkg}/edits/${encodeURIComponent(editId)}/bundles?uploadType=media`,
      {
        method: "POST",
        accessToken,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(aabBuffer.length),
        },
        body: aabBuffer,
        timeoutMs: UPLOAD_TIMEOUT_MS,
      },
    );

    const uploadedVersionCode = uploaded?.versionCode;
    if (uploadedVersionCode === undefined || uploadedVersionCode === null) {
      throw new Error("Play API bundle upload response did not include versionCode.");
    }
    if (String(uploadedVersionCode) !== String(targetVersionCode)) {
      if (!opts.allowVersionMismatch) {
        throw new Error(
          `Uploaded AAB versionCode (${uploadedVersionCode}) does not match build.gradle.kts (${targetVersionCode}). ` +
            `Rebuild without --skip-build, or pass --allow-version-mismatch to override.`,
        );
      }
      console.warn(
        `        [WARN] Uploaded AAB versionCode (${uploadedVersionCode}) differs from build.gradle.kts (${targetVersionCode}); proceeding due to --allow-version-mismatch.`,
      );
    }
    const finalReleaseName = `${targetVersionName} (${uploadedVersionCode})`;
    console.log(`        Uploaded bundle versionCode = ${uploadedVersionCode}`);

    console.log(`  [4/5] Assigning release "${finalReleaseName}" to track "${opts.track}" (${opts.status})...`);
    await playApiRequest(
      `${PLAY_API_BASE}/applications/${encodedPkg}/edits/${encodeURIComponent(editId)}/tracks/${encodedTrack}`,
      {
        method: "PUT",
        accessToken,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: opts.track,
          releases: [
            {
              name: finalReleaseName,
              versionCodes: [String(uploadedVersionCode)],
              status: opts.status,
              releaseNotes: [
                {
                  language: "en-US",
                  text: releaseNotes,
                },
              ],
            },
          ],
        }),
      },
    );

    console.log("  [5/5] Committing edit...");
    await playApiRequest(
      `${PLAY_API_BASE}/applications/${encodedPkg}/edits/${encodeURIComponent(editId)}:commit`,
      {
        method: "POST",
        accessToken,
      },
    );
    committed = true;

    console.log("\nSUCCESS: Uploaded and committed to Google Play!");
    console.log(`  Package      : ${current.packageName}`);
    console.log(`  Track        : ${opts.track}`);
    console.log(`  Status       : ${opts.status}`);
    console.log(`  Release Name : ${finalReleaseName}`);
    console.log(`  Version Code : ${uploadedVersionCode}`);
    console.log(`  Edit ID      : ${editId}`);
    return 0;
  } catch (err) {
    if (editId && accessToken) {
      try {
        await playApiRequest(
          `${PLAY_API_BASE}/applications/${encodedPkg}/edits/${encodeURIComponent(editId)}`,
          { method: "DELETE", accessToken },
        );
      } catch {
        // Best-effort cleanup of uncommitted edit
      }
    }
    if (gradleModified && !committed) {
      try {
        fs.writeFileSync(GRADLE_PATH, gradleText, "utf8");
        console.error(
          `Rolled back ${path.relative(REPO_ROOT, GRADLE_PATH)} to original version (${current.versionName} / ${current.versionCode}).`,
        );
      } catch (rollbackErr) {
        console.error(
          `WARNING: Failed to roll back ${path.relative(REPO_ROOT, GRADLE_PATH)}: ${rollbackErr.message}`,
        );
      }
    }
    const hints = buildActionableErrorHint(err, {
      packageName: current.packageName,
      clientEmail: keyResult.key?.client_email,
      notes: releaseNotes,
    });
    console.error(`\nERROR: ${err.message}`);
    for (const hint of hints) {
      console.error(`\nHint:\n${hint}`);
    }
    return 1;
  }
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === __filename;
  }
}

if (isDirectRun()) {
  runCli().then(
    (code) => process.exit(code),
    (err) => {
      console.error(`ERROR: ${err.message}`);
      process.exit(1);
    },
  );
}
