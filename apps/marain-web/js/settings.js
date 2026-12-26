import { icon } from './icons.js'
import { blank, completed, dailyGoal, dailyGoals, dailyXp, rank, streak, unitCount } from './engine.js'
import { projects } from './labs/index.js'
import { siteDefaults } from './labs/website.js'
import { appearance, esc } from './ui.js'

const goalLabels = {
  25: ['25 XP', 'Casual'],
  50: ['50 XP', 'Standard'],
  75: ['75 XP', 'Steady'],
  100: ['100 XP', 'Intensive'],
}

export function sanitizeState(data, units, terms) {
  const fresh = blank()
  if (!data || typeof data !== 'object') return fresh
  const chapters = units.flatMap(u => u.chapters)
  const allowedChapters = new Set(chapters.map(c => c.id))
  const allowedMastery = new Set(units.map(u => u.masteryCheck.id))
  const allowedScores = new Set([...allowedChapters, ...allowedMastery])
  fresh.site = siteDefaults(data.site && typeof data.site === 'object' ? data.site : {})
  for (const field of ['read', 'labs', 'saved', 'phrases']) {
    const allowed = field === 'phrases' ? terms : chapters
    fresh[field] = Array.isArray(data[field])
      ? allowed.filter(item => data[field].includes(item.id)).map(t => t.id)
      : []
  }
  for (const field of ['xp', 'bestDay', 'streak', 'longest', 'answered', 'correct', 'combo', 'lastDay']) {
    const value = data[field]
    if (Number.isSafeInteger(value) && (field === 'lastDay' || value >= 0)) fresh[field] = value
  }
  if (fresh.correct > fresh.answered) fresh.correct = fresh.answered
  if (data.activity && typeof data.activity === 'object') {
    for (const [key, value] of Object.entries(data.activity)) {
      if (/^-?\d+$/.test(key) && Number.isSafeInteger(value) && value >= 0) fresh.activity[key] = value
    }
  }
  if (data.scores && typeof data.scores === 'object') {
    for (const [key, value] of Object.entries(data.scores)) {
      if (allowedScores.has(key) && Number.isSafeInteger(value) && value >= 0) fresh.scores[key] = value
    }
  }
  if (['system', 'light', 'sepia', 'dark'].includes(data.theme)) fresh.theme = data.theme
  if (['small', 'medium', 'large'].includes(data.size)) fresh.size = data.size
  if (dailyGoals.includes(data.goal)) fresh.goal = data.goal
  if (['system', 'reduced'].includes(data.motion)) fresh.motion = data.motion
  if (typeof data.autoNotes === 'boolean') fresh.autoNotes = data.autoNotes
  if (['starter', 'all'].includes(data.quizMode)) fresh.quizMode = data.quizMode
  if (typeof data.lastLesson === 'string' && allowedChapters.has(data.lastLesson)) {
    fresh.lastLesson = data.lastLesson
  }
  return fresh
}

export function buildBackup(state, dictionaryQuiz = {}) {
  return {
    app: 'marain',
    version: 1,
    exportedAt: new Date().toISOString(),
    progress: state,
    dictionaryQuiz: {
      all: Array.isArray(dictionaryQuiz.all) ? dictionaryQuiz.all : [],
      starter: Array.isArray(dictionaryQuiz.starter) ? dictionaryQuiz.starter : [],
    },
  }
}

export function parseBackup(text, units, terms) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That file is not valid JSON. Choose a backup exported from Marain.' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'That file does not look like a Marain backup.' }
  }
  const hasEnvelope = parsed.app === 'marain' && parsed.progress && typeof parsed.progress === 'object'
  const looksRaw = !parsed.app && (Array.isArray(parsed.read) || Array.isArray(parsed.labs) || typeof parsed.xp === 'number')
  if (!hasEnvelope && !looksRaw) {
    return { ok: false, error: 'That JSON file is not a recognized Marain progress backup.' }
  }
  const rawProgress = hasEnvelope ? parsed.progress : parsed
  const state = sanitizeState(rawProgress, units, terms)
  const termIds = new Set(terms.map(t => t.id))
  const rawQuiz = hasEnvelope && parsed.dictionaryQuiz && typeof parsed.dictionaryQuiz === 'object'
    ? parsed.dictionaryQuiz
    : {}
  const filterTerms = list => Array.isArray(list) ? [...new Set(list.filter(id => typeof id === 'string' && termIds.has(id)))] : []
  return {
    ok: true,
    state,
    dictionaryQuiz: {
      all: filterTerms(rawQuiz.all),
      starter: filterTerms(rawQuiz.starter),
    },
  }
}

export function resetProgressState(state) {
  const fresh = blank()
  fresh.theme = state.theme
  fresh.size = state.size
  fresh.goal = state.goal
  fresh.motion = state.motion
  fresh.autoNotes = state.autoNotes
  fresh.quizMode = state.quizMode
  return fresh
}

function toggleRow({ pref, title, desc, checked }) {
  return `<div class="setting-toggle">
    <div>
      <strong>${esc(title)}</strong>
      <small>${esc(desc)}</small>
    </div>
    <button type="button" class="switch" role="switch" data-toggle-pref="${esc(pref)}" aria-checked="${Boolean(checked)}" aria-label="${esc(title)}">
      <span class="switch-thumb" aria-hidden="true"></span>
    </button>
  </div>`
}

export function readingDialog(state) {
  return `<h2 id="dialog-title">Reading settings</h2>
    ${appearance(state)}
    <div class="settings-toggles compact">
      ${toggleRow({
        pref: 'motion',
        title: 'Reduce motion',
        desc: 'Disable interface transitions and smooth scrolling.',
        checked: state.motion === 'reduced',
      })}
      ${toggleRow({
        pref: 'autoNotes',
        title: 'Auto-open lesson notes',
        desc: 'Expand the full chapter notes when you open a lesson.',
        checked: state.autoNotes,
      })}
    </div>
    <a class="link-row" href="/settings">${icon('settings', 19)} All settings, goals &amp; backups ${icon('right', 18)}</a>`
}

export function settingsPage(state, { modules: units, glossary }, ui = {}) {
  const totalLessons = units.flatMap(u => u.chapters).length
  const lessonsPassed = units.reduce((n, u) => n + completed(state, u), 0)
  const unitsMastered = unitCount(state, units)
  const currentRank = rank(unitsMastered)
  const currentGoal = dailyGoal(state)
  const todayXp = dailyXp(state)
  const currentStreak = streak(state)
  const site = siteDefaults(state.site)
  const defaults = siteDefaults({})
  const customSite = site.name !== defaults.name || site.headline !== defaults.headline || site.color !== defaults.color
  const exports = Object.keys(projects).filter(id => state.labs.includes(id))
  const hasProgress = Boolean(
    state.xp || state.read.length || state.labs.length || state.saved.length ||
    state.phrases.length || Object.keys(state.scores).length || customSite
  )

  return `<section class="settings-page narrow">
    <div class="page-title">
      <h1>Settings</h1>
      <p>Customize reading comfort, daily study goals, local backups, and offline storage in this browser.</p>
    </div>

    <div class="stack settings-stack">
      <section class="panel settings-section" aria-labelledby="set-appearance">
        <div class="section-head">
          <h2 id="set-appearance">Appearance &amp; reading</h2>
          <p>Changes apply immediately across lessons, dictionary entries, and flashcards.</p>
        </div>
        ${appearance(state)}
        <div class="reading-preview" aria-label="Reading style preview">
          <span class="eyebrow">Live preview</span>
          <p>A language model predicts the next <code>token</code> using the context you give it—clearer inputs lead to steadier answers.</p>
        </div>
        <div class="settings-toggles">
          ${toggleRow({
            pref: 'motion',
            title: 'Reduce motion',
            desc: 'Turn off interface animations and smooth scrolling.',
            checked: state.motion === 'reduced',
          })}
          ${toggleRow({
            pref: 'autoNotes',
            title: 'Open lesson notes automatically',
            desc: 'Start each lesson with the full reading guide expanded below the activity.',
            checked: state.autoNotes,
          })}
        </div>
      </section>

      <section class="panel settings-section" aria-labelledby="set-learning">
        <div class="section-head">
          <h2 id="set-learning">Learning preferences</h2>
          <p>Tailor your daily pace and default study tools.</p>
        </div>
        <fieldset>
          <legend>Daily XP goal</legend>
          <div class="choices goal-choices">${dailyGoals.map(value => {
            const [xpText, label] = goalLabels[value]
            return `<button type="button" data-pref="goal" value="${value}" aria-pressed="${currentGoal === value}">
              <span><b>${xpText}</b><small>${label}</small></span></button>`
          }).join('')}</div>
          <p class="field-hint">Today’s progress: <strong>${todayXp} / ${currentGoal} XP</strong>. You can adjust this anytime without losing your streak.</p>
        </fieldset>
        <fieldset>
          <legend>Default dictionary quiz</legend>
          <div class="choices">
            <button type="button" data-pref="quizMode" value="starter" aria-pressed="${state.quizMode !== 'all'}">Start here (core terms)</button>
            <button type="button" data-pref="quizMode" value="all" aria-pressed="${state.quizMode === 'all'}">All ${glossary.length.toLocaleString('en-US')} terms</button>
          </div>
          <p class="field-hint">Controls which vocabulary pool loads first when you open the AI dictionary.</p>
        </fieldset>
        <div class="site-card">
          <div class="site-card-info">
            <span class="eyebrow">Café project design · Units 6 &amp; 7</span>
            <strong>${esc(site.name)}</strong>
            <p>${esc(site.headline)} · Palette: ${esc(site.color)}</p>
          </div>
          <div class="site-card-actions">
            ${exports.map(id => `<button type="button" class="outline compact-btn" data-action="download-project" value="${id}">${icon('download', 17)} ${esc(projects[id])}</button>`).join('')}
            ${customSite ? `<button type="button" class="text-btn" data-action="reset-site">Reset to default</button>` : ''}
          </div>
        </div>
      </section>

      <section class="panel settings-section" aria-labelledby="set-data">
        <div class="section-head">
          <h2 id="set-data">Progress, backup &amp; restore</h2>
          <p>Your progress stays strictly in this browser—no account or cloud sync. Export a backup file to save a copy or move to another device.</p>
        </div>
        <div class="metrics settings-metrics">
          <div><strong>${currentRank.code} · ${state.xp.toLocaleString('en-US')} XP</strong>${currentStreak} ${currentStreak === 1 ? 'day' : 'days'} streak</div>
          <div><strong>${lessonsPassed} / ${totalLessons}</strong>Lessons passed</div>
          <div><strong>${state.labs.length} / ${totalLessons}</strong>Activities done</div>
          <div><strong>${state.phrases.length.toLocaleString('en-US')}</strong>Terms mastered · ${state.saved.length} saved</div>
        </div>
        <div class="actions settings-actions">
          <button type="button" class="primary" data-action="export-backup">${icon('download', 18)} Export backup (.json)</button>
          <button type="button" class="outline" data-action="import-backup">${icon('upload', 18)} Import backup (.json)</button>
          <input type="file" id="import-backup" accept="application/json,.json" hidden tabindex="-1">
        </div>
        <div id="backup-status" class="status-note" role="status" aria-live="polite"${ui.backupMessage ? '' : ' hidden'}>
          ${ui.backupMessage ? esc(ui.backupMessage) : ''}
        </div>
      </section>

      <section class="panel settings-section" aria-labelledby="set-offline">
        <div class="section-head">
          <h2 id="set-offline">Offline &amp; browser storage</h2>
          <p>Marain caches the course shell, fonts, and any lesson demos you view so you can keep studying offline.</p>
        </div>
        <div class="local-note offline-box">
          <strong data-cache-status>Progress stays in this browser</strong>
          <p id="storage-details">Checking local offline cache…</p>
        </div>
        <div class="settings-list">
          <button type="button" class="link-row" data-action="check-update">
            ${icon('refresh', 19)}
            <span>Check for app updates<small>Verify whether a newer version of Marain is ready to install.</small></span>
            ${icon('right', 18)}
          </button>
          <button type="button" class="link-row" data-action="clear-media">
            ${icon('trash', 19)}
            <span>Clear cached lesson media<small>Frees space from viewed screenshots and recordings without touching your progress.</small></span>
            ${icon('right', 18)}
          </button>
        </div>
      </section>

      <section class="panel settings-section danger-section" aria-labelledby="set-reset">
        <div class="section-head">
          <h2 id="set-reset">Reset local data</h2>
          <p>Clear specific pieces of browser data or start the course fresh. Reading preferences stay intact.</p>
        </div>
        <div class="settings-list">
          <button type="button" class="link-row" data-action="clear-saved" ${state.saved.length ? '' : 'disabled'}>
            ${icon('saved', 19)}
            <span>Clear saved lessons<small>${state.saved.length ? `Remove ${state.saved.length} bookmarked ${state.saved.length === 1 ? 'lesson' : 'lessons'} from Saved.` : 'No saved lessons to clear.'}</small></span>
            <b>${state.saved.length ? 'Clear' : 'Empty'}</b>
          </button>
          <button type="button" class="link-row" data-action="reset-quiz-history">
            ${icon('rotate', 19)}
            <span>Reset dictionary quiz history<small>Start a fresh rotation across all ${glossary.length.toLocaleString('en-US')} vocabulary questions without losing XP.</small></span>
            <b>Reset</b>
          </button>
          <button type="button" class="link-row danger-row" data-action="prompt-reset" ${hasProgress ? '' : 'disabled'}>
            ${icon('trash', 19)}
            <span>Reset all learning progress<small>${hasProgress ? 'Erase lessons, activities, XP, streaks, bookmarks, mastered terms, and café design.' : 'No learning progress recorded yet.'}</small></span>
            <b>${hasProgress ? 'Reset' : 'Clean'}</b>
          </button>
        </div>
        ${ui.confirmReset ? `<div class="confirm-box" role="alertdialog" aria-labelledby="confirm-reset-title">
          <strong id="confirm-reset-title">Reset all progress in this browser?</strong>
          <p>This removes your XP, streaks, completed activities, scores, bookmarks, mastered terms, and café design. Export a backup above first if you want a copy.</p>
          <div class="actions">
            <button type="button" class="outline compact-btn" data-action="cancel-reset">Cancel</button>
            <button type="button" class="danger-btn" data-action="confirm-reset">Yes, erase progress</button>
          </div>
        </div>` : ''}
      </section>

      <section class="panel list settings-section" aria-labelledby="set-about">
        <div class="section-head">
          <h2 id="set-about">About Marain</h2>
          <p>${units.length} fluency units · ${totalLessons} hands-on browser activities · ${glossary.length.toLocaleString('en-US')} AI terms · MIT open source</p>
        </div>
        <button type="button" class="link-row" data-action="story">${icon('playCircle', 19)} How Marain works ${icon('right', 18)}</button>
        <a class="link-row" href="/resources">${icon('compass', 19)} Curated AI resources ${icon('right', 18)}</a>
        <a class="link-row" href="https://github.com/piyushbodaa/marain" target="_blank" rel="noopener noreferrer">${icon('smartphone', 19)} Android &amp; desktop apps (GitHub) ${icon('external', 16)}</a>
        <a class="link-row" href="/privacy">${icon('info', 19)} Privacy policy ${icon('right', 18)}</a>
        <a class="link-row" href="https://github.com/piyushbodaa/marain/issues" target="_blank" rel="noopener noreferrer">${icon('bulb', 19)} Report an issue or suggest a feature ${icon('external', 16)}</a>
      </section>
    </div>
  </section>`
}
