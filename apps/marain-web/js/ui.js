import { icon } from './icons.js'
import { dailyXp, goal, streak, today } from './engine.js'

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

// Only the curriculum's small Markdown subset is supported. Never inject HTML from prose.
export function inline(text) {
  return esc(text).replace(/`([^`]+)`|\*\*(.+?)\*\*|\*(?!\s)(.+?)(?<!\s)\*/g,
    (_, code, bold, italic) => code ? `<code>${code}</code>` :
      bold ? `<strong>${inlineCode(bold)}</strong>` : `<em>${inlineCode(italic)}</em>`)
}
const inlineCode = text => text.replace(/`([^`]+)`/g, '<code>$1</code>')

export function blocks(text) {
  return text.split(/```[^\n]*\n([\s\S]*?)```/).map((part, i) => i % 2
    ? `<pre><code>${esc(part.trimEnd())}</code></pre>`
    : part.trim().split(/\n\s*\n/).filter(Boolean).map(p => `<p>${inline(p).replaceAll('\n', '<br>')}</p>`).join('')
  ).join('')
}

export const pad = n => String(n).padStart(2, '0')
export const meter = (value, max, name) =>
  `<progress aria-label="${esc(name)}" value="${Math.min(value, max)}" max="${max}"></progress>`

export function bookmark(state, chapter) {
  const saved = state.saved.includes(chapter.id)
  const title = saved ? 'Remove from saved' : 'Save lesson'
  return `<button class="icon-btn bookmark" data-save="${chapter.id}" aria-pressed="${saved}"
    aria-label="${title} · ${esc(chapter.title)}" title="${title}">${icon('saved', 19)}</button>`
}

export function header(state, page) {
  const nav = [
    ['learn', 'path', 'Learn'], ['dictionary', 'book', 'Dictionary'],
    ['saved', 'saved', 'Saved'], ['progress', 'progress', 'Progress'],
  ]
  return `<div class="wrap head-inner">
    <a class="brand" href="/#learn" aria-label="Marain home"><img src="/art/marain.svg" width="38" height="38" alt="">Marain</a>
    <nav aria-label="Main">${nav.map(([route, glyph, label]) => `
      <a href="${route === 'dictionary' ? '/dictionary' : '/#' + route}" ${page === route ? 'aria-current="page"' : ''}>${icon(glyph)}${label}</a>`).join('')}
    </nav>
    <div class="head-actions">
      <a class="stats" href="/#progress">
        <span title="Day streak">${icon('fire', 23)}${streak(state)}<span class="sr-only"> day streak</span></span>
        <span title="Total practice XP">${icon('bolt', 22)}${state.xp} XP</span>
      </a>
      <button class="icon-btn" data-action="settings" title="Settings" aria-label="Settings">${icon('settings', 23)}</button>
    </div>
  </div>`
}

export function daily(state) {
  const day = today()
  const monday = day - ((day + 3) % 7)
  const xp = dailyXp(state)
  return `<section class="panel daily">
    <div class="row">
      <h2><img width="32" height="32" alt="" src="/art/target.svg">Daily goal</h2>
      <span class="goal-xp"><b>${xp}</b> / ${goal} XP</span>
    </div>
    ${meter(xp, goal, 'Daily XP')}
    <div class="week" aria-label="Practice this week">
      ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((weekday, i) => {
        const date = monday + i
        const active = date in state.activity
        return `<div class="day ${date === day ? 'today' : ''} ${active ? 'active' : ''}"
          ${date === day ? 'aria-current="date"' : ''} title="${weekday} · ${dailyXp(state, date)} XP">
          <span>${weekday}</span><span class="day-dot">${active ? icon('check', 17) : ''}</span>
          <span class="sr-only">${dailyXp(state, date)} XP</span></div>`
      }).join('')}
    </div>
  </section>`
}

export function appearance(state) {
  const options = (key, items) => `<div class="choices">${items.map(([value, label]) =>
    `<button data-pref="${key}" value="${value}" aria-pressed="${state[key] === value}">${label}</button>`).join('')}</div>`
  return `<fieldset><legend>Theme</legend>
    ${options('theme', [['light','Light'],['sepia','Warm sepia'],['dark','Dark']])}</fieldset>
    <fieldset><legend>Reading size</legend>
    ${options('size', [['small','Small'],['medium','Standard'],['large','Large']])}</fieldset>`
}

export function settings(state) {
  return `<h2 id="dialog-title">Settings</h2>${appearance(state)}
    <div class="local-note">
      <strong data-cache-status>Local progress</strong>
      <p>Lessons, scores, and saved items stay in this browser. Clearing site data erases them. Progress is separate from the Android app.</p>
    </div>
    <button class="link-row" data-action="story">${icon('playCircle')} How Marain works ${icon('right')}</button>
    <a class="link-row" href="/privacy">${icon('info')} Privacy policy ${icon('right')}</a>`
}

export function story(i) {
  const [glyph, title, desc] = [
    ['book', 'Get to know AI', 'Start with everyday comparisons. In your first five minutes, you’ll learn how AI spots patterns, picks words, and powers the apps you use.'],
    ['trophy', 'Put it to the test', 'Try three questions after each lesson. Get two right to pass. Each unit ends with four questions. Get three right to master that unit and move toward C2.'],
    ['cards', 'Build a daily habit', 'Look up unfamiliar words in the dictionary and flip through flashcards. Earn 50 XP a day by reading, practicing, and learning new terms. Come back tomorrow to keep your streak going.'],
  ][i]
  return `<div class="story">
    <span class="badge">${icon(glyph, 32)}</span><p class="eyebrow">How it works · ${i + 1} / 3</p>
    <h2 id="dialog-title">${title}</h2><p>${desc}</p>
    <div class="row">
      <button class="text-btn" data-action="${i ? 'story-back' : 'dismiss'}">${i ? 'Back' : 'Skip'}</button>
      <button class="primary" data-action="${i === 2 ? 'begin' : 'story-next'}">${i === 2 ? 'Let’s go' : 'Next'} ${icon('arrow')}</button>
    </div></div>`
}
