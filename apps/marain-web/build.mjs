import { vocabulary } from './vocabulary.mjs'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'

process.chdir(import.meta.dirname)
rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
for (const asset of ['index.html', 'privacy.html', '404.html', 'art', 'fonts', 'js', 'styles.css',
  'og-image.png', 'manifest.webmanifest', 'apple-touch-icon.png', 'robots.txt', 'sitemap.xml']) {
  cpSync(asset, `dist/${asset}`, { recursive: true })
}
const { modules, glossary } = JSON.parse(readFileSync('../../packages/curriculum/dist/curriculum.json'))
const reference = JSON.parse(readFileSync('reference.json'))
cpSync('../../packages/curriculum/public/media', 'dist/media', { recursive: true })
writeFileSync('dist/curriculum.json', JSON.stringify({ modules, glossary: [...glossary, ...vocabulary, ...reference] }))

// Vercel cleanUrls serves this file directly at /dictionary, including on reload.
const title = 'AI dictionary — Marain'
const description = 'Browse 1,000 AI terms and definitions, test your vocabulary with five questions, and study with flashcards.'
const dictionary = readFileSync('index.html', 'utf8')
  .replaceAll('https://marain.fun/"', 'https://marain.fun/dictionary"')
  .replaceAll('Marain — Learn the language of AI', title)
  .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+/g, '$1' + description)
  .replace(/<h1>.*<\/h1>\s*<p>.*<\/p>/, `<h1>AI dictionary</h1><p>${description}</p>`)
writeFileSync('dist/dictionary.html', dictionary)

// Derive both the offline inventory and cache name from this specific build.
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && !['404.html', 'og-image.png', 'robots.txt', 'sitemap.xml'].includes(entry.name))
  .map(entry => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/')).sort()
const hash = createHash('sha256')
const assets = files.map(file => {
  hash.update(file).update(readFileSync(file))
  return file.slice(4).replace(/index\.html$/, '').replace(/\.html$/, '')
})
const worker = readFileSync('worker.js', 'utf8')
const version = hash.update(worker).digest('hex').slice(0, 16)
writeFileSync('dist/sw.js', `const cacheName = 'marain-${version}'\nconst assets = ${JSON.stringify(assets)}\n${worker}`)
console.log(`Built Marain ${version} with ${assets.length} offline assets`)
