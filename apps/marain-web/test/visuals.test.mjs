import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { blank } from '../js/engine.js'
import { reader } from '../js/learn.js'
import { definition, flashcard } from '../js/dictionary.js'
import { newCheck, practice } from '../js/practice.js'
import { videoRange } from '../js/range.js'
import { esc } from '../js/ui.js'
import { visual } from '../js/visual.js'

const dist = new URL('../dist/', import.meta.url)
const course = JSON.parse(readFileSync(new URL('curriculum.json', dist)))
const { modules, glossary } = course

test('the offline build contains a labeled image and every advertised clip', () => {
  const worker = readFileSync(new URL('sw.js', dist), 'utf8')
  const examples = new Map()
  for (const unit of modules) {
    for (const chapter of unit.chapters) {
      const html = reader(blank(), course, unit, chapter)
      assert.ok(chapter.visual)
      for (const { visual: item } of [chapter, ...chapter.sections]) {
        if (!item) continue
        assert.ok(html.includes(visual(item)))
        examples.set(item.id, item)
      }
    }
  }
  for (const term of glossary.filter(t => !t.id.startsWith('web-'))) {
    assert.equal(term.visual.id, term.id)
    examples.set(term.id, term.visual)
  }
  const files = []
  for (const item of examples.values()) {
    const { id, caption, alt, seconds, source, reference } = item
    assert.match(id, /^[a-z0-9-]+$/)
    assert.ok(alt && caption && source, id)
    const html = visual(item)
    assert.ok(html.includes(esc(source)), id)
    if (seconds) {
      assert.doesNotMatch(html, /aria-label="Play demo,/, id)
      assert.ok(html.includes('Play demo'), id)
    }
    if (reference) {
      assert.equal(new URL(reference).protocol, 'https:')
      assert.ok(html.includes(`href="${esc(reference)}"`))
      assert.match(html, /target="_blank" rel="noopener noreferrer"/)
    }
    files.push(id + '.webp')
    if (seconds) files.push(id + '.mp4')
  }
  assert.deepEqual(readdirSync(new URL('media/', dist)).sort(), files.sort())
  assert.doesNotMatch(worker, /^\s*import\s/m)
  assert.ok(worker.includes("mediaCacheName = 'marain-media-v1'"))
  assert.ok(worker.includes("pathname.startsWith('/media/')"))
  for (const file of files) {
    const bytes = readFileSync(new URL('media/' + file, dist))
    assert.equal(file.endsWith('.mp4') ? bytes.toString('ascii', 4, 8) : bytes.toString('ascii', 8, 12),
      file.endsWith('.mp4') ? 'ftyp' : 'WEBP', file)
    assert.ok(!worker.includes(`"/media/${file}"`), `Media should be runtime-cached, not precached: ${file}`)
  }
})

test('definitions and revealed flashcards show the visual before the analogy and defer playback', () => {
  for (const term of glossary.filter(t => !t.id.startsWith('web-'))) {
    const view = { category: 'all', index: 0, flipped: false }
    assert.doesNotMatch(flashcard(blank(), [term], view), /<figure|\/media\//)
    for (const html of [definition(term), flashcard(blank(), [term], { ...view, flipped: true })]) {
      assert.ok(html.includes(`alt="${esc(term.visual.alt)}"`))
      assert.ok(html.indexOf('<figure') < html.indexOf('Everyday analogy'))
      assert.equal(html.includes('data-clip='), Boolean(term.visual.seconds))
      assert.doesNotMatch(html, /<video|autoplay/)
    }
  }
  const claude = definition(glossary.find(t => t.id === 'claude-code'))
  assert.match(claude, /src="\/media\/claude-code.webp"/)
  assert.match(claude, /data-clip="\/media\/claude-code.mp4"/)
  assert.match(claude, /cd my-website/)
  assert.match(claude, /href="https:\/\/code\.claude\.com\//)
})

test('source credits remain text when there is no safe reference', () => {
  const example = { id: 'example', alt: 'Example', caption: 'Caption', source: 'Local <capture>' }
  for (const reference of [undefined, 'javascript:alert(1)']) {
    const html = visual({ ...example, reference })
    assert.match(html, /Local &lt;capture&gt;/)
    assert.doesNotMatch(html, /href=|<capture>/)
  }
})

test('checks only offer a related example after an incorrect answer', () => {
  for (const unit of modules) {
    for (const chapter of [...unit.chapters, undefined]) {
      const item = chapter ?? unit.masteryCheck
      const questions = item.quiz ?? item.questions
      const render = attempt => practice(blank(), modules, unit, chapter, attempt)
      const answers = []
      for (const q of questions) {
        assert.ok(q.visual, q.id)
        assert.doesNotMatch(render({ ...newCheck(), answers }), /<figure|\/media\//)
        for (const choice of [q.correctIndex, (q.correctIndex + 1) % q.options.length]) {
          const html = render({ answers: [...answers, choice], choice, checked: true })
          if (choice === q.correctIndex) assert.doesNotMatch(html, /<figure/)
          else {
            assert.match(html, /<details class="review-example">/)
            assert.ok(html.includes(visual(q.visual)))
          }
        }
        answers.push(q.correctIndex)
      }
    }
  }
})

test('media byte ranges cover probes, seeks, suffixes and invalid offsets', () => {
  for (const [spec, start, end] of [['0-1', 0, 1], ['23-', 23, 99], ['-7', 93, 99], ['80-109', 80, 99]]) {
    const range = videoRange('bytes=' + spec, 100)
    assert.equal(range.status, 206)
    assert.deepEqual([range.start, range.end], [start, end])
    assert.equal(range.headers['Content-Range'], `bytes ${start}-${end}/100`)
    assert.equal(range.headers['Content-Length'], String(end - start + 1))
  }
  for (const spec of ['100-', '4-1', '-0']) assert.equal(videoRange('bytes=' + spec, 100).status, 416)
  assert.equal(videoRange(null, 100), null)
  assert.equal(videoRange('bytes=0-2,8-10', 100), null)
})
