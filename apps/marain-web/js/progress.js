import { projects } from './labs/index.js'
import { icon } from './icons.js'
import { completed, mastered, milestones, percent, rank, streak, tiers, unitCount } from './engine.js'
import { appearance, daily, inline, meter } from './ui.js'

export function progress(state, { modules: units, glossary }) {
  const count = unitCount(state, units)
  const current = rank(count)
  const next = tiers.find(t => t.units > count)
  const unmastered = units.filter(u => !mastered(state, u))
  const partial = next
    ? unmastered.slice(0, next.units - count).reduce((sum, u) => sum + completed(state, u) / (u.chapters.length + 1), 0)
    : 0
  const ratio = next ? (count - current.units + partial) / (next.units - current.units) : 1
  const currentStreak = streak(state)
  const total = units.flatMap(u => u.chapters).length
  const exports = Object.keys(projects).filter(id => state.labs.includes(id))
  const stats = [
    [`${count} / ${units.length}`, 'Units mastered'],
    [`${units.reduce((n, u) => n + completed(state, u), 0)} / ${total}`, 'Lessons passed'],
    [state.answered ? `${percent(state.correct, state.answered)}%` : '—', `Accuracy · ${state.answered} ${state.answered === 1 ? 'question' : 'questions'}`],
    [`${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}`, `Streak · Best ${state.longest}`],
    [state.xp.toLocaleString('en-US'), `Total XP · Best combo ${state.combo}`],
    [`${state.phrases.length.toLocaleString('en-US')} / ${glossary.length.toLocaleString('en-US')}`, 'Terms mastered'],
  ]
  return `<div class="page-title"><h1>Progress</h1></div>
  <div class="dashboard stats-page">
    <div class="stack">
      <section class="panel level-panel">
        <div class="level-title">
          <span class="badge">${current.code}</span>
          <div><div class="eyebrow">Fluency level</div><h2>${current.name}</h2></div>
        </div>
        ${meter(ratio, 1, 'Progress to next level')}
        <p>${next ? `Master ${next.units - count} more unit${next.units - count === 1 ? '' : 's'} to reach ${next.code} · ${next.name}.` :
          'You’ve passed every mastery check.'}</p>
        <div class="metrics">${stats.map(([value, label]) => `<div><strong>${value}</strong>${label}</div>`).join('')}</div>
      </section>
      <section class="panel list">
        <h2>Hands-on activities</h2>
        <p>${state.labs.length} of ${total} completed</p>
        ${meter(state.labs.length, total, 'Activities completed')}
        <h2>Unit mastery</h2>
        ${units.map(u => {
          const pass = mastered(state, u)
          const n = completed(state, u)
          const ready = n === u.chapters.length && !pass
          return `<a href="/#${ready ? 'mastery' : 'learn'}/${u.number}" class="link-row">
            <span class="unit-icon u${u.number}">${pass ? icon('check') : u.number}</span>
            <span>${inline(u.project.title)}
              <small>${u.chapters.filter(c => state.labs.includes(c.id)).length} / ${u.chapters.length} activities · ${pass ? `Mastered · ${state.scores[u.masteryCheck.id]}/${u.masteryCheck.questions.length}` : ready ? 'Take mastery check' : `${n} / ${u.chapters.length} lessons passed`}</small>
            </span>${icon('right', 18)}</a>`
        }).join('')}
      </section>
      <section class="panel list">
        <h2>Milestones</h2>
        ${milestones(state, units).map(([glyph, name, desc, value, total]) =>
          `<div class="link-row ${value >= total ? 'achieved' : ''}">
            <span class="unit-icon">${icon(glyph)}</span>
            <span>${name}<small>${desc}</small></span>
            <b>${value >= total ? 'Unlocked' : `${value} / ${total}`}</b>
          </div>`).join('')}
      </section>
    </div>
    <aside class="stack">
      ${daily(state)}
      ${exports.length ? `<section class="panel list projects">
        <h2>Your projects</h2>
        <p>Download a working copy with your latest café design.</p>
        ${exports.map(id => `<button class="link-row" data-action="download-project" value="${id}">
          ${icon('download')} Download ${projects[id]}</button>`).join('')}
      </section>` : ''}
      <section class="panel list ladder">
        <h2>Fluency ladder</h2>
        <p>Pass unit mastery checks to level up. XP tracks your practice.</p>
        ${tiers.map(t => `<div class="link-row ${t.units <= count ? 'achieved' : ''}">
          <span class="unit-icon">${t.code}</span><span>${t.name}
          <small>${t.units ? `${t.units} unit${t.units === 1 ? '' : 's'} · ` : ''}${t.skill}</small></span>
          ${t.units <= count ? icon('check', 17) : ''}</div>`).join('')}
      </section>
      <section class="panel prefs">
        <h2>Reading preferences</h2>
        ${appearance(state)}
        <a class="link-row" href="/settings">${icon('settings', 19)} All settings, goals &amp; backups ${icon('right', 18)}</a>
        <button class="link-row" data-action="story">${icon('playCircle', 19)} Replay introduction ${icon('right', 18)}</button>
        <a class="link-row" href="/privacy">${icon('info', 19)} Privacy policy ${icon('right', 18)}</a>
      </section>
    </aside>
  </div>`
}
