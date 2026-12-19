import { icon } from '../icons.js'
import { esc, inline } from '../ui.js'
import { foundations } from './foundations.js'
import { prompts } from './prompts.js'
import { budget } from './budget.js'
import { agents } from './agents.js'
import { siteDefaults, websites } from './website.js'
import { counters } from './counter.js'

export const labs = { ...foundations, ...prompts, ...budget, ...agents, ...websites, ...counters }

export function startLab(id, site) {
  return labs[id].initial?.(siteDefaults(site)) ?? {}
}

export function workshop(state, unit, chapter) {
  const { id, activity } = chapter
  const lab = labs[id]
  const s = startLab(id, state.site)
  const done = state.labs.includes(id)
  const glyph = unit.number === 1 ? 'spark' : unit.icon
  return `<p class="task">${inline(activity.task)}</p>
    <section class="panel workshop" aria-labelledby="lab-name">
      <div class="lab-header">
        <h2 id="lab-name"><span class="unit-icon u${unit.number}">${icon(glyph, 21)}</span>${esc(lab.title)}</h2>
        <button type="button" data-hint aria-expanded="false" aria-controls="hint" class="text-btn">${icon('bulb', 18)} Hint</button>
      </div>
      <p id="hint" hidden>${inline(activity.hint)}</p>
      <div data-work>${lab.view(s)}</div>
      <div data-live aria-live="polite">${lab.output?.(s) ?? ''}</div>
      <div class="lab-footer">
        <button type="button" data-run class="primary">${esc(lab.label)} ${icon('arrow', 18)}</button>
        <button type="button" data-reset class="text-btn">${icon('rotate', 17)} Reset</button>
        <span class="lab-credit">${done ? '✓ Activity complete' : state.read.includes(id) ? '' : '+10 XP'}</span>
      </div>
      <div data-result tabindex="-1" hidden></div>
    </section>`
}

// These two exports only depend on the saved café design, so they can be
// regenerated on the progress page without retaining other exercise inputs.
export const projects = {
  'ch-6-4': 'Café website',
  'ch-7-4': 'Order counter',
}

export function downloadProject(state, id) {
  if (!Object.hasOwn(projects, id) || !state.labs.includes(id)) return
  download(labs[id].download(startLab(id, state.site)))
}

function download({ name, text }) {
  const type = name.endsWith('.html') ? 'text/html' : 'text/plain'
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

// Bind after rendering so the same markup can also be pre-rendered in Node.
export function bindWorkshop(root, unit, chapter, site, complete) {
  const { id, activity } = chapter
  const lab = labs[id]
  let s = startLab(id, site)
  const find = selector => root.querySelector(selector)
  const work = find('[data-work]')
  const live = find('[data-live]')
  const result = find('[data-result]')
  function update() {
    result.hidden = true
    result.replaceChildren()
    if (lab.output) live.innerHTML = lab.output(s)
  }
  function feedback(error, checked) {
    const report = checked && lab.report ? lab.report(s) : ''
    let message
    if (error) {
      message = `<div class="lab-error">${icon('info', 20)}<p>${inline(error)}</p></div>`
    } else {
      const xp = complete(lab.project?.(s))
      find('.lab-credit').textContent = '✓ Activity complete'
      const file = lab.download?.(s)
      message = `<div class="lab-success">
        <h3>${icon('check', 21)} Activity complete${xp ? ` · +${xp} XP` : ''}</h3>
        <p>${inline(activity.takeaway)}</p>
        <details class="recap">
          <summary>${icon('down', 16)} Review the key ideas</summary>
          <ul>${chapter.keyTakeaways.map(text => `<li>${inline(text)}</li>`).join('')}</ul>
        </details>
        <div class="actions">
          ${file ? `<button type="button" class="primary" data-download>Download ${esc(file.name)}</button>` : ''}
          <a href="/#practice/${unit.number}/${chapter.number}" class="${file ? 'outline' : 'primary'}">Start practice ${icon('arrow', 17)}</a>
        </div>
        <details><summary>${icon('down', 16)} Take it further</summary><p>${inline(activity.extension)}</p></details>
      </div>`
    }
    result.innerHTML = report + message
    result.hidden = false
    result.focus({ preventScroll: true })
    result.scrollIntoView({ block: result.offsetHeight > window.innerHeight - 180 ? 'start' : 'nearest' })
  }
  function change(key, value, trigger) {
    const error = lab.act?.(s, key, value)
    work.innerHTML = lab.view(s)
    update()
    if (error) return feedback(error, false)
    // Keep keyboard users on the changed control even when its preview redraws.
    const control = key === lab.enter ? find('[data-field]') :
      [...root.querySelectorAll('[data-do],[data-pick],[data-toggle]')].find(el =>
        !el.disabled && el.value === value && el.dataset.do === trigger.dataset.do &&
        el.dataset.pick === trigger.dataset.pick && el.dataset.toggle === trigger.dataset.toggle)
    const next = control ?? find('[data-work] button:not(:disabled)') ?? find('[data-run]')
    next.focus({ preventScroll: true })
    if (next.getBoundingClientRect().bottom > window.innerHeight - 75) next.scrollIntoView({ block: 'nearest' })
  }

  root.addEventListener('input', e => {
    const key = e.target.dataset.field
    if (!key) return
    s[key] = e.target.value
    if (key === 'probe') find('[data-probe]').innerHTML = lab.explore(s)
    else update()
  })
  root.addEventListener('keydown', e => {
    if (lab.enter && e.target.dataset.field && e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      change(lab.enter, '', e.target)
    }
  })
  root.addEventListener('click', e => {
    const button = e.target.closest('button')
    if (!button) return
    const data = button.dataset
    if ('hint' in data) {
      const hint = find('#hint')
      hint.hidden = !hint.hidden
      button.setAttribute('aria-expanded', String(!hint.hidden))
    } else if ('download' in data) {
      download(lab.download(s))
    } else if ('reset' in data) {
      s = startLab(id, site)
      work.innerHTML = lab.view(s)
      update()
      find('input, textarea, [data-work] button:not(:disabled)')?.focus()
    } else if ('run' in data) {
      feedback(lab.check(s), true)
    } else if (data.pick || data.toggle || data.do) {
      if (data.pick) s[data.pick] = button.value
      if (data.toggle) s[data.toggle] = !s[data.toggle]
      change(data.pick || data.toggle || data.do, button.value, button)
    }
  })
}
