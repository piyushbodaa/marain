import { icon } from './icons.js'
import { esc, inline, meter } from './ui.js'
import { visual } from './visual.js'

const categories = {
  all: 'All', foundations: 'Foundations', tokens: 'Tokens',
  money: 'Money', agents: 'Agents', cli: 'CLI', building: 'Building',
}

export function deck(terms, category) {
  return terms.filter(term => category === 'all' || term.category === category)
}

export function phrasebook(state, terms, view, cards) {
  return `<section class="book-page narrow">
    <div class="page-title">
      <h1>Phrasebook</h1>
      <p>${state.phrases.length} of ${terms.length} terms mastered</p>
      ${icon('cards', 56)}
    </div>
    <div class="choices mode">
      <a href="#phrasebook" ${!cards ? 'aria-current="page"' : ''}>${icon('book', 18)} Browse</a>
      <a href="#flashcards" ${cards ? 'aria-current="page"' : ''}>${icon('cards', 18)} Flashcards</a>
    </div>
    <div class="tags categories" role="group" aria-label="Topic">
      ${Object.entries(categories).map(([key, name]) => `<button data-topic="${key}" aria-pressed="${view.category === key}">${name}</button>`).join('')}
    </div>
    ${cards ? `<div id="deck">${flashcard(state, terms, view)}</div>` :
      `<label class="search">${icon('search', 21)}
        <input type="search" aria-label="Search phrasebook" placeholder="Search terms and definitions" value="${esc(view.query)}"></label>
        <div id="terms">${browse(state, terms, view)}</div>`}
  </section>`
}

export function definition(term) {
  return `<div class="definition">
    ${visual(term.visual)}
    <span><b>Everyday analogy</b>${inline(term.analogy)}</span>
    <span><b>In practice</b>${inline(term.example)}</span></div>`
}

export function browse(state, terms, view) {
  const query = view.query.toLowerCase().trim()
  const matches = deck(terms, view.category).filter(t =>
    [t.term, t.shortDef, t.analogy, t.example].some(field => field.toLowerCase().includes(query)))
    .sort((a, b) => a.term.localeCompare(b.term, 'en'))
  if (!matches.length) return `<div class="empty"><h2>No matching terms</h2>
    <button class="outline" data-action="clear">Reset filters</button></div>`
  return `<p class="muted" role="status">${matches.length} ${matches.length === 1 ? 'term' : 'terms'}</p>` +
    matches.map(t => `<details class="panel term" id="term-${esc(t.id)}"><summary><span>
      <strong>${inline(t.term)} ${state.phrases.includes(t.id) ? '<small>Mastered</small>' : ''}</strong>
      <span class="term-description">${inline(t.shortDef)}</span></span>
      <span class="term-preview" aria-hidden="true">
        <img loading="lazy" width="112" height="56" src="/media/${encodeURIComponent(t.visual.id)}.webp" alt="">
        ${t.visual.seconds ? icon('play', 18) : ''}
      </span>${icon('down')}</summary>
      ${definition(t)}</details>`).join('')
}

export function flashcard(state, terms, view) {
  const list = deck(terms, view.category)
  const mastered = list.filter(t => state.phrases.includes(t.id)).length
  const t = list[view.index]
  const known = state.phrases.includes(t.id)
  return `<div class="row card-count">
    <span>Card ${view.index + 1} of ${list.length}</span><b>${mastered} / ${list.length} mastered</b>
    </div>
    ${meter(mastered, list.length, 'Terms mastered')}
    <div class="panel flip ${view.flipped ? 'reverse' : ''}">
      <span class="eyebrow">${categories[t.category]} ${known ? ' · Mastered' : ''}</span>
      <strong id="card-term">${inline(t.term)}</strong>
      ${view.flipped ? `<span>${inline(t.shortDef)}</span>${definition(t)}` : ''}
      <button class="text-btn" data-action="flip" aria-pressed="${view.flipped}" aria-describedby="card-term">
        ${icon('rotate', 17)} Tap to flip${view.flipped ? ' back' : ''}</button>
    </div>
    <div class="actions flash-actions">
      <button class="outline" data-action="review">Review again</button>
      <button class="primary" data-action="known">${known ? 'Next card' : 'Got it · +5 XP'} ${icon('arrow', 18)}</button>
    </div>`
}
