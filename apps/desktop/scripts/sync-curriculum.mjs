import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourcePath = path.resolve(__dirname, '../../../packages/curriculum/dist/curriculum.json');
const targetPath = path.resolve(__dirname, '../src/data/curriculum.json');

if (!fs.existsSync(sourcePath)) {
  console.error(`ERROR: Shared curriculum not found at: ${sourcePath}`);
  console.error('Run "npm --prefix packages/curriculum run build" first.');
  process.exit(1);
}

const raw = fs.readFileSync(sourcePath, 'utf-8');
const parsed = JSON.parse(raw);

if (!Array.isArray(parsed.modules) || parsed.modules.length !== 7) {
  console.error(
    `ERROR: Expected exactly 7 modules in curriculum.json, got ${parsed.modules?.length ?? 0}`
  );
  process.exit(1);
}

for (const mod of parsed.modules) {
  if (!mod || typeof mod.id !== 'string' || !Array.isArray(mod.chapters) || mod.chapters.length === 0) {
    console.error(`ERROR: Module "${mod?.id ?? 'unknown'}" is missing valid chapters.`);
    process.exit(1);
  }
  const mc = mod.masteryCheck;
  if (
    !mc ||
    typeof mc.id !== 'string' ||
    typeof mc.title !== 'string' ||
    typeof mc.passThreshold !== 'number' ||
    typeof mc.xpReward !== 'number' ||
    !Array.isArray(mc.questions) ||
    mc.questions.length === 0
  ) {
    console.error(`ERROR: Module "${mod.id}" is missing a valid masteryCheck.`);
    process.exit(1);
  }
}

if (!Array.isArray(parsed.glossary) || parsed.glossary.length < 40) {
  console.error(
    `ERROR: Expected >= 40 glossary terms in curriculum.json, got ${parsed.glossary?.length ?? 0}`
  );
  process.exit(1);
}

if (!Array.isArray(parsed.labs) || parsed.labs.length !== 6) {
  console.error(
    `ERROR: Expected exactly 6 labs in curriculum.json, got ${parsed.labs?.length ?? 0}`
  );
  process.exit(1);
}

fs.mkdirSync(path.dirname(targetPath), { recursive: true });
fs.writeFileSync(targetPath, raw, 'utf-8');

const totalChapters = parsed.modules.reduce((acc, m) => acc + (m.chapters?.length ?? 0), 0);
const totalMasteryChecks = parsed.modules.filter((m) => m.masteryCheck?.questions?.length > 0).length;
console.log(
  `Synced curriculum.json -> ${targetPath} (${parsed.modules.length} modules, ${totalChapters} chapters, ${totalMasteryChecks} mastery checks, ${parsed.glossary.length} glossary terms, ${parsed.labs.length} labs)`
);
