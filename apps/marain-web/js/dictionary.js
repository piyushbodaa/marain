import { quizView, wordQuiz } from './word-quiz.js'
import { icon } from './icons.js'
import { esc, inline, meter } from './ui.js'
import { visual } from './visual.js'

const categories = {
  all: 'All', starter: 'Start here', foundations: 'Foundations', tokens: 'Chat', training: 'Training', media: 'Media', safety: 'Trust & safety',
  money: 'Cost & hardware', agents: 'Agents', cli: 'CLI', building: 'Building', theory: 'AI theory', data: 'Data', language: 'Language', robotics: 'Robotics',
}

const collator = new Intl.Collator('en', { sensitivity: 'base' })
const sortKey = term => term.replace(/^[^a-z0-9]+/i, '')

export function deck(terms, category) {
  if (category === 'starter') return terms.filter(t => Boolean(t.example))
  return terms.filter(term => category === 'all' || term.category === category)
}

export function dictionary(state, terms, view, cards, quiz, { lazy = false } = {}) {
  return `<section class="book-page narrow">
    <div class="page-title">
      <h1>${cards ? 'Flashcards' : 'AI dictionary'}</h1>
      ${cards ? `<p data-mastered-count>${state.phrases.length.toLocaleString('en-US')} of ${terms.length.toLocaleString('en-US')} terms mastered</p>` :
        `<p>Explore ${terms.length.toLocaleString('en-US')} words and phrases used in AI. Try five quick questions or
          <button class="jump-words" data-action="words">skip to the A–Z list</button> and select a term for its meaning.</p>`}
    </div>
    ${cards ? '<a class="text-btn" href="/dictionary" data-keep-filter>← Back to dictionary</a>' :
      `<section id="word-quiz" aria-label="AI vocabulary quiz">${quizView(quiz ?? wordQuiz(terms))}</section>
      <div class="row word-tools"><h2 tabindex="-1" id="words">Browse A–Z</h2>
        <a href="/#flashcards" class="text-btn" data-keep-filter>${icon('cards', 19)} Flashcards</a></div>`}
    <div class="tags categories" role="group" aria-label="Topic">
      ${Object.entries(categories).map(([key, name]) => `<button data-topic="${key}" aria-pressed="${view.category === key}">${name}</button>`).join('')}
    </div>
    ${cards ? `<div id="deck">${flashcard(state, terms, view)}</div>` :
      `<label class="search">${icon('search', 21)}
        <input type="search" data-search="dictionary" aria-label="Search dictionary" placeholder="Search terms and definitions" value="${esc(view.query)}"></label>
        <div id="terms">${browse(state, terms, view, { lazy })}</div>`}
  </section>`
}

export function definition(term) {
  if (term.source) {
    const textbook = term.source === 'aima'
    const url = textbook ? 'https://github.com/aimacode/aima-glossary/blob/76552b30ec697cabef1ee64d72074ccff168d932/glossary.md#' +
      term.term.toLowerCase().replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-') : 'https://www.wikidata.org/wiki/' + term.source
    return `<a class="capture-source" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${textbook ? 'AIMA glossary' : 'Wikidata'} ↗</a>`
  }
  if (!term.example) return ''
  return `<div class="definition">
    ${visual(term.visual)}
    ${term.analogy ? `<span><b>Everyday analogy</b>${inline(term.analogy)}</span>` : ''}
    <span><b>In practice</b>${inline(term.example)}</span></div>`
}

export function termBody(term) {
  return `<p>${inline(term.shortDef)}</p>${definition(term)}`
}

export function browse(state, terms, view, { lazy = false } = {}) {
  const normalise = text => text.toLowerCase().replace(/[-– ]/g, '')
  const query = normalise(view.query.trim())
  const matches = deck(terms, view.category).filter(t =>
    !query || [t.term, t.shortDef, t.analogy, t.example].some(field => field && normalise(field).includes(query)))
    .sort((a, b) => collator.compare(sortKey(a.term), sortKey(b.term)))
  if (!matches.length) return `<div class="empty"><h2 role="status">No matching terms</h2>
    <button class="outline" data-action="clear">Reset filters</button></div>`
  const groups = new Map()
  for (const t of matches) {
    const letter = t.term.match(/[a-z0-9]/i)?.[0].toUpperCase().replace(/\d/, '0–9') ?? '#'
    if (!groups.has(letter)) groups.set(letter, [])
    groups.get(letter).push(t)
  }
  return `<p class="muted" role="status">${matches.length.toLocaleString('en-US')} ${matches.length === 1 ? 'term' : 'terms'}</p>
    <div class="alphabet" role="group" aria-label="Jump to letter">
      ${[...groups.keys()].map(l => `<button data-letter="${l}">${l}</button>`).join('')}
    </div>` + [...groups].map(([letter, items]) => `
    <section class="word-group">
      <h3 tabindex="-1" id="letter-${letter}">${letter}</h3>
      <div>${items.map(t => `<details class="term" id="term-${esc(t.id)}" data-term-id="${esc(t.id)}"${lazy ? '' : ' data-hydrated="1"'}>
        <summary>${icon('right', 15)}<span>${inline(t.term)}${state.phrases.includes(t.id) ? ' <small>Mastered</small>' : ''}</span></summary>
        ${lazy ? '' : termBody(t)}</details>`).join('')}</div>
    </section>`).join('') +
    (matches.length > 30 ? `<div class="top-jump"><button class="text-btn" data-action="top">↑ Back to top</button></div>` : '')
}

export function flashcard(state, terms, view) {
  const list = deck(terms, view.category)
  const mastered = list.filter(t => state.phrases.includes(t.id)).length
  const t = list[view.index]
  const known = state.phrases.includes(t.id)
  const canMark = view.flipped || known
  return `<div class="row card-count">
    <span>Card ${view.index + 1} of ${list.length}</span><b>${mastered} / ${list.length} mastered</b>
    </div>
    ${meter(mastered, list.length, 'Terms mastered')}
    <div class="panel flip ${view.flipped ? 'reverse' : ''}" data-flip-surface>
      <span class="eyebrow">${categories[t.category]}${known ? ' · Mastered' : ''}</span>
      <strong id="card-term">${inline(t.term)}</strong>
      <div class="card-answer" aria-live="polite">${view.flipped ? `<span>${inline(t.shortDef)}</span>${definition(t)}` : ''}</div>
      <button class="text-btn" data-action="flip" aria-pressed="${view.flipped}" aria-describedby="card-term">
        ${icon('rotate', 17)} Tap to flip${view.flipped ? ' back' : ''}</button>
    </div>
    <div class="actions flash-actions">
      <button class="outline" data-action="review">Review again</button>
      <button class="primary" data-action="known" ${canMark ? '' : 'disabled title="Flip card first to check the meaning"'}>${known ? 'Next card' : 'Got it · +5 XP'} ${icon('arrow', 18)}</button>
    </div>`
}
