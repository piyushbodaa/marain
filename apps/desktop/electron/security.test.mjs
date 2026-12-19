import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  buildSafeEnv,
  getDefaultWorkspaceDir,
  getValidatedDevServerUrl,
  isPathInside,
  MAX_EXPORT_FILES,
  parseCommandArgs,
  resolveSafeWorkingDir,
  sanitizeFolderName,
  scrubSecretsFromText,
  truncateOutput,
  validateExportProjectPlan,
  validateModelName,
  validateOllamaUrl,
  validateOpenPathTarget,
  validateSafeCommandPlan,
} from './security.ts';

describe('Electron security helpers', () => {
  let tmpRoot;
  let fakeHome;
  let workspace;
  let subdir;
  let outsideDir;
  let outsideFile;
  let escapeDirLink;
  let escapeFileLink;

  before(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'marain-sec-test-'));
    fakeHome = path.join(tmpRoot, 'home');
    workspace = path.join(fakeHome, 'Marain-Projects');
    subdir = path.join(workspace, 'subdir');
    outsideDir = path.join(tmpRoot, 'outside');
    outsideFile = path.join(outsideDir, 'secret.txt');

    fs.mkdirSync(subdir, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });
    fs.writeFileSync(path.join(workspace, 'notes.txt'), 'hello marain\nline two\n', 'utf8');
    fs.writeFileSync(path.join(subdir, 'index.html'), '<h1>Hello</h1>\n', 'utf8');
    fs.writeFileSync(outsideFile, 'TOP_SECRET', 'utf8');

    escapeDirLink = path.join(workspace, 'evil-dir-link');
    escapeFileLink = path.join(workspace, 'evil-file-link');
    fs.symlinkSync(outsideDir, escapeDirLink, 'dir');
    fs.symlinkSync(outsideFile, escapeFileLink, 'file');
  });

  after(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  describe('parseCommandArgs & validateSafeCommandPlan — blocked attacks', () => {
    const blockedCommands = [
      'pwd & id',
      'echo \\"; id',
      'echo "; id"',
      'node -e "console.log(1)"',
      'node -p "process.env"',
      'node index.js',
      'npm run build',
      'npm install evil',
      'python3 -c "import os; os.system(\'id\')"',
      'python -c "print(1)"',
      'npx cowsay hi',
      'find . -exec id {} +',
      'find . -exec id \\;',
      'find . -execdir id {} +',
      'find . -ok id {} +',
      'find . -delete',
      'find . -fprint /tmp/out',
      'cat </etc/passwd',
      'echo hi > /tmp/pwn',
      'ls | cat',
      'echo `id`',
      'echo $(id)',
      'cd subdir && ls',
      'cd subdir || ls',
      'ls ../..',
      'cat ../../etc/passwd',
      'cat /etc/passwd',
      'cd ~/.ssh',
      'cat ~/.aws/credentials',
      'git -c core.sshCommand=id status',
      'git --upload-pack=id status',
      'git push origin main',
      'git reset --hard',
      'git clean -fdx',
      'git config user.name evil',
      'git clone https://example.com/repo.git',
      'git submodule update',
      'git checkout main',
      'ls *',
      'cat ?',
      '/bin/ls',
      './run.sh',
      'echo "unclosed quote',
      'pwd\nid',
      'pwd\0id',
      'rm -rf .',
      'sudo ls',
      'curl https://example.com',
      'cat evil-file-link',
      'cd evil-dir-link',
      'ls evil-dir-link',
      'cp notes.txt .git/config',
      'mv notes.txt .git/config',
      'cat .git/config',
      'touch .git/hooks/pre-commit',
      'cp notes.txt evil-dir-link',
      'cp notes.txt evil-file-link',
      'mv notes.txt evil-dir-link',
      'cd ..',
    ];

    for (const cmd of blockedCommands) {
      it(`blocks dangerous command: ${JSON.stringify(cmd)}`, () => {
        const res = validateSafeCommandPlan(cmd, workspace, workspace, fakeHome);
        assert.equal(res.ok, false, `Expected "${cmd}" to be blocked`);
      });
    }
  });

  describe('validateSafeCommandPlan — allowed safe commands', () => {
    it('allows pwd, ls, ls -la, echo, cat, head, tail, wc, stat, mkdir, touch, cp, mv, find', () => {
      for (const cmd of [
        'pwd',
        'ls',
        'ls -la',
        'ls subdir',
        'echo "Hello Marain"',
        'cat notes.txt',
        'head -n 5 notes.txt',
        'tail -n 5 notes.txt',
        'wc -l notes.txt',
        'stat notes.txt',
        'mkdir -p new-site/assets',
        'touch new-file.txt',
        'cp notes.txt notes-copy.txt',
        'mv notes.txt notes-moved.txt',
        'find . -maxdepth 2 -type f',
      ]) {
        const res = validateSafeCommandPlan(cmd, workspace, workspace, fakeHome);
        assert.equal(res.ok, true, `Expected "${cmd}" to succeed, got: ${res.ok ? '' : res.error}`);
        assert.equal(res.plan.kind, 'builtin');
      }
    });

    it('allows safe read-only & version developer tool commands via execFile', () => {
      for (const cmd of [
        'node --version',
        'node -v',
        'npm --version',
        'npm -v',
        'claude --version',
        'claude -v',
        'ollama --version',
        'ollama -v',
        'ollama list',
        'python3 --version',
        'git --version',
        'git status',
        'git status -s',
        'git log --oneline -n 5',
        'git diff',
        'git diff --stat',
        'git branch',
        'git show HEAD',
        'git init',
        'git add .',
        'git add notes.txt',
        'git commit -m "Initial commit"',
        'git checkout -- notes.txt',
      ]) {
        const res = validateSafeCommandPlan(cmd, workspace, workspace, fakeHome);
        assert.equal(res.ok, true, `Expected "${cmd}" to succeed, got: ${res.ok ? '' : res.error}`);
        assert.equal(res.plan.kind, 'execFile');
      }
    });

    it('handles cd, cd ~, cd subdir, cd ~/Marain-Projects/subdir, and cd .. inside workspace', () => {
      const toSub = validateSafeCommandPlan('cd subdir', workspace, workspace, fakeHome);
      assert.equal(toSub.ok, true);
      assert.equal(toSub.plan.kind, 'cd');
      assert.equal(toSub.plan.targetDir, fs.realpathSync(subdir));

      const toTildeSub = validateSafeCommandPlan(
        'cd ~/Marain-Projects/subdir',
        workspace,
        workspace,
        fakeHome
      );
      assert.equal(toTildeSub.ok, true);
      assert.equal(toTildeSub.plan.kind, 'cd');
      assert.equal(toTildeSub.plan.targetDir, fs.realpathSync(subdir));

      const backToRoot = validateSafeCommandPlan('cd ..', subdir, workspace, fakeHome);
      assert.equal(backToRoot.ok, true);
      assert.equal(backToRoot.plan.kind, 'cd');
      assert.equal(backToRoot.plan.targetDir, fs.realpathSync(workspace));

      const bareCd = validateSafeCommandPlan('cd', subdir, workspace, fakeHome);
      assert.equal(bareCd.ok, true);
      assert.equal(bareCd.plan.targetDir, fs.realpathSync(workspace));

      const tildeCd = validateSafeCommandPlan('cd ~', subdir, workspace, fakeHome);
      assert.equal(tildeCd.ok, true);
      assert.equal(tildeCd.plan.targetDir, fs.realpathSync(workspace));
    });
  });

  describe('resolveSafeWorkingDir', () => {
    it('rejects home directory outside workspace and symlink escapes', () => {
      const homeAttempt = resolveSafeWorkingDir(fakeHome, workspace, fakeHome);
      assert.equal(homeAttempt.ok, false);

      const outsideAttempt = resolveSafeWorkingDir(outsideDir, workspace, fakeHome);
      assert.equal(outsideAttempt.ok, false);

      const symlinkAttempt = resolveSafeWorkingDir(escapeDirLink, workspace, fakeHome);
      assert.equal(symlinkAttempt.ok, false);

      const validAttempt = resolveSafeWorkingDir(subdir, workspace, fakeHome);
      assert.equal(validAttempt.ok, true);
      assert.equal(validAttempt.dir, fs.realpathSync(subdir));
    });
  });

  describe('sanitizeFolderName', () => {
    it('strips leading dots, rejects Windows reserved names and null bytes', () => {
      assert.equal(sanitizeFolderName('My Portfolio Site'), 'My-Portfolio-Site');
      assert.equal(sanitizeFolderName('.hidden'), 'hidden');
      assert.equal(sanitizeFolderName('..'), 'my-ai-project');
      assert.equal(sanitizeFolderName('...'), 'my-ai-project');
      assert.equal(sanitizeFolderName('CON'), 'my-ai-project');
      assert.equal(sanitizeFolderName('nul.txt'), 'my-ai-project');
      assert.equal(sanitizeFolderName('COM1'), 'my-ai-project');
      assert.equal(sanitizeFolderName('LPT9'), 'my-ai-project');
      assert.equal(sanitizeFolderName('bad\0name'), 'my-ai-project');
      assert.equal(sanitizeFolderName('../../etc/passwd'), 'etc-passwd');
    });
  });

  describe('isPathInside', () => {
    it('prevents prefix collisions and parent escapes while allowing safe children', () => {
      assert.equal(isPathInside('/tmp/ws', '/tmp/ws'), true);
      assert.equal(isPathInside('/tmp/ws', '/tmp/ws/app/index.html'), true);
      assert.equal(isPathInside('/tmp/ws', '/tmp/ws/..foo'), true);
      assert.equal(isPathInside('/tmp/ws', '/tmp/ws-evil'), false);
      assert.equal(isPathInside('/tmp/ws', '/tmp/ws/../other'), false);
      assert.equal(isPathInside('/tmp/ws', '/etc/passwd'), false);
    });
  });

  describe('validateOpenPathTarget', () => {
    it('only allows real directories inside workspace', () => {
      assert.equal(validateOpenPathTarget(workspace, workspace).ok, true);
      assert.equal(validateOpenPathTarget(subdir, workspace).ok, true);
      assert.equal(validateOpenPathTarget(path.join(workspace, 'notes.txt'), workspace).ok, false);
      assert.equal(validateOpenPathTarget(outsideDir, workspace).ok, false);
      assert.equal(validateOpenPathTarget(escapeDirLink, workspace).ok, false);
      assert.equal(validateOpenPathTarget(escapeFileLink, workspace).ok, false);
      assert.equal(validateOpenPathTarget(`${workspace}\0`, workspace).ok, false);
    });
  });

  describe('validateExportProjectPlan', () => {
    it('accepts a clean multi-file project', () => {
      const res = validateExportProjectPlan(
        'my-cafe',
        { 'index.html': '<h1>Cafe</h1>', 'styles/main.css': 'body{}' },
        workspace
      );
      assert.equal(res.ok, true);
      assert.equal(res.plan.entries.length, 2);
    });

    it('rejects null bytes, traversal, reserved names, file count cap, size cap, and symlinks', () => {
      assert.equal(
        validateExportProjectPlan('bad\0folder', { 'index.html': 'x' }, workspace).ok,
        false
      );
      assert.equal(
        validateExportProjectPlan('proj', { '../escape.txt': 'x' }, workspace).ok,
        false
      );
      assert.equal(
        validateExportProjectPlan('proj', { '/etc/passwd': 'x' }, workspace).ok,
        false
      );
      assert.equal(
        validateExportProjectPlan('proj', { 'CON.txt': 'x' }, workspace).ok,
        false
      );
      assert.equal(
        validateExportProjectPlan('proj', { '.git/config': 'x' }, workspace).ok,
        false
      );
      assert.equal(
        validateExportProjectPlan('evil-dir-link', { 'pwn.txt': 'x' }, workspace).ok,
        false
      );

      // Intermediate directory symlink inside an existing project folder
      const projWithLinks = path.join(workspace, 'proj-with-links');
      fs.mkdirSync(projWithLinks, { recursive: true });
      fs.symlinkSync(outsideDir, path.join(projWithLinks, 'linked-sub'), 'dir');
      fs.symlinkSync(outsideFile, path.join(projWithLinks, 'linked-file.txt'), 'file');
      assert.equal(
        validateExportProjectPlan('proj-with-links', { 'linked-sub/pwn.txt': 'x' }, workspace).ok,
        false
      );
      assert.equal(
        validateExportProjectPlan('proj-with-links', { 'linked-file.txt': 'x' }, workspace).ok,
        false
      );

      const tooManyFiles = {};
      for (let i = 0; i < MAX_EXPORT_FILES + 1; i++) {
        tooManyFiles[`file-${i}.txt`] = 'ok';
      }
      assert.equal(validateExportProjectPlan('too-many', tooManyFiles, workspace).ok, false);

      const hugeContent = 'a'.repeat(10 * 1024 * 1024 + 10);
      assert.equal(validateExportProjectPlan('too-big', { 'big.txt': hugeContent }, workspace).ok, false);
    });
  });

  describe('validateOllamaUrl & validateModelName', () => {
    it('allows only local loopback URLs for Ollama', () => {
      assert.equal(validateOllamaUrl('http://localhost:11434').ok, true);
      assert.equal(validateOllamaUrl('http://127.0.0.1:11434/').ok, true);
      assert.equal(validateOllamaUrl('http://[::1]:11434').ok, true);
      assert.equal(validateOllamaUrl('https://localhost:11434').ok, true);
      assert.equal(validateOllamaUrl('').ok, true);

      assert.equal(validateOllamaUrl('http://169.254.169.254/latest/meta-data').ok, false);
      assert.equal(validateOllamaUrl('https://evil.example.com').ok, false);
      assert.equal(validateOllamaUrl('file:///etc/passwd').ok, false);
      assert.equal(validateOllamaUrl('http://user:pass@localhost:11434').ok, false);
      assert.equal(validateOllamaUrl('http://localhost:11434?x=1').ok, false);
      assert.equal(validateOllamaUrl('http://127.0.0.1.evil.com:11434').ok, false);
    });

    it('validates model names against path traversal', () => {
      assert.equal(validateModelName('gemini-2.5-flash').ok, true);
      assert.equal(validateModelName('qwen2.5-coder:7b').ok, true);
      assert.equal(validateModelName('../evil').ok, false);
      assert.equal(validateModelName('model?key=leak').ok, false);
      assert.equal(validateModelName('').ok, false);
    });
  });

  describe('truncateOutput, buildSafeEnv, dev server URL, workspace fallback, and secret scrubbing', () => {
    it('truncates cleanly by UTF-8 byte length without splitting multi-byte chars', () => {
      const emoji = '🚀'; // 4 UTF-8 bytes
      const repeated = emoji.repeat(10); // 40 bytes
      const truncated = truncateOutput(repeated, 10);
      assert.ok(truncated.includes('[output truncated'));
      const prefix = truncated.split('\n... [output truncated')[0];
      assert.equal(Buffer.byteLength(prefix, 'utf8'), 8); // 2 full emojis, no U+FFFD
      assert.equal(prefix.includes('\uFFFD'), false);
    });

    it('preserves required Windows environment variables on win32', () => {
      const winEnv = buildSafeEnv('win32', {
        PATH: 'C:\\Windows\\System32',
        SystemRoot: 'C:\\Windows',
        COMSPEC: 'C:\\Windows\\System32\\cmd.exe',
        USERPROFILE: 'C:\\Users\\Learner',
        APPDATA: 'C:\\Users\\Learner\\AppData\\Roaming',
        PATHEXT: '.COM;.EXE;.BAT',
        SECRET_TOKEN: 'must-not-leak',
      });
      assert.equal(winEnv.SystemRoot, 'C:\\Windows');
      assert.equal(winEnv.COMSPEC, 'C:\\Windows\\System32\\cmd.exe');
      assert.equal(winEnv.USERPROFILE, 'C:\\Users\\Learner');
      assert.equal(winEnv.APPDATA, 'C:\\Users\\Learner\\AppData\\Roaming');
      assert.equal(winEnv.PATHEXT, '.COM;.EXE;.BAT');
      assert.equal('SECRET_TOKEN' in winEnv, false);
    });

    it('augments non-Windows PATH for GUI-launched desktop apps while stripping secrets', () => {
      const macEnv = buildSafeEnv('darwin', {
        PATH: '/usr/bin:/bin',
        HOME: '/Users/learner',
        OPENAI_API_KEY: 'sk-must-not-leak',
      });
      assert.equal('OPENAI_API_KEY' in macEnv, false);
      assert.ok(macEnv.PATH.includes('/opt/homebrew/bin'));
      assert.ok(macEnv.PATH.includes('/usr/local/bin'));
      assert.ok(macEnv.PATH.includes('/Users/learner/.local/bin'));
    });

    it('gates VITE_DEV_SERVER_URL strictly behind !isPackaged and localhost HTTP', () => {
      assert.equal(getValidatedDevServerUrl(true, 'http://localhost:5173'), null);
      assert.equal(getValidatedDevServerUrl(false, 'http://localhost:5173'), 'http://localhost:5173');
      assert.equal(getValidatedDevServerUrl(false, 'http://127.0.0.1:5173/'), 'http://127.0.0.1:5173');
      assert.equal(getValidatedDevServerUrl(false, 'https://evil.com'), null);
      assert.equal(getValidatedDevServerUrl(false, 'file:///etc/passwd'), null);
    });

    it('prefers ~/Marain-Projects and falls back to existing ~/Zero2AI-Projects', () => {
      const legacyHome = path.join(tmpRoot, 'legacy-home');
      fs.mkdirSync(path.join(legacyHome, 'Zero2AI-Projects'), { recursive: true });
      assert.equal(getDefaultWorkspaceDir(legacyHome), path.join(legacyHome, 'Zero2AI-Projects'));

      const freshHome = path.join(tmpRoot, 'fresh-home');
      fs.mkdirSync(freshHome, { recursive: true });
      assert.equal(getDefaultWorkspaceDir(freshHome), path.join(freshHome, 'Marain-Projects'));
    });

    it('scrubs API keys and query parameters from error text', () => {
      const scrubbed = scrubSecretsFromText(
        'Failed calling https://example.com?key=AIzaSy1234567890 with Bearer sk-secret123',
        'AIzaSy1234567890'
      );
      assert.equal(scrubbed.includes('AIzaSy1234567890'), false);
      assert.equal(scrubbed.includes('sk-secret123'), false);
    });

    it('parseCommandArgs supports quoted strings cleanly', () => {
      const res = parseCommandArgs('git commit -m "My first AI site"');
      assert.equal(res.ok, true);
      assert.deepEqual(res.args, ['git', 'commit', '-m', 'My first AI site']);
    });
  });
});
