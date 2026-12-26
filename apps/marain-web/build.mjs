import { vocabulary } from './vocabulary.mjs'
import { blank } from './js/engine.js'
import { reader } from './js/learn.js'
import { resourcesPage } from './js/resources.js'
import { settingsPage } from './js/settings.js'
import { esc } from './js/ui.js'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'

process.chdir(import.meta.dirname)

// Warn if packages/curriculum/dist/curriculum.json is older than any source file.
const curriculumDist = '../../packages/curriculum/dist/curriculum.json'
const distMtime = statSync(curriculumDist).mtimeMs
const srcFiles = readdirSync('../../packages/curriculum/src', { recursive: true, withFileTypes: true })
  .filter(e => e.isFile())
  .map(e => `${e.parentPath}/${e.name}`)
if (srcFiles.some(f => statSync(f).mtimeMs > distMtime)) {
  console.warn('Warning: packages/curriculum/dist/curriculum.json may be stale — run `npm run build:curriculum`.')
}

rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
for (const asset of ['index.html', 'privacy.html', '404.html', 'art', 'fonts', 'js', 'styles.css',
  'og-image.png', 'manifest.webmanifest', 'apple-touch-icon.png', 'favicon.ico', 'robots.txt']) {
  cpSync(asset, `dist/${asset}`, { recursive: true })
}

const { modules, glossary } = JSON.parse(readFileSync(curriculumDist))
const reference = JSON.parse(readFileSync('reference.json'))
const course = { modules, glossary: [...glossary, ...vocabulary, ...reference] }
cpSync('../../packages/curriculum/public/media', 'dist/media', { recursive: true })
writeFileSync('dist/curriculum.json', JSON.stringify(course))

const indexHtml = readFileSync('index.html', 'utf8')
const stripHeroPreload = html => html.replace(/\s*<link rel="preload" as="image" href="\/art\/workspace\.webp">\r?\n?/, '\n')

function buildSubpage({ canonicalPath, title, description, mainHtml }) {
  const safeTitle = esc(title)
  const safeDesc = esc(description)
  const canonical = `https://marain.fun${canonicalPath}`
  return stripHeroPreload(indexHtml)
    .replaceAll('https://marain.fun/"', `${canonical}"`)
    .replaceAll('Marain — Learn the language of AI', safeTitle)
    .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]+/g, '$1' + safeDesc)
    .replace(/<main id="main-content" class="wrap" tabindex="-1">[\s\S]*?<\/main>/,
      `<main id="main-content" class="wrap" tabindex="-1">\n${mainHtml}\n    </main>`)
}

// cleanUrls (firebase.json) serves these files directly at /dictionary, /resources and /settings, including on reload.
const dictDescription = 'Browse 1,000 AI terms and definitions, test your vocabulary with five questions, and study with flashcards.'
const dictionaryHtml = buildSubpage({
  canonicalPath: '/dictionary',
  title: 'AI dictionary — Marain',
  description: dictDescription,
  mainHtml: `      <div class="empty">
        <h1>AI dictionary</h1>
        <p>${dictDescription}</p>
        <noscript>Please enable JavaScript to study in your browser.</noscript>
      </div>`,
})
writeFileSync('dist/dictionary.html', dictionaryHtml)

const emptyState = blank()

const resourcesDescription = 'Curated free AI guides, videos, courses, and interactive playgrounds to pair with Marain’s hands-on lessons.'
const resourcesHtml = buildSubpage({
  canonicalPath: '/resources',
  title: 'AI resources — Marain',
  description: resourcesDescription,
  mainHtml: resourcesPage({ category: 'all', query: '' }, modules),
})
writeFileSync('dist/resources.html', resourcesHtml)

const settingsDescription = 'Customize reading theme, text size, daily XP goal, local backups, and offline storage in Marain.'
const settingsHtml = buildSubpage({
  canonicalPath: '/settings',
  title: 'Settings — Marain',
  description: settingsDescription,
  mainHtml: settingsPage(emptyState, course),
})
writeFileSync('dist/settings.html', settingsHtml)

// Pre-render all 28 lessons to clean crawlable paths (/learn/1/1 .. /learn/7/4).
const lessonUrls = []
for (const unit of modules) {
  mkdirSync(`dist/learn/${unit.number}`, { recursive: true })
  for (const chapter of unit.chapters) {
    const path = `/learn/${unit.number}/${chapter.number}`
    lessonUrls.push(path)
    const html = buildSubpage({
      canonicalPath: path,
      title: `${chapter.activity.title} — Marain`,
      description: chapter.activity.task,
      mainHtml: reader(emptyState, course, unit, chapter),
    })
    writeFileSync(`dist${path}.html`, html)
  }
}

// Generate sitemap.xml covering home, dictionary, resources, privacy, and all 28 lessons.
const sitemapUrls = ['/', '/dictionary', '/resources', '/privacy', ...lessonUrls]
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
  sitemapUrls.map(path => `  <url>\n    <loc>https://marain.fun${path}</loc>\n  </url>`).join('\n')
}\n</urlset>\n`
writeFileSync('sitemap.xml', sitemap)
writeFileSync('dist/sitemap.xml', sitemap)

// Precache only the lightweight app shell; /media/* and /learn/* are cached on demand / served via shell.
const shellFiles = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(entry => {
    if (!entry.isFile()) return false
    const rel = `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').slice(5)
    if (rel.startsWith('media/') || rel.startsWith('learn/')) return false
    if (['og-image.png', 'robots.txt', 'sitemap.xml'].includes(rel)) return false
    return true
  })
  .map(entry => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/')).sort()

const hash = createHash('sha256')
const assets = shellFiles.map(file => {
  hash.update(file).update(readFileSync(file))
  return file.slice(4).replace(/index\.html$/, '').replace(/\.html$/, '')
})
const rangeCode = readFileSync('js/range.js', 'utf8').replace(/^export\s+/m, '')
const worker = readFileSync('worker.js', 'utf8')
const version = hash.update(rangeCode).update(worker).digest('hex').slice(0, 16)
writeFileSync('dist/sw.js',
  `const cacheName = 'marain-${version}'\nconst mediaCacheName = 'marain-media-v1'\nconst assets = ${JSON.stringify(assets)}\n${rangeCode}\n${worker}`)
console.log(`Built Marain ${version} with ${assets.length} precached shell assets and ${lessonUrls.length} pre-rendered lessons`)
