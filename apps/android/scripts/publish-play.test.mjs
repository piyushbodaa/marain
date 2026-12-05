import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  ALLOWED_TOKEN_HOSTS,
  DEFAULT_TOKEN_URI,
  PLAY_SCOPE,
  buildActionableErrorHint,
  createServiceAccountJwt,
  escapePosixShellArg,
  loadServiceAccountKey,
  maskKotlinComments,
  parseArgs,
  parseGradleConfig,
  resolveKeySpec,
  updateGradleVersionText,
  validateKeystoreProperties,
  validateReleaseNotes,
  validateServiceAccountKeyObject,
} from "./publish-play.mjs";

const { privateKey: TEST_RSA_PRIVATE_PEM, publicKey: TEST_RSA_PUBLIC_PEM } =
  crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

const { privateKey: TEST_EC_PRIVATE_PEM } = crypto.generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

// ---------------------------------------------------------------------------
// HIGH-12: Flag-swallowing prevention & CLI argument parsing
// ---------------------------------------------------------------------------
test("parseArgs rejects flag swallowing such as --notes --dry-run", () => {
  assert.throws(
    () => parseArgs(["--notes", "--dry-run"]),
    /Missing value for --notes \(got flag "--dry-run"; use --notes=\.\.\./,
  );
  assert.throws(
    () => parseArgs(["--track", "--bump"]),
    /Missing value for --track \(got flag "--bump"/,
  );
  assert.throws(
    () => parseArgs(["--version-name", "-h"]),
    /Missing value for --version-name \(got flag "-h"/,
  );
  assert.throws(
    () => parseArgs(["--key", "--skip-build"]),
    /Missing value for --key \(got flag "--skip-build"/,
  );
});

test("parseArgs allows values starting with '-' only via --flag=value syntax", () => {
  const opts = parseArgs(["--notes=-hotfix release", "--dry-run", "--allow-version-mismatch"]);
  assert.equal(opts.notes, "-hotfix release");
  assert.equal(opts.dryRun, true);
  assert.equal(opts.allowVersionMismatch, true);
});

test("parseArgs rejects inline values on boolean flags including --allow-version-mismatch", () => {
  assert.throws(() => parseArgs(["--bump=true"]), /--bump does not accept a value/);
  assert.throws(() => parseArgs(["--dry-run=1"]), /--dry-run does not accept a value/);
  assert.throws(() => parseArgs(["--skip-build=yes"]), /--skip-build does not accept a value/);
  assert.throws(
    () => parseArgs(["--allow-version-mismatch=true"]),
    /--allow-version-mismatch does not accept a value/,
  );
});

// ---------------------------------------------------------------------------
// HIGH-11: Kotlin template injection & JS $' replacer safety
// ---------------------------------------------------------------------------
test("parseArgs rejects Kotlin template injection and malformed --version-name values", () => {
  const badVersions = [
    '1.2.3${System.exit(1)}',
    "1.2.3$foo",
    "1.2.3$'",
    "1.2.3$&",
    '1.2.3"; println("pwn")',
    "1",
    "1.2.3.4.5",
    "v1.2.3",
    "1.2.3\n4",
    "   ",
  ];
  for (const bad of badVersions) {
    assert.throws(
      () => parseArgs(["--version-name", bad]),
      /Invalid --version-name|--version-name cannot be empty/,
      `Expected --version-name "${bad}" to be rejected`,
    );
  }
});

test("parseArgs accepts valid semantic version names", () => {
  const goodVersions = ["1.2", "1.2.3", "1.2.3.4", "2.0.0-beta.1", "1.4.0+build.42", "1.2.3-rc.1+sha.abc"];
  for (const good of goodVersions) {
    const opts = parseArgs(["--version-name", good]);
    assert.equal(opts.versionName, good);
  }
});

test("updateGradleVersionText rejects invalid/injectable versionName and preserves surrounding text safely", () => {
  const gradle = `
android {
  defaultConfig {
    applicationId = "app.marain.learn"
    versionCode = 5
    versionName = "1.2.1"
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
  }
}
`;

  assert.throws(() => updateGradleVersionText(gradle, { versionName: "1.2.3$'" }), /Invalid versionName/);
  assert.throws(() => updateGradleVersionText(gradle, { versionName: "1.2.3${x}" }), /Invalid versionName/);
  assert.throws(() => updateGradleVersionText(gradle, { versionCode: 0 }), /Invalid versionCode/);
  assert.throws(() => updateGradleVersionText(gradle, { versionCode: 1.5 }), /Invalid versionCode/);

  const updated = updateGradleVersionText(gradle, {
    versionCode: 6,
    versionName: "1.3.0-rc.1+42",
  });
  assert.match(updated, /versionCode = 6/);
  assert.match(updated, /versionName = "1\.3\.0-rc\.1\+42"/);
  assert.match(updated, /testInstrumentationRunner = "androidx\.test\.runner\.AndroidJUnitRunner"/);
});

// ---------------------------------------------------------------------------
// LOW-12: Comment-safe Gradle parsing & updating + packageName validation
// ---------------------------------------------------------------------------
test("maskKotlinComments strips // and nested /* */ comments while preserving strings and length", () => {
  const src = [
    '// versionCode = 999',
    'val url = "https://marain.fun/privacy"',
    '/* outer /* nested */ versionName = "0.0.0" */',
    'versionCode = 5',
  ].join("\n");
  const masked = maskKotlinComments(src);
  assert.equal(masked.length, src.length);
  assert.ok(!masked.includes("999"));
  assert.ok(!masked.includes("0.0.0"));
  assert.ok(masked.includes('"https://marain.fun/privacy"'));
  assert.ok(masked.includes("versionCode = 5"));
});

test("parseGradleConfig and updateGradleVersionText ignore commented version lines and stay inside defaultConfig", () => {
  const gradle = `
// defaultConfig {
//   versionCode = 1
//   versionName = "0.1.0"
// }
android {
  /*
   * versionCode = 2
   * versionName = "0.2.0"
   */
  defaultConfig {
    applicationId = "app.marain.learn"
    // versionCode = 4
    /* versionName = "1.0.0" */
    versionCode = 5
    versionName = "1.2.1"
  }
}
`;

  const parsed = parseGradleConfig(gradle);
  assert.deepEqual(parsed, {
    packageName: "app.marain.learn",
    versionCode: 5,
    versionName: "1.2.1",
  });

  const updated = updateGradleVersionText(gradle, { versionCode: 6, versionName: "1.2.2" });
  // Commented lines remain intact!
  assert.ok(updated.includes("// versionCode = 4"));
  assert.ok(updated.includes('/* versionName = "1.0.0" */'));
  // Real lines updated!
  assert.deepEqual(parseGradleConfig(updated), {
    packageName: "app.marain.learn",
    versionCode: 6,
    versionName: "1.2.2",
  });
});

test("parseGradleConfig rejects invalid packageName format", () => {
  const badGradle = `
defaultConfig {
  applicationId = "app.marain/../evil"
  versionCode = 5
  versionName = "1.2.1"
}
`;
  assert.throws(() => parseGradleConfig(badGradle), /Invalid applicationId/);
});

// ---------------------------------------------------------------------------
// HIGH-13 & LOW-12: --key inline JSON rejection & secret redaction
// ---------------------------------------------------------------------------
test("resolveKeySpec rejects inline JSON passed via --key CLI argument", () => {
  assert.throws(
    () => resolveKeySpec('{"type":"service_account","private_key":"secret"}', {}),
    /Inline JSON is not allowed with --key/,
  );
  assert.throws(() => resolveKeySpec("   ", {}), /--key cannot be empty/);
});

test("resolveKeySpec accepts file path via --key and inline JSON via PLAY_SERVICE_ACCOUNT_JSON env var", () => {
  const fileSpec = resolveKeySpec("./my-key.json", {});
  assert.equal(fileSpec.source, "--key");
  assert.equal(fileSpec.inlineJson, null);
  assert.ok(fileSpec.filePath.endsWith("my-key.json"));

  const envInline = resolveKeySpec(null, {
    PLAY_SERVICE_ACCOUNT_JSON: '{"type":"service_account"}',
  });
  assert.equal(envInline.source, "PLAY_SERVICE_ACCOUNT_JSON (inline JSON)");
  assert.equal(envInline.inlineJson, '{"type":"service_account"}');
  assert.equal(envInline.filePath, null);
});

test("loadServiceAccountKey redacts raw JSON.parse error snippets for inline credentials", () => {
  const secretToken = "SUPER_SECRET_PRIVATE_KEY_MATERIAL_987654321";
  const keySpec = resolveKeySpec(null, {
    PLAY_SERVICE_ACCOUNT_JSON: `{${secretToken}`,
  });
  assert.throws(
    () => loadServiceAccountKey(keySpec),
    (err) => {
      assert.match(err.message, /redacted/i);
      assert.ok(!err.message.includes(secretToken), "Error message must never echo secret JSON");
      return true;
    },
  );
});

// ---------------------------------------------------------------------------
// MED-22 & LOW-12: token_uri allowlist + RSA-only private_key enforcement
// ---------------------------------------------------------------------------
test("validateServiceAccountKeyObject enforces https and allowlisted Google OAuth token_uri hosts", () => {
  const baseKey = {
    type: "service_account",
    client_email: "play-uploader@marain-project.iam.gserviceaccount.com",
    private_key: TEST_RSA_PRIVATE_PEM,
  };

  // Default token_uri works
  const validatedDefault = validateServiceAccountKeyObject(baseKey);
  assert.equal(validatedDefault.token_uri, DEFAULT_TOKEN_URI);

  // Explicit allowlisted hosts work
  for (const host of ALLOWED_TOKEN_HOSTS) {
    const ok = validateServiceAccountKeyObject({
      ...baseKey,
      token_uri: `https://${host}/token`,
    });
    assert.equal(ok.token_uri, `https://${host}/token`);
  }

  // Untrusted schemes/hosts rejected
  const badUris = [
    "http://oauth2.googleapis.com/token",
    "https://evil.example.com/token",
    "https://oauth2.googleapis.com.evil.com/token",
    "https://user:pass@oauth2.googleapis.com/token",
    "file:///etc/passwd",
    "not a url",
  ];
  for (const badUri of badUris) {
    assert.throws(
      () => validateServiceAccountKeyObject({ ...baseKey, token_uri: badUri }),
      /untrusted "token_uri"|malformed "token_uri"/,
      `Expected token_uri "${badUri}" to be rejected`,
    );
  }
});

test("validateServiceAccountKeyObject rejects non-RSA private keys (e.g., EC PEM)", () => {
  assert.throws(
    () =>
      validateServiceAccountKeyObject({
        type: "service_account",
        client_email: "play-uploader@marain-project.iam.gserviceaccount.com",
        private_key: TEST_EC_PRIVATE_PEM,
      }),
    /must be an RSA key for RS256 signing/,
  );
});

// ---------------------------------------------------------------------------
// JWT structure & cryptographic RS256 signature verification
// ---------------------------------------------------------------------------
test("createServiceAccountJwt builds valid 3-part RS256 JWT verified by RSA public key", () => {
  const sa = validateServiceAccountKeyObject({
    type: "service_account",
    client_email: "marain-play@marain.iam.gserviceaccount.com",
    private_key: TEST_RSA_PRIVATE_PEM,
    token_uri: DEFAULT_TOKEN_URI,
  });

  const nowSec = 1_760_000_000;
  const jwt = createServiceAccountJwt(sa, { nowSec, ttlSec: 3600 });
  const parts = jwt.split(".");
  assert.equal(parts.length, 3);

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));

  assert.deepEqual(header, { alg: "RS256", typ: "JWT" });
  assert.deepEqual(payload, {
    iss: sa.client_email,
    scope: PLAY_SCOPE,
    aud: DEFAULT_TOKEN_URI,
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isValid = verifier.verify(TEST_RSA_PUBLIC_PEM, Buffer.from(sigB64, "base64url"));
  assert.equal(isValid, true);
});

// ---------------------------------------------------------------------------
// HIGH-14: Keystore preflight validation
// ---------------------------------------------------------------------------
test("validateKeystoreProperties validates presence, all 4 keys, and existing non-empty keystore file", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "marain-keystore-test-"));
  try {
    // Missing keystore.properties
    assert.throws(() => validateKeystoreProperties(tmpDir), /keystore properties not found/i);

    // Incomplete keystore.properties
    const propsPath = path.join(tmpDir, "keystore.properties");
    fs.writeFileSync(propsPath, "storeFile=upload.jks\nstorePassword=secret\n", "utf8");
    assert.throws(() => validateKeystoreProperties(tmpDir), /missing or empty keyAlias, keyPassword/);

    // Complete properties, missing .jks file
    fs.writeFileSync(
      propsPath,
      [
        "# comment line",
        "storeFile=upload.jks",
        "storePassword=secret",
        "keyAlias=marain-upload",
        "keyPassword=secret",
      ].join("\n"),
      "utf8",
    );
    assert.throws(() => validateKeystoreProperties(tmpDir), /does not exist/);

    // Empty .jks file
    const jksPath = path.join(tmpDir, "upload.jks");
    fs.writeFileSync(jksPath, Buffer.alloc(0));
    assert.throws(() => validateKeystoreProperties(tmpDir), /empty \(0 bytes\)/);

    // Non-empty .jks file passes
    fs.writeFileSync(jksPath, Buffer.from("dummy-keystore-bytes"));
    const res = validateKeystoreProperties(tmpDir);
    assert.equal(res.keystorePropsPath, propsPath);
    assert.equal(res.storeFilePath, jksPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Release notes & actionable error hints with POSIX single-quote escaping
// ---------------------------------------------------------------------------
test("validateReleaseNotes enforces non-empty and 500-char Google Play limit", () => {
  assert.throws(() => validateReleaseNotes(""), /cannot be empty/);
  assert.throws(() => validateReleaseNotes("   "), /cannot be empty/);
  assert.throws(() => validateReleaseNotes("x".repeat(501)), /500-character limit/);
  assert.equal(validateReleaseNotes("v1.2.2 polish"), "v1.2.2 polish");
});

test("escapePosixShellArg and buildActionableErrorHint safely single-quote untrusted notes", () => {
  const dangerousNotes = `v1.2.2 $(whoami) "quoted" 'single' \`id\``;
  const escaped = escapePosixShellArg(dangerousNotes);
  assert.equal(escaped, `'v1.2.2 $(whoami) "quoted" '\\''single'\\'' \`id\`'`);

  const draftHints = buildActionableErrorHint(
    { apiMessage: "Only releases with status draft may be created on draft app." },
    { notes: dangerousNotes },
  );
  assert.equal(draftHints.length, 1);
  assert.ok(draftHints[0].includes(`--notes ${escaped}`));

  const permHints = buildActionableErrorHint(
    { httpStatus: 403, apiMessage: "The caller does not have permission" },
    { packageName: "app.marain.learn", clientEmail: "bot@marain.iam.gserviceaccount.com" },
  );
  assert.ok(permHints.some((h) => h.includes("403 Permission Denied") && h.includes("bot@marain.iam.gserviceaccount.com")));

  const notFoundHints = buildActionableErrorHint(
    { httpStatus: 404, apiMessage: "Package not found" },
    { packageName: "app.marain.learn" },
  );
  assert.ok(notFoundHints.some((h) => h.includes("VERY FIRST .aab manually")));

  const versionHints = buildActionableErrorHint({
    apiMessage: "APK specifies a version code that has already been used.",
  });
  assert.ok(versionHints.some((h) => h.includes("--bump")));

  const oauthHints = buildActionableErrorHint({
    stage: "oauth",
    apiMessage: "invalid_grant",
  });
  assert.ok(oauthHints.some((h) => h.includes("OAuth2 JWT error")));
});
