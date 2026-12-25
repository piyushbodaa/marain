import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { blank, dailyGoal, milestones } from '../js/engine.js'
import { learn, reader } from '../js/learn.js'
import { filterResources, resourceCategories, resourceList, resources, resourcesPage } from '../js/resources.js'
import { buildBackup, parseBackup, readingDialog, resetProgressState, settingsPage } from '../js/settings.js'
import { daily, header } from '../js/ui.js'

const dist = new URL('../dist/', import.meta.url)
const course = JSON.parse(readFileSync(new URL('curriculum.json', dist)))
const { modules, glossary } = course

test('curated resources have valid HTTPS URLs, unique IDs, and working filters and search', () => {
  assert.ok(resources.length >= 20)
  assert.equal(new Set(resources.map(r => r.id)).size, resources.length)
  assert.equal(new Set(resources.map(r => r.url)).size, resources.length)
  const validUnits = new Set(modules.map(u => u.number))
  for (const item of resources) {
    assert.ok(item.title && item.source && item.format && item.cost && item.summary, item.id)
    assert.ok(item.category in resourceCategories && item.category !== 'all' && item.category !== 'starter', item.id)
    assert.equal(new URL(item.url).protocol, 'https:', item.id)
    if (item.unit !== undefined) assert.ok(validUnits.has(item.unit), item.id)
  }

  const starters = filterResources(resources, { category: 'starter' })
  assert.ok(starters.length >= 6 && starters.every(r => r.starter))
  assert.ok(filterResources(resources, { category: 'playgrounds' }).some(r => r.id === 'tensorflow-playground'))
  assert.ok(filterResources(resources, { query: 'token' }).some(r => r.id === 'tokenizer-playground'))
  assert.ok(filterResources(resources, { query: 'karpathy' }).some(r => r.id === 'karpathy-deep-dive'))
  assert.match(resourceList({ category: 'all', query: 'no-such-resource-xyz' }, modules), /Reset filters/)

  const html = resourcesPage({ category: 'all', query: '' }, modules)
  assert.match(html, /<h1>AI resources<\/h1>/)
  assert.match(html, /data-search="resources"/)
  assert.match(html, /target="_blank" rel="noopener noreferrer"/)
  assert.match(html, /href="\/#learn\/1"/)
})

test('header includes Resources as the 5th nav tab and links Settings to /settings', () => {
  const resHeader = header(blank(), 'resources')
  const navBlock = resHeader.match(/<nav[\s\S]*?<\/nav>/)[0]
  const labels = Array.from(navBlock.matchAll(/<a [^>]*>[\s\S]*?<\/svg>([^<]+)<\/a>/g), m => m[1])
  assert.deepEqual(labels, ['Learn', 'Dictionary', 'Saved', 'Progress', 'Resources'])
  assert.match(resHeader, /href="\/resources" aria-current="page"/)
  assert.match(resHeader, /href="\/settings"/)

  const setHeader = header(blank(), 'settings')
  assert.match(setHeader, /href="\/settings" aria-current="page"/)
})

test('holistic settings page, reading dialog, custom daily goal, and auto-open notes render cleanly', () => {
  const state = blank()
  state.goal = 75
  state.theme = 'system'
  state.motion = 'reduced'
  state.autoNotes = true
  state.quizMode = 'all'
  state.saved = [modules[0].chapters[0].id]
  state.xp = 60

  assert.equal(dailyGoal(state), 75)
  assert.equal(dailyGoal({ goal: 999 }), 50)
  assert.match(daily(state), /\/ 75 XP/)
  assert.match(learn(state, course), /\/ 75 XP/)
  assert.equal(milestones(state, modules).find(([, name]) => name === 'Daily goal')[4], 75)

  const lessonHtml = reader(state, course, modules[0], modules[0].chapters[0])
  assert.match(lessonHtml, /<details class="guide" open>/)
  assert.match(lessonHtml, /data-action="reading-settings"/)

  const closedLessonHtml = reader(blank(), course, modules[0], modules[0].chapters[0])
  assert.match(closedLessonHtml, /<details class="guide">/)

  const html = settingsPage(state, course, { confirmReset: true, backupMessage: 'Backup exported.' })
  assert.match(html, /<h1>Settings<\/h1>/)
  assert.match(html, /value="system" aria-pressed="true"/)
  assert.match(html, /data-pref="goal" value="75" aria-pressed="true"/)
  assert.match(html, /data-toggle-pref="motion" aria-checked="true"/)
  assert.match(html, /data-toggle-pref="autoNotes" aria-checked="true"/)
  assert.match(html, /data-action="export-backup"/)
  assert.match(html, /id="import-backup"/)
  assert.match(html, /data-action="clear-media"/)
  assert.match(html, /data-action="confirm-reset"/)
  assert.match(html, /Backup exported\./)

  const dialogHtml = readingDialog(state)
  assert.match(dialogHtml, /Reading settings/)
  assert.match(dialogHtml, /href="\/settings"/)
})

test('backup export/import round-trips safely, rejects bad files, and reset preserves preferences', () => {
  const state = blank()
  state.theme = 'sepia'
  state.size = 'large'
  state.goal = 100
  state.motion = 'reduced'
  state.autoNotes = true
  state.quizMode = 'all'
  state.xp = 125
  state.read = [modules[0].chapters[0].id]
  state.labs = [modules[0].chapters[0].id]
  state.saved = [modules[0].chapters[1].id]
  state.phrases = [glossary[0].id]
  state.scores = { [modules[0].chapters[0].id]: 3 }
  state.site = { name: 'Cedar Roasters', headline: 'Warm cups daily', color: 'Ocean' }

  const payload = buildBackup(state, { all: [glossary[0].id, 'invalid-term'], starter: [glossary[1].id] })
  payload.progress.read.push('nonexistent-chapter')
  payload.progress.scores['hacked-id'] = 99
  payload.progress.correct = 500
  payload.progress.answered = 10

  const parsed = parseBackup(JSON.stringify(payload), modules, glossary)
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.state.read, [modules[0].chapters[0].id])
  assert.deepEqual(parsed.state.scores, { [modules[0].chapters[0].id]: 3 })
  assert.equal(parsed.state.correct, 10)
  assert.equal(parsed.state.goal, 100)
  assert.equal(parsed.state.motion, 'reduced')
  assert.equal(parsed.state.autoNotes, true)
  assert.equal(parsed.state.site.name, 'Cedar Roasters')
  assert.deepEqual(parsed.dictionaryQuiz.all, [glossary[0].id])
  assert.deepEqual(parsed.dictionaryQuiz.starter, [glossary[1].id])

  assert.equal(parseBackup('{bad json', modules, glossary).ok, false)
  assert.equal(parseBackup(JSON.stringify({ hello: 'world' }), modules, glossary).ok, false)

  const cleared = resetProgressState(parsed.state)
  assert.equal(cleared.xp, 0)
  assert.deepEqual(cleared.read, [])
  assert.deepEqual(cleared.labs, [])
  assert.deepEqual(cleared.saved, [])
  assert.deepEqual(cleared.phrases, [])
  assert.deepEqual(cleared.scores, {})
  assert.equal(cleared.theme, 'sepia')
  assert.equal(cleared.size, 'large')
  assert.equal(cleared.goal, 100)
  assert.equal(cleared.motion, 'reduced')
  assert.equal(cleared.autoNotes, true)
  assert.equal(cleared.quizMode, 'all')
})

test('build pre-renders /resources and /settings and precaches them in sw.js', () => {
  const file = name => readFileSync(new URL(name, dist), 'utf8')
  const resourcesHtml = file('resources.html')
  assert.ok(resourcesHtml.includes('rel="canonical" href="https://marain.fun/resources"'))
  assert.ok(resourcesHtml.includes('<title>AI resources — Marain</title>'))
  assert.ok(resourcesHtml.includes('https://playground.tensorflow.org/'))
  assert.doesNotMatch(resourcesHtml, /preload" href="\/art\/workspace\.webp"/)

  const settingsHtml = file('settings.html')
  assert.ok(settingsHtml.includes('rel="canonical" href="https://marain.fun/settings"'))
  assert.ok(settingsHtml.includes('<title>Settings — Marain</title>'))
  assert.ok(settingsHtml.includes('data-action="export-backup"'))
  assert.doesNotMatch(settingsHtml, /preload" href="\/art\/workspace\.webp"/)

  const sw = file('sw.js')
  assert.ok(sw.includes('"/resources"'))
  assert.ok(sw.includes('"/settings"'))
  assert.ok(sw.includes('"/js/resources.js"'))
  assert.ok(sw.includes('"/js/settings.js"'))
})
