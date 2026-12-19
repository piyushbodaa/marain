import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { blank, completeLab, finish } from '../js/engine.js'
import { labs, startLab } from '../js/labs/index.js'
import { classify, predictions } from '../js/labs/foundations.js'
import { tokenize } from '../js/labs/prompts.js'
import { bill } from '../js/labs/budget.js'
import { siteDefaults } from '../js/labs/website.js'
import { reader, destination } from '../js/learn.js'
import { inline } from '../js/ui.js'

const course = JSON.parse(readFileSync(new URL('../dist/curriculum.json', import.meta.url)))
const chapters = course.modules.flatMap(unit => unit.chapters)
const [first] = chapters

test('all 28 lessons start with a working activity and keep notes and practice reachable', () => {
  assert.deepEqual(Object.keys(labs), chapters.map(c => c.id))
  const worker = readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8')
  for (const file of ['index', 'controls', 'foundations', 'prompts', 'budget', 'agents', 'website', 'counter']) {
    assert.ok(worker.includes(`"/js/labs/${file}.js"`))
  }
  for (const unit of course.modules) {
    for (const c of unit.chapters) {
      const lab = labs[c.id]
      const state = startLab(c.id)
      assert.ok(lab.check(state), `${c.id} should need work`)
      const page = reader(blank(), course, unit, c)
      assert.ok(page.includes(`<h1>${inline(c.activity.title)}</h1>`))
      assert.ok(page.indexOf('data-work') > 0 && page.indexOf('data-work') < page.indexOf('class="guide"'))
      assert.ok(page.includes(inline(c.activity.hint)))
      assert.doesNotMatch(page, /data-action="read"/)
      assert.doesNotMatch(lab.report?.(state) ?? '', /undefined|NaN/)
    }
  }
})

test('activity, practice and old reading credit can only award one lesson credit', () => {
  const state = blank()
  assert.equal(completeLab(state, first), 10)
  assert.equal(completeLab(state, first), 0)
  assert.equal(destination(state, course.modules), '/#practice/1/1')
  assert.deepEqual(state.labs, [first.id])
  assert.deepEqual(state.scores, {})
  const answers = first.quiz.map(q => q.correctIndex)
  finish(state, first, answers)
  assert.equal(destination(state, course.modules), '/learn/1/2')
  const other = blank()
  finish(other, first, answers)
  assert.deepEqual(other.labs, [])
  assert.equal(completeLab(other, first), 0)
  assert.equal(other.xp, state.xp)
  const legacy = { ...blank(), read: [first.id], xp: 10 }
  assert.equal(completeLab(legacy, first), 0)
  assert.equal(legacy.xp, 10)
})

test('review inference depends on training labels and can fail on a counterexample', () => {
  const s = { r0: 'Happy', r1: 'Upset', r2: 'Upset', r3: 'Happy' }
  const results = predictions(s)
  assert.equal(results.filter(r => r.expected === r.rule).length, 2)
  assert.equal(results.filter(r => r.expected === r.prediction).length, 4)
  assert.equal(classify(s, 'I hated the cold brew.').prediction, 'Happy')
  assert.equal(classify(s, 'New sentence').prediction, 'Unsure')
  s.r0 = 'Upset'
  assert.equal(predictions(s).filter(r => r.expected === r.prediction).length, 3)
  assert.ok(labs[first.id].check(s))
})

test('toy tokenizer round-trips input, handles unicode, and requires both drinks', () => {
  for (const sample of ['☕', 'iced 🧋 café', 'İstanbul', '<script>', 'cold brew oat latte']) {
    assert.equal(tokenize(sample).join(''), sample)
  }
  assert.equal(tokenize('cold brew oat latte').length, 7)
  assert.ok(labs['ch-2-1'].check({ menu: 'latte' }))
  assert.ok(!labs['ch-2-1'].check({ menu: 'cold brew oat latte' }))
})

test('price estimates handle input and output separately and enforce evidence constraints', () => {
  assert.equal(bill(300, 50), 2)
  assert.equal(bill(200, 100), 2.4)
  assert.ok(labs['ch-3-4'].check({ input: '100', output: '25' }))
  assert.ok(!labs['ch-3-4'].check({ input: '200', output: '50' }))
})

test('practice terminal stays inside its mock folders and renders typed content as text', () => {
  const terminal = labs['ch-5-1']
  const s = startLab('ch-5-1')
  terminal.act(s, 'shortcut', 'cd ../../')
  assert.equal(s.path, '~')
  terminal.act(s, 'shortcut', '<bad-tag>')
  assert.ok(!terminal.view(s).includes('<bad-tag>'))
  for (const cmd of ['ls', 'cd cafe', 'pwd', 'ls']) terminal.act(s, 'shortcut', cmd)
  assert.ok(!terminal.check(s))
})

test('only the completed public design carries over and exported documents escape user copy', () => {
  const state = blank()
  const name = '<b>Tea & Co.</b>'
  completeLab(state, chapters[20], { name, color: 'Plum' })
  completeLab(state, chapters[21], { headline: '</title><script>example()</script>' })
  const s = startLab('ch-6-4', state.site)
  assert.equal(s.name, name)
  assert.equal(siteDefaults({ color: 'not-a-color' }).color, 'Forest')
  for (const id of ['ch-6-4', 'ch-7-4']) {
    const { text } = labs[id].download(s)
    assert.ok(text.includes('&lt;b&gt;Tea &amp; Co.&lt;/b&gt;'))
    assert.ok(!text.includes('<script>example()'))
  }
})

test('changing permissions preserves the inspected folder, changing folders clears trust', () => {
  const session = labs['ch-5-2']
  const s = startLab('ch-5-2')
  session.act(s, 'inspect', 'cafe/')
  for (const [key, value] of Object.entries({ trust: true, mode: 'Read only', request: 'Explain these files' })) {
    s[key] = value
    session.act(s, key, value)
  }
  assert.ok(!session.check(s))
  session.act(s, 'inspect', 'Home')
  assert.equal(s.trust, false)
  assert.ok(session.check(s))
})

test('the counter requires a reproduction, a fix and both boundary and ordinary checks', () => {
  const debug = labs['ch-7-3']
  const s = startLab('ch-7-3')
  debug.act(s, 'minus')
  assert.equal(s.count, -1)
  s.fixed = true
  debug.act(s, 'fixed')
  debug.act(s, 'minus')
  assert.equal(s.count, 0)
  assert.ok(debug.check(s))
  debug.act(s, 'plus')
  debug.act(s, 'minus')
  assert.ok(!debug.check(s))
})

test('a backup is complete only after clearing the queue and restoring its exact count', () => {
  const lab = labs['ch-7-4']
  const s = startLab('ch-7-4')
  for (const key of ['plus', 'plus', 'save', 'restore']) lab.act(s, key)
  assert.ok(lab.check(s))
  lab.act(s, 'empty')
  assert.equal(s.count, 0)
  lab.act(s, 'restore')
  assert.equal(s.count, 2)
  assert.ok(!lab.check(s))
  lab.act(s, 'plus')
  assert.ok(lab.check(s))
})
