import { esc, inline } from '../ui.js'

// Only curriculum labels and markup produced by these helpers are trusted.
// Render editable values as text, including in the live previews.
export const action = (key, label, value = '', disabled = false) =>
  `<button type="button" class="lab-btn" data-do="${key}" value="${esc(value)}" ${disabled ? 'disabled' : ''}>${esc(label)}</button>`

export const group = (label, body) =>
  `<div class="lab-group"><strong>${inline(label)}</strong><div class="lab-buttons">${body}</div></div>`

export function choose(s, key, label, options) {
  return group(label, `<div class="lab-options" role="group" aria-label="${esc(label)}">${options.map(option =>
    `<button type="button" class="lab-btn" data-pick="${key}" value="${esc(option)}" aria-pressed="${s[key] === option}">${esc(option)}</button>`
  ).join('')}</div>`)
}

export function toggle(s, key, label) {
  return `<button type="button" class="lab-btn lab-toggle" data-toggle="${key}" aria-pressed="${!!s[key]}">
    <span aria-hidden="true">${s[key] ? '✓' : '+'}</span>${inline(label)}</button>`
}

export const field = (s, key, label, limit = 80, multi = false) =>
  `<label class="lab-field">${esc(label)}${multi
    ? `<textarea data-field="${key}" rows="3" maxlength="${limit}">${esc(s[key])}</textarea>`
    : `<input data-field="${key}" maxlength="${limit}" value="${esc(s[key])}" autocomplete="off" autocapitalize="off">`}</label>`

export const box = (label, html) =>
  `<div class="lab-box"><b>${esc(label)}</b><div>${html}</div></div>`

export const note = text => `<p class="lab-note">${inline(text)}</p>`

export const list = lines => `<div class="lab-list">${lines.join('')}</div>`

// Each row is an independent decision, with feedback for the first mismatch.
export function sortRows(title, label, options, rows, renderOutput) {
  return {
    title, label,
    view: s => list(rows.map(([text], i) => choose(s, 'row' + i, text, options))),
    output: renderOutput,
    check(s) {
      for (const [i, [text, answer, tip]] of rows.entries()) {
        if (!s['row' + i]) return `Choose a setting for “${text}”.`
        if (s['row' + i] !== answer) return tip
      }
    },
  }
}

// Evaluate the consequences of the current selection, including extra items.
export function kit(title, label, items, output) {
  return {
    title, label,
    view: s => `<div class="lab-buttons">${items.map(([key, name]) => toggle(s, key, name)).join('')}</div>`,
    output,
    check: s => items.find(([key, , wanted]) => !!s[key] !== wanted)?.[3],
  }
}
