import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { blank, dailyXp, finish, mark, maxLessonXp, milestones, nextStep, passed, questions, rank, streak, today, unitCount } from '../js/engine.js'
import { destination, learn, lessonUrl, notFoundPage, reader } from '../js/learn.js'
import { progress } from '../js/progress.js'
import { blocks, inline } from '../js/ui.js'
import { browse, deck } from '../js/dictionary.js'

const course = JSON.parse(readFileSync(new URL('../../android/app/src/main/assets/curriculum.json', import.meta.url)))
const units = course.modules
const lesson = units[0].chapters[0]
const check = units[0].masteryCheck

function answer(state, item, n = 100, day = 20000) {
  const choices = questions(item).map((q, i) => i < n ? q.correctIndex : (q.correctIndex + 1) % q.options.length)
  return finish(state, item, choices, day)
}

test('the deployed course matches all Android lessons, checks, and terms', () => {
  const web = JSON.parse(readFileSync(new URL('../dist/curriculum.json', import.meta.url)))
  assert.deepEqual(web.modules, units)
  assert.deepEqual(web.glossary.slice(0, course.glossary.length), course.glossary)
  const state = blank()
  const html = learn(state, course)
  assert.ok(html.includes(`Up to ${maxLessonXp(lesson)} XP`))
  assert.equal(maxLessonXp(lesson), 50)
  assert.equal(maxLessonXp(units[6].chapters[0]), 60)
  assert.equal(maxLessonXp(units[6].chapters[3]), 65)
  for (const unit of units) {
    assert.ok(html.includes(`#mastery/${unit.number}`))
    for (const chapter of unit.chapters) {
      const route = lessonUrl(unit.number, chapter.number)
      assert.ok(html.includes(`href="${route}"`))
      const body = reader(state, course, unit, chapter)
      assert.ok(body.includes(inline(chapter.title)))
      assert.ok(body.includes(`#practice/${unit.number}/${chapter.number}`))
      assert.ok(body.includes('aria-label="Aa, reading settings"'))
      assert.doesNotMatch(body, /<h3>Everyday analogy<\/h3>/)
      assert.doesNotMatch(body, /undefined|```|\*\*/)
      for (const id of chapter.glossaryTermIds) assert.ok(body.includes(`data-term="${id}"`))
    }
  }
})

test('read, failed, passed, perfect and repeated practice follow the Android XP rules', () => {
  const state = blank()
  assert.equal(destination(state, units), '/learn/1/1')
  assert.equal(mark(state, 'read', lesson.id, 20000), 10)
  assert.equal(mark(state, 'read', lesson.id, 20000), 0)
  assert.equal(destination(state, units), '/#practice/1/1')
  assert.equal(answer(state, lesson, 1).xp, 5)
  assert.equal(answer(state, lesson, 0).xp, 0)
  assert.equal(passed(state, lesson), false)
  assert.equal(answer(state, lesson, 2).xp, 20)
  assert.equal(passed(state, lesson), true)
  assert.equal(answer(state, lesson, 2).xp, 0)
  assert.equal(answer(state, lesson, 3).xp, 20)
  assert.equal(answer(state, lesson, 3).xp, 0)
  assert.equal(state.combo, 3)
  assert.equal(state.xp, 55)
  assert.equal(state.answered, 18)
  assert.equal(state.correct, 11)
  assert.equal(destination(state, units), '/learn/1/2')
})

test('a failed lesson earns only improvement XP and does not count as read', () => {
  const state = blank()
  assert.equal(answer(state, lesson, 0).xp, 0)
  assert.equal(state.streak, 0)
  assert.equal(answer(state, lesson, 1).xp, 5)
  assert.deepEqual(state.read, [])
  assert.equal(answer(state, lesson, 1).xp, 0)
  assert.equal(answer(state, lesson, 3).xp, 45)
  assert.equal(state.bestDay, 50)
  assert.deepEqual(state.read, [lesson.id])
})

test('mastery requires 3 of 4, allows early attempts and awards each bonus once', () => {
  const state = blank()
  assert.equal(answer(state, check, 2).xp, 0)
  assert.equal(unitCount(state, units), 0)
  assert.equal(answer(state, check, 3).xp, 40)
  assert.equal(unitCount(state, units), 1)
  assert.equal(answer(state, check, 4).xp, 10)
  assert.equal(answer(state, check, 4).xp, 0)
  assert.equal(answer(state, check, 1).pass, false)
  assert.equal(state.scores[check.id], 4)
  assert.equal(destination(state, units), '/learn/2/1')
})

test('only unit mastery earns A1 through C2, with two units between B1 and B2', () => {
  const state = blank()
  const codes = ['A0', 'A1', 'A2', 'B1', 'B1', 'B2', 'C1', 'C2']
  for (const unit of units) {
    for (const chapter of unit.chapters) {
      assert.equal(nextStep(state, units).lesson.id, chapter.id)
      answer(state, chapter)
    }
    assert.equal(rank(unitCount(state, units)).code, codes[unit.number - 1])
    assert.equal(destination(state, units), `/#mastery/${unit.number}`)
    assert.equal(answer(state, unit.masteryCheck).xp, 50)
    assert.equal(rank(unitCount(state, units)).code, codes[unit.number])
  }
  assert.equal(state.answered, 112)
  assert.equal(destination(state, units), '/#progress')
})

test('streaks, phrase mastery and daily XP count local calendar days', () => {
  const state = blank()
  assert.equal(today(new Date(2026, 5, 3, 23, 59)) + 1, today(new Date(2026, 5, 4, 0, 0)))
  assert.equal(mark(state, 'phrases', 'ai', 20), 5)
  assert.equal(mark(state, 'phrases', 'ai', 21), 0)
  assert.equal(dailyXp(state, 21), 0)
  assert.equal(streak(state, 21), 1)
  for (let i = 1; i <= 4; i++) mark(state, 'phrases', course.glossary[i].id, 21)
  assert.equal(streak(state, 21), 2)
  answer(state, lesson, 3, 22)
  assert.equal(streak(state, 22), 3)
  assert.equal(streak(state, 24), 0)
  assert.equal(answer(state, lesson, 3, 24).xp, 0)
  assert.equal(streak(state, 24), 1)
  assert.equal(state.longest, 3)
  assert.equal(milestones(state, units).filter(([, , , n, goal]) => n >= goal).length, 5)
})

test('progress view pluralizes 1 day properly and notFoundPage renders friendly recovery UI', () => {
  const state = blank()
  mark(state, 'phrases', 'ai', today())
  const oneDayHtml = progress(state, course)
  assert.ok(oneDayHtml.includes('<strong>1 day</strong>'))
  assert.doesNotMatch(oneDayHtml, /1 days/)
  assert.ok(notFoundPage('lesson').includes('Lesson not found'))
  assert.ok(notFoundPage('mastery').includes('Unit mastery check not found'))
})

test('dictionary searches explanations, filters categories and escapes markup', () => {
  const state = blank()
  assert.equal(deck(course.glossary, 'all').length, 50)
  assert.ok(browse(state, course.glossary, { query: 'ten thousand dishes', category: 'all' }).includes('Artificial Intelligence'))
  assert.ok(browse(state, course.glossary, { query: 'ten thousand dishes', category: 'cli' }).includes('Reset filters'))
  assert.equal(inline('**use `.env`** and *care*'), '<strong>use <code>.env</code></strong> and <em>care</em>')
  assert.ok(blocks('```diff\n- <b>test</b>\n```').includes('&lt;b&gt;test&lt;/b&gt;'))
  assert.ok(!inline('<script>alert(0)</script>').includes('<script>'))
})
