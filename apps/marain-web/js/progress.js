import { icon } from './icons.js'
import { completed, mastered, milestones, nextStep, percent, rank, streak, tiers, unitCount } from './engine.js'
import { appearance, daily, inline, meter } from './ui.js'

export function progress(state, { modules: units, glossary }) {
  const count = unitCount(state, units)
  const current = rank(count)
  const next = tiers.find(t => t.units > count)
  const { unit } = nextStep(state, units)
  const ratio = next ? (count - current.units + completed(state, unit) / (unit.chapters.length + 1)) /
    (next.units - current.units) : 1
  const stats = [
    [`${count} / ${units.length}`, 'Units mastered'],
    [`${units.reduce((n, u) => n + completed(state, u), 0)} / ${units.flatMap(u => u.chapters).length}`, 'Lessons passed'],
    [state.answered ? `${percent(state.correct, state.answered)}%` : '—', `Accuracy · ${state.answered} questions`],
    [`${streak(state)} days`, `Streak · Best ${state.longest}`],
    [state.xp, `Total XP · Best combo ${state.combo}`],
    [`${state.phrases.length} / ${glossary.length}`, 'Terms mastered'],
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
        <h2>Unit mastery</h2>
        ${units.map(u => {
          const pass = mastered(state, u)
          const n = completed(state, u)
          const ready = n === u.chapters.length && !pass
          return `<a href="#${ready ? 'mastery' : 'learn'}/${u.number}" class="link-row">
            <span class="unit-icon u${u.number}">${pass ? icon('check') : u.number}</span>
            <span>${inline(u.title)}
              <small>${pass ? `Mastered · ${state.scores[u.masteryCheck.id]}/${u.masteryCheck.questions.length}` : ready ? 'Take mastery check' : `${n} / ${u.chapters.length} lessons passed`}</small>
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
        <button class="link-row" data-action="story">${icon('playCircle')} Replay introduction ${icon('right')}</button>
        <a class="link-row" href="/privacy">${icon('info')} Privacy policy ${icon('right')}</a>
      </section>
    </aside>
  </div>`
}
