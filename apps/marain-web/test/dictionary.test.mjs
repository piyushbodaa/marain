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
  assert.equal(html.match(/data-letter=/g).length, 26)
  for (const t of glossary) {
    assert.ok(t.term && t.shortDef && t.example)
    assert.ok(html.includes('id="term-' + t.id + '"'))
    assert.ok(html.includes('data-topic="' + t.category + '"'))
    const card = flashcard(blank(), [t], view)
    assert.ok(card.includes(inline(t.shortDef)) && card.includes(inline(t.example)))
  }
})

test('a round has five different questions with feedback and a final score', () => {
  const round = wordQuiz(glossary)
  assert.equal(round.questions.length, 5)
  assert.equal(new Set(round.questions.map(q => q.prompt)).size, 5)
  for (const { options, answer } of round.questions) {
    assert.equal(new Set(options).size, 3)
    assert.ok(options.includes(answer))
    assert.doesNotMatch(quizView(round), /Correct!/)
    round.choice = (options.indexOf(answer) + 1) % 3
    assert.match(quizView(round), /The answer is/)
    round.choice = options.indexOf(answer)
    assert.match(quizView(round), /Correct!/)
    round.choice = null
    round.index++
  }
  assert.match(quizView(round), /You scored 0 out of 5/)
})
