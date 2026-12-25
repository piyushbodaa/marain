import { inline } from '../js/ui.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { browse, deck, dictionary, flashcard } from '../js/dictionary.js'
import { blank } from '../js/engine.js'
import { commitRound, quizView, redactClue, wordQuiz } from '../js/word-quiz.js'

const dist = new URL('../dist/', import.meta.url)
const course = JSON.parse(readFileSync(new URL('curriculum.json', dist)))
const { glossary, modules } = course
const view = { query: '', category: 'all', index: 0, flipped: true }

test('every dictionary entry is browsable, clean of authoring leaks, and has a usable answer card', () => {
  const html = dictionary(blank(), glossary, view, false)
  assert.equal(new Set(glossary.map(t => t.id)).size, glossary.length)
  assert.equal(new Set(glossary.map(t => t.term)).size, glossary.length)
  assert.equal(glossary.length, 1000)
  assert.equal(html.match(/data-letter=/g).length, 27)
  assert.match(html, /id="word-question"/)
  assert.equal(html.match(/data-answer=/g).length, 4)
  assert.ok(html.indexOf('id="word-quiz"') < html.indexOf('id="terms"'))
  const starter = deck(glossary, 'starter')
  assert.ok(starter.length >= 200 && starter.every(t => Boolean(t.example)))
  const ids = new Set(Array.from(html.matchAll(/id="term-([^"]+)"/g), m => m[1]))
  const topics = new Set(Array.from(html.matchAll(/data-topic="([^"]+)"/g), m => m[1]))
  for (const t of glossary) {
    assert.ok(t.term && t.shortDef)
    assert.ok(ids.has(t.id))
    assert.ok(topics.has(t.category))
    assert.doesNotMatch(t.shortDef, /\bAIMA\b|\bthe book\b|defined in the glossary/i, t.term)
    const card = flashcard(blank(), [t], view)
    assert.ok(card.includes(inline(t.shortDef)))
    if (t.source) assert.match(card, /Wikidata|AIMA glossary/)
    if (t.example) assert.ok(card.includes(inline(t.example)))
  }
})

test('dictionary entries sort alphabetically without punctuation-induced inversions', () => {
  const html = browse(blank(), glossary, { query: '', category: 'all' })
  const order = Array.from(html.matchAll(/id="term-([^"]+)"/g), m => m[1])
  const indexOfTerm = name => {
    const entry = glossary.find(t => t.term === name)
    assert.ok(entry, `Missing glossary term: ${name}`)
    return order.indexOf(entry.id)
  }
  assert.ok(indexOfTerm('A/B testing') < indexOfTerm('Abstraction'))
  assert.ok(indexOfTerm('Agent Loop (Think–Act–Observe)') < indexOfTerm('Agentic workflow'))
  assert.ok(indexOfTerm('AI (Artificial Intelligence)') < indexOfTerm('AI agent benchmark'))
  assert.ok(indexOfTerm('Chat history') < indexOfTerm('ChatGPT'))
  assert.ok(indexOfTerm('Deep learning') < indexOfTerm('Deepfake'))
})

test('flashcards require flipping before marking new terms mastered and announce answers politely', () => {
  const sample = glossary.slice(0, 2)
  const unflipped = flashcard(blank(), sample, { category: 'all', index: 0, flipped: false })
  assert.match(unflipped, /aria-live="polite"/)
  assert.match(unflipped, /data-action="known"[^>]*disabled/)
  const flipped = flashcard(blank(), sample, { category: 'all', index: 0, flipped: true })
  assert.doesNotMatch(flipped, /data-action="known"[^>]*disabled/)
})

test('a round has five different questions with icons, feedback, and missed-terms review', () => {
  const round = wordQuiz(glossary, { mode: 'all' })
  assert.equal(round.questions.length, 5)
  assert.equal(new Set(round.questions.map(q => q.prompt)).size, 5)
  for (const item of round.questions) {
    const { options, answer } = item
    assert.equal(new Set(options).size, 4)
    assert.ok(options.includes(answer))
    assert.doesNotMatch(quizView(round), /Correct!/)
    round.choice = (options.indexOf(answer) + 1) % options.length
    const wrongView = quizView(round)
    assert.match(wrongView, /The answer is/)
    assert.match(wrongView, /data-result="wrong"/)
    assert.match(wrongView, /data-result="right"/)
    round.choice = options.indexOf(answer)
    assert.match(quizView(round), /Correct!/)
    round.history.push({ question: item, right: false })
    round.choice = null
    round.index++
  }
  const doneView = quizView(round)
  assert.match(doneView, /You scored 0 out of 5/)
  assert.match(doneView, /Terms to review/)
})

test('redactClue masks morphological variants and deferSave waits for commitRound', t => {
  assert.doesNotMatch(redactClue('Convolution', 'A convolutional layer slides filters across pixels.'), /convolutional/i)
  assert.doesNotMatch(redactClue('Landmarks', 'Each landmark captures a required subgoal.'), /landmark/i)

  const storage = new Map()
  globalThis.window = { localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } }
  t.after(() => { delete globalThis.window })

  const quiz = wordQuiz(glossary, { deferSave: true, mode: 'starter' })
  assert.equal(storage.size, 0)
  commitRound(quiz)
  assert.equal(storage.size, 1)
})

test('pre-rendered lessons, clean dictionary URL, sitemap, 404, privacy, and WOFF2 assets are built', () => {
  const file = name => readFileSync(new URL(name, dist), 'utf8')
  assert.ok(file('dictionary.html').includes('rel="canonical" href="https://marain.fun/dictionary"'))
  assert.doesNotMatch(file('dictionary.html'), /preload" href="\/art\/workspace\.webp"/)
  assert.ok(file('sitemap.xml').includes('<loc>https://marain.fun/dictionary</loc>'))
  assert.ok(file('sitemap.xml').includes('<loc>https://marain.fun/resources</loc>'))
  assert.equal(file('sitemap.xml').match(/<loc>/g).length, 32)
  assert.ok(file('sw.js').includes('"/dictionary"'))
  assert.ok(dictionary(blank(), glossary, view, true).includes('href="/dictionary"'))

  for (const unit of modules) {
    for (const chapter of unit.chapters) {
      const pagePath = `learn/${unit.number}/${chapter.number}.html`
      const pageHtml = file(pagePath)
      assert.ok(pageHtml.includes(`rel="canonical" href="https://marain.fun/learn/${unit.number}/${chapter.number}"`))
      assert.ok(pageHtml.includes(inline(chapter.title)))
      assert.doesNotMatch(pageHtml, /preload" href="\/art\/workspace\.webp"/)
      assert.ok(file('sitemap.xml').includes(`<loc>https://marain.fun/learn/${unit.number}/${chapter.number}</loc>`))
    }
  }

  assert.ok(existsSync(new URL('favicon.ico', dist)))
  assert.match(file('404.html'), /<main[^>]*class="wrap"[^>]*>\s*<div class="empty">/)
  assert.ok(file('404.html').includes('/favicon.ico'))
  assert.ok(file('404.html').includes('/js/theme.js'))
  assert.ok(file('privacy.html').includes('<title>Privacy Policy — Marain</title>'))
  assert.ok(file('privacy.html').includes('<h3>1. Zero Data Collection</h3>'))

  const fonts = readdirSync(new URL('fonts/', dist))
  assert.ok(fonts.length >= 5 && fonts.every(name => name.endsWith('.woff2')))
})

test('quiz rotation covers every term once before repeating, including non-multiples of 5', async t => {
  const storage = new Map()
  globalThis.window = { localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } }
  t.after(() => { delete globalThis.window })

  // Non-multiple-of-5 pool must never repeat an item from the immediately preceding round across cycle rollover.
  const oddPool = glossary.slice(0, 12)
  let lastOdd = []
  for (let r = 0; r < 10; r++) {
    const { questions } = wordQuiz(oddPool, { mode: 'starter' })
    const ids = questions.map(q => q.answer.id)
    assert.equal(new Set(ids).size, 5)
    for (const id of ids) {
      if (r > 0) assert.ok(!lastOdd.includes(id), `Repeated ${id} in consecutive odd-pool round ${r}`)
    }
    lastOdd = ids
  }

  storage.clear()
  let previous = []
  for (let cycle = 0; cycle < 2; cycle++) {
    const seen = new Set()
    const answers = new Set()
    for (let round = 0; round < glossary.length / 5; round++) {
      const { wordQuiz } = await import(`../js/word-quiz.js?reload=${cycle}-${round}`)
      const { questions } = wordQuiz(glossary)
      assert.equal(questions.length, 5)
      for (const { prompt, options, answer } of questions) {
        assert.ok(!previous.includes(prompt), prompt)
        assert.ok(!seen.has(prompt), prompt)
        assert.equal(new Set(options.map(t => t.term.split(' (')[0])).size, 4)
        assert.ok(options.includes(answer))
        for (const option of options) assert.ok(glossary.includes(option))
        if (answer.term === 'Phoneme') assert.doesNotMatch(prompt, /phonemes?/i)
        answers.add(answer.id)
        seen.add(prompt)
      }
      previous = questions.map(q => q.prompt)
    }
    assert.equal(seen.size, glossary.length)
    assert.equal(answers.size, glossary.length)
  }
})

test('retries still rotate when browser storage is unavailable', () => {
  const first = wordQuiz(glossary).questions.map(q => q.prompt)
  assert.ok(wordQuiz(glossary).questions.every(q => !first.includes(q.prompt)))
})
