import { quizView, wordQuiz } from './word-quiz.js'
import { icon } from './icons.js'
import { esc, inline, meter } from './ui.js'
import { visual } from './visual.js'

const categories = {
  all: 'All', starter: 'Start here', foundations: 'Foundations', tokens: 'Chat', training: 'Training', media: 'Media', safety: 'Trust & safety',
  money: 'Cost & hardware', agents: 'Agents', cli: 'CLI', building: 'Building', theory: 'AI theory', data: 'Data', language: 'Language', robotics: 'Robotics',
}

export function deck(terms, category) {
  if (category === 'starter') return terms.filter(t => !t.source)
  return terms.filter(term => category === 'all' || term.category === category)
}

export function dictionary(state, terms, view, cards, quiz) {
  return `<section class="book-page narrow">
    <div class="page-title">
      <h1>${cards ? 'Flashcards' : 'AI dictionary'}</h1>
      ${cards ? `<p>${state.phrases.length} of ${terms.length} terms mastered</p>` :
        `<p>Explore ${terms.length.toLocaleString('en-US')} words and phrases used in AI. Try five quick questions or
          <button class="jump-words" data-action="words">skip to the A–Z list</button> and select a term for its meaning.</p>`}
    </div>
    ${cards ? '<a class="text-btn" href="/dictionary">← Back to dictionary</a>' :
      `<section id="word-quiz" aria-label="AI vocabulary quiz">${quizView(quiz ?? wordQuiz(terms))}</section>
      <div class="row word-tools"><h2 tabindex="-1" id="words">Browse A–Z</h2>
        <a href="/#flashcards" class="text-btn">${icon('cards', 19)} Flashcards</a></div>`}
    <div class="tags categories" role="group" aria-label="Topic">
      ${Object.entries(categories).map(([key, name]) => `<button data-topic="${key}" aria-pressed="${view.category === key}">${name}</button>`).join('')}
    </div>
    ${cards ? `<div id="deck">${flashcard(state, terms, view)}</div>` :
      `<label class="search">${icon('search', 21)}
        <input type="search" aria-label="Search dictionary" placeholder="Search terms and definitions" value="${esc(view.query)}"></label>
        <div id="terms">${browse(state, terms, view)}</div>`}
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

export function browse(state, terms, view) {
  const normalise = text => text.toLowerCase().replace(/[-– ]/g, '')
  const query = normalise(view.query.trim())
  const collator = new Intl.Collator('en', { ignorePunctuation: true })
  const matches = deck(terms, view.category).filter(t =>
    !query || [t.term, t.shortDef, t.analogy, t.example].some(field => field && normalise(field).includes(query)))
    .sort((a, b) => collator.compare(a.term, b.term))
  if (!matches.length) return `<div class="empty"><h2 role="status">No matching terms</h2>
    <button class="outline" data-action="clear">Reset filters</button></div>`
  const groups = new Map()
  for (const t of matches) {
    const letter = t.term.match(/[a-z0-9]/i)?.[0].toUpperCase().replace(/\d/, '0–9') ?? '#'
    if (!groups.has(letter)) groups.set(letter, [])
    groups.get(letter).push(t)
  }
  return `<p class="muted" role="status">${matches.length} ${matches.length === 1 ? 'term' : 'terms'}</p>
    <div class="alphabet" role="group" aria-label="Jump to letter">
      ${[...groups.keys()].map(l => `<button data-letter="${l}">${l}</button>`).join('')}
    </div>` + [...groups].map(([letter, items]) => `
    <section class="word-group">
      <h3 tabindex="-1" id="letter-${letter}">${letter}</h3>
      <div>${items.map(t => `<details class="term" id="term-${esc(t.id)}">
        <summary>${inline(t.term)} ${state.phrases.includes(t.id) ? '<small>Mastered</small>' : ''}</summary>
        <p>${inline(t.shortDef)}</p>${definition(t)}</details>`).join('')}</div>
    </section>`).join('')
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
