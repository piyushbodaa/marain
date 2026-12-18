import { inline } from '../js/ui.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dictionary, flashcard } from '../js/dictionary.js'
import { blank } from '../js/engine.js'
import { wordQuiz, quizView } from '../js/word-quiz.js'

const { glossary } = JSON.parse(readFileSync(new URL('../dist/curriculum.json', import.meta.url)))
const view = { query: '', category: 'all', index: 0, flipped: true }

test('every dictionary entry is browsable and has a usable answer card', () => {
  const html = dictionary(blank(), glossary, view, false)
  assert.equal(new Set(glossary.map(t => t.id)).size, glossary.length)
  assert.equal(new Set(glossary.map(t => t.term)).size, glossary.length)
  assert.equal(glossary.length, 1000)
  assert.equal(html.match(/data-letter=/g).length, 27)
  assert.match(html, /id="word-question"/)
  assert.equal(html.match(/data-answer=/g).length, 4)
  assert.ok(html.indexOf('id="word-quiz"') < html.indexOf('id="terms"'))
  const ids = new Set(Array.from(html.matchAll(/id="term-([^"]+)"/g), m => m[1]))
  const topics = new Set(Array.from(html.matchAll(/data-topic="([^"]+)"/g), m => m[1]))
  for (const t of glossary) {
    assert.ok(t.term && t.shortDef)
    assert.ok(ids.has(t.id))
    assert.ok(topics.has(t.category))
    const card = flashcard(blank(), [t], view)
    assert.ok(card.includes(inline(t.shortDef)))
    if (t.source) assert.match(card, /Wikidata|AIMA glossary/)
    if (t.example) assert.ok(card.includes(inline(t.example)))
  }
})

test('a round has five different questions with feedback and a final score', () => {
  const round = wordQuiz(glossary)
  assert.equal(round.questions.length, 5)
  assert.equal(new Set(round.questions.map(q => q.prompt)).size, 5)
  for (const { options, answer } of round.questions) {
    assert.equal(new Set(options).size, 4)
    assert.ok(options.includes(answer))
    assert.doesNotMatch(quizView(round), /Correct!/)
    round.choice = (options.indexOf(answer) + 1) % options.length
    assert.match(quizView(round), /The answer is/)
    round.choice = options.indexOf(answer)
    assert.match(quizView(round), /Correct!/)
    round.choice = null
    round.index++
  }
  assert.match(quizView(round), /You scored 0 out of 5/)
})

test('the clean dictionary URL is published and available offline', () => {
  const file = name => readFileSync(new URL('../dist/' + name, import.meta.url), 'utf8')
  assert.ok(file('dictionary.html').includes('rel="canonical" href="https://marain.fun/dictionary"'))
  assert.ok(file('sitemap.xml').includes('<loc>https://marain.fun/dictionary</loc>'))
  assert.ok(file('sw.js').includes('"/dictionary"'))
  assert.ok(dictionary(blank(), glossary, view, true).includes('href="/dictionary"'))
})

test('quiz rotation covers every term once before repeating, including across reloads', async t => {
  const storage = new Map()
  globalThis.window = { localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } }
  t.after(() => { delete globalThis.window })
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
