import { icon } from './icons.js'
import { workshop } from './labs/index.js'
import { visual } from './visual.js'
import { blocks, bookmark, daily, esc, inline, meter, pad } from './ui.js'
import { completed, dailyGoal, dailyXp, mastered, maxLessonXp, nextStep, passed, rank, required, unitCount } from './engine.js'

export function lessonUrl(unitNumber, chapterNumber) {
  return `/learn/${unitNumber}/${chapterNumber}`
}

export function destination(state, units) {
  const { unit, lesson, done } = nextStep(state, units)
  if (done) return '/#progress'
  if (!lesson) return `/#mastery/${unit.number}`
  const practiceMode = state.read.includes(lesson.id) || lesson.id in state.scores
  return practiceMode ? `/#practice/${unit.number}/${lesson.number}` : lessonUrl(unit.number, lesson.number)
}

function hero(state, units) {
  const { unit, lesson, done } = nextStep(state, units)
  const tier = rank(unitCount(state, units))
  const url = destination(state, units)
  let title, desc, action
  if (done) {
    title = 'You’re a fluent builder!'
    desc = 'All seven unit checks passed. Revisit any lesson or keep your skills fresh with flashcards.'
    action = 'See progress'
  } else if (!lesson) {
    title = unit.masteryCheck.title
    desc = `Answer ${required(unit.masteryCheck)} of ${unit.masteryCheck.questions.length} questions correctly to master “${esc(unit.project.title)}”.`
    action = 'Take mastery check'
  } else if (lesson.id === units[0].chapters[0].id && !state.lastLesson && !state.read.length && !Object.keys(state.scores).length) {
    title = 'Learn <span class="ink">AI</span> by doing'
    desc = 'Train a review filter, test an AI assistant and build a working café website and app. All in your browser.'
    action = 'Try the first activity'
  } else {
    title = inline(unit.project.title)
    desc = `Lesson ${lesson.number} · ${inline(lesson.activity.title)}`
    action = lesson.id in state.scores ? 'Retry practice' : state.read.includes(lesson.id) ? 'Start practice' : 'Continue learning'
  }
  return `<section class="hero">
    <div class="hero-text">
      <a class="level" href="/#progress"><b>${tier.code}</b>${tier.name} ${icon('right', 15)}</a>
      <h1>${title}</h1>
      <p>${desc}</p>
      <div class="hero-actions">
        <a href="${url}" class="primary">${action} ${icon('arrow')}</a>
        <button class="text-btn" data-action="story">${icon('playCircle')} How it works</button>
      </div>
    </div>
  </section>`
}

function lessonRow(state, unit, c, active, saved = false) {
  const pass = passed(state, c)
  const done = state.labs.includes(c.id)
  const tried = c.id in state.scores
  const status = pass ? `Passed · ${state.scores[c.id]}/${c.quiz.length}` : tried ? 'Retry practice' : done ? 'Activity complete' : state.read.includes(c.id) ? 'Practice ready' : ''
  return `<div class="lesson-row ${active ? 'current' : ''} ${pass ? 'passed' : ''}">
    <a href="${lessonUrl(unit.number, c.number)}" ${active ? 'aria-current="step"' : ''}>
      <span class="node">${pass ? icon('check', 18) : active ? icon('play', 16) : saved ? icon('book', 17) : pad(c.number)}</span>
      <span class="lesson-info">
        <strong>${inline(c.activity.title)}</strong>
        <span class="meta">
          ${saved ? `Unit ${unit.number}<i class="dot" aria-hidden="true"></i>` : ''}
          ${icon('clock', 14)} ${c.activity.minutes} min activity<i class="dot" aria-hidden="true"></i>Up to ${maxLessonXp(c)} XP
          ${status ? `<i class="dot" aria-hidden="true"></i><b>${status}</b>` : ''}
        </span>
      </span>
    </a>${bookmark(state, c)}
  </div>`
}

function unitPanel(state, unit, next, open) {
  const count = completed(state, unit)
  const check = unit.masteryCheck
  const pass = mastered(state, unit)
  const active = !next.done && next.unit === unit
  const ready = !pass && count === unit.chapters.length
  return `<details class="panel unit" id="unit-${unit.number}" ${open ? 'open' : ''}>
    <summary>
      <span class="unit-icon u${unit.number}">${icon(unit.number === 1 ? 'spark' : unit.icon, 26)}</span>
      <span class="unit-name">
        <small class="eyebrow">Unit ${pad(unit.number)}</small>
        <strong>${inline(unit.project.title)}</strong>
      </span>
      <span class="unit-count">${pass ? `${icon('trophy', 16)} Mastered` : `${count} / ${unit.chapters.length} <span>lessons</span>`}</span>
      ${icon('down')}
    </summary>
    <p class="unit-goal">${inline(unit.project.goal)}</p>
    <div class="steps">
      ${unit.chapters.map(c => lessonRow(state, unit, c, next.lesson === c)).join('')}
      <div class="lesson-row mastery ${pass ? 'passed' : ''} ${ready && active ? 'current' : ''}">
        <a href="/#mastery/${unit.number}">
          <span class="node">${icon('trophy', 18)}</span>
          <span class="lesson-info">
            <strong>Unit mastery check</strong>
            <span class="meta">${check.questions.length} questions<i class="dot" aria-hidden="true"></i>${Math.round(check.passThreshold * 100)}% to pass
              ${check.id in state.scores ? `<i class="dot" aria-hidden="true"></i><b>Best ${state.scores[check.id]}/${check.questions.length}</b>` : ''}
            </span>
          </span>
          ${icon('right')}
        </a>
      </div>
    </div>
  </details>`
}

export function learn(state, course, expanded) {
  const { modules: units, glossary } = course
  const next = nextStep(state, units)
  const target = dailyGoal(state)
  return `${hero(state, units)}
    <a class="goal-strip" href="/#progress">
      <img src="/art/target.svg" width="22" height="22" alt="">Daily goal
      ${meter(dailyXp(state), target, 'Daily XP')} ${dailyXp(state)} / ${target} XP
    </a>
    <div class="dashboard">
      <section class="path">
        <div class="row path-heading">
          <h2>Learning path</h2>
          <span>${units.length} units <i class="dot" aria-hidden="true"></i> ${units.flatMap(u => u.chapters).length} lessons</span>
        </div>
        ${units.map(u => unitPanel(state, u, next, u === (expanded ?? next.unit))).join('')}
      </section>
      <aside class="rail">
        ${daily(state)}
        <section class="panel quick">
          ${icon('cards', 58)}
          <h2>Flashcards</h2>
          <p>Practice ${glossary.length.toLocaleString('en-US')} AI terms from your dictionary.</p>
          <a href="/#flashcards" class="text-btn">Practice now ${icon('arrow', 18)}</a>
        </section>
        <div class="offline" data-cache-status></div>
      </aside>
    </div>`
}

export function savedPage(state, units) {
  const saved = units.flatMap(u => u.chapters.filter(c => state.saved.includes(c.id)).map(c => lessonRow(state, u, c, false, true)))
  return `<section class="narrow">
    <div class="page-title"><h1>Saved lessons</h1><p>${saved.length ? `${saved.length} saved in this browser` : 'Bookmark activities to try again later.'}</p></div>
    ${saved.length ? `<div class="panel saved-list">${saved.join('')}</div>` :
      `<div class="panel empty"><span class="badge">${icon('saved', 30)}</span>
        <h2>No saved lessons yet</h2>
        <p>Tap the bookmark beside any lesson to save it here.</p>
        <a class="primary" href="/">Explore lessons ${icon('arrow')}</a></div>`}
  </section>`
}

export function notFoundPage(kind = 'page') {
  const heading = kind === 'lesson' ? 'Lesson not found' : kind === 'mastery' ? 'Unit mastery check not found' : 'That page doesn’t exist'
  const detail = kind === 'lesson' || kind === 'mastery'
    ? 'That link doesn’t match a lesson in the current course.'
    : 'Check the address or head back to the learning path.'
  return `<div class="empty">
    <p class="eyebrow">Not found</p>
    <h1>${heading}</h1>
    <p>${detail}</p>
    <a class="primary" href="/">Back to learning path ${icon('arrow')}</a>
  </div>`
}

export function reader(state, course, unit, chapter, origin) {
  const chapters = course.modules.flatMap(u => u.chapters)
  const index = chapters.indexOf(chapter)
  const best = state.scores[chapter.id]
  const terms = course.glossary.filter(t => chapter.glossaryTermIds.includes(t.id))
  const next = chapters[index + 1]
  const last = next?.moduleId !== unit.id
  const check = last && !mastered(state, unit)
  const labels = { tip: 'Tip', example: 'Example', warning: 'Watch out', myth: 'Myth buster' }
  const link = c => lessonUrl(course.modules.find(u => u.id === c.moduleId).number, c.number)
  return `<article class="narrow reader">
    <div class="reader-bar row">
      <a class="text-btn" href="${origin === 'saved' ? '/#saved' : `/#learn/${unit.number}`}">${icon('back')} ${origin === 'saved' ? 'Saved lessons' : 'Learning path'}</a>
      <div><button class="icon-btn type-btn" data-action="reading-settings" aria-label="Aa, reading settings">Aa</button>
        ${bookmark(state, chapter)}</div>
      <progress max="1" value="0" aria-label="Reading progress"></progress>
    </div>
    <div class="eyebrow">Unit ${pad(unit.number)} · Lesson ${chapter.number} · ${chapter.activity.minutes} min activity</div>
    <h1>${inline(chapter.activity.title)}</h1>
    ${workshop(state, unit, chapter)}
    <details class="guide"${state.autoNotes ? ' open' : ''}>
      <summary>${icon('book', 22)}<span><small class="eyebrow">Lesson notes · ${chapter.readMinutes} min read</small>${inline(chapter.title)}</span>${icon('down')}</summary>
      <div class="prose">
        <p class="intro">${inline(chapter.summary)}</p>
        ${visual(chapter.visual)}
        <aside class="callout analogy">
          <div class="eyebrow">${icon('bulb', 18)} Everyday analogy</div>
          <p class="callout-title">${inline(chapter.analogy.title)}</p>${blocks(chapter.analogy.body)}
        </aside>
        ${chapter.sections.map(section => {
          const note = section.callout
          return `<h2>${inline(section.heading)}</h2>${blocks(section.body)}
            ${visual(section.visual)}
            ${note ? `<aside class="callout ${note.type}">
              <div class="eyebrow">${labels[note.type]}</div><p class="callout-title">${inline(note.title)}</p>${blocks(note.body)}</aside>` : ''}`
        }).join('')}
        <h2>Key takeaways</h2>
        <ul>${chapter.keyTakeaways.map(t => `<li>${inline(t)}</li>`).join('')}</ul>
      </div>
    </details>
    <div class="prose lesson-terms">
      <div class="eyebrow">From the dictionary</div>
      <div class="tags">${terms.map(t => `<button data-term="${t.id}">${inline(t.term)} ${icon('book', 16)}</button>`).join('')}</div>
    </div>
    <div class="panel practice-cta">
      <h2>Check your understanding</h2>
      <p>Get ${required(chapter)} of ${chapter.quiz.length} right to pass.${best !== undefined ? ` Your best is ${best}/${chapter.quiz.length}.` : ''}</p>
      <div class="actions">
        <a class="outline" href="/#practice/${unit.number}/${chapter.number}">${best === undefined ? 'Start practice' : 'Practice again'} ${icon('arrow')}</a>
      </div>
    </div>
    <div class="row siblings">
      ${index ? `<a class="text-btn" href="${link(chapters[index - 1])}">${icon('back')} Previous</a>` : '<span></span>'}
      <a class="text-btn" href="${check ? `/#mastery/${unit.number}` : next ? link(next) : '/#progress'}">
        ${check ? 'Unit mastery check' : next ? 'Next lesson' : 'Progress'} ${icon('arrow')}</a>
    </div>
  </article>`
}
