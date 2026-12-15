import { quizView, wordQuiz } from './word-quiz.js'
import { blank, finish, mark, today } from './engine.js'
import { icon } from './icons.js'
import { header, inline, settings, story } from './ui.js'
import { destination, learn, reader, savedPage } from './learn.js'
import { newCheck, practice } from './practice.js'
import { browse, deck, definition, flashcard, dictionary } from './dictionary.js'
import { progress } from './progress.js'
import { setupVisuals } from './visual.js'

const $ = selector => document.querySelector(selector)
const main = $('main')
const dialog = $('dialog')
const storageKey = 'marain.progress.v1'
let quiz, course, units, terms, state, page, unit, chapter, attempt
let origin, slide, notification, cached = false
let day = today()
const book = { query: '', category: 'all', index: 0, flipped: false }

function storageWarning() {
  $('#storage-warning').hidden = false
}

function restore() {
  const fresh = blank()
  try {
    const data = JSON.parse(localStorage.getItem(storageKey))
    if (!data) return fresh
    for (const field of ['read', 'saved', 'phrases']) {
      const allowed = field === 'phrases' ? terms : units.flatMap(u => u.chapters)
      fresh[field] = allowed.filter(item => data[field]?.includes(item.id)).map(t => t.id)
    }
    for (const field of ['xp', 'bestDay', 'streak', 'longest', 'answered', 'correct', 'combo', 'lastDay']) {
      if (Number.isSafeInteger(data[field])) fresh[field] = data[field]
    }
    for (const field of ['activity', 'scores']) {
      for (const [key, value] of Object.entries(data[field] ?? {})) {
        if (Number.isSafeInteger(value) && value >= 0) fresh[field][key] = value
      }
    }
    if (['sepia', 'dark'].includes(data.theme)) fresh.theme = data.theme
    if (['small', 'large'].includes(data.size)) fresh.size = data.size
    fresh.lastLesson = data.lastLesson
  } catch { storageWarning() }
  return fresh
}

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)) }
  catch { storageWarning() }
}

function notify(text) {
  const toast = $('#toast')
  toast.textContent = text
  toast.hidden = false
  clearTimeout(notification)
  notification = setTimeout(() => { toast.hidden = true }, 2100)
}

function preferences() {
  document.documentElement.dataset.theme = state.theme
  document.documentElement.dataset.size = state.size
  $('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor
}

function cacheStatus() {
  for (const label of document.querySelectorAll('[data-cache-status]')) {
    label.innerHTML = cached ? `${icon('cloud', 17)} Available offline` : 'Progress stays in this browser'
  }
}

function updateHeader() {
  const active = page === 'flashcards' ? 'dictionary' : ['dictionary', 'saved', 'progress'].includes(page) ? page : 'learn'
  $('header').innerHTML = header(state, active)
}

function readingProgress() {
  const bar = $('.reader-bar progress')
  if (bar) bar.value = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)
}

function render() {
  updateHeader()
  switch (page) {
    case 'saved': main.innerHTML = savedPage(state, units); break
    case 'dictionary':
    case 'flashcards': {
      if (page === 'dictionary') quiz ??= wordQuiz(terms)
      main.innerHTML = dictionary(state, terms, book, page === 'flashcards', quiz)
      const active = $('.categories [aria-pressed=true]')
      const tabs = $('.categories')
      tabs.scrollLeft = active.getBoundingClientRect().left - tabs.getBoundingClientRect().left - tabs.clientWidth / 3
      break
    }
    case 'progress': main.innerHTML = progress(state, course); break
    case 'lesson': main.innerHTML = reader(state, course, unit, chapter, origin); break
    case 'mastery':
    case 'practice': main.innerHTML = practice(state, units, unit, chapter, attempt); break
    default: main.innerHTML = learn(state, course, unit)
  }
  cacheStatus()
  readingProgress()
}

function route() {
  $('#toast').hidden = true
  if (dialog.open) dialog.close()
  const [target, u, c] = location.hash.slice(1).split('/')
  const dictionaryPath = location.pathname === '/dictionary'
  const legacy = target === 'dictionary' || target === 'phrasebook'
  if (legacy) {
    const url = new URL('/dictionary', location.origin)
    if (u) url.searchParams.set('term', u)
    history.replaceState(null, '', url)
  } else if (dictionaryPath && target) {
    history.replaceState(null, '', '/' + location.hash)
  }
  if (target === 'lesson' && page !== 'lesson') origin = page
  unit = units.find(item => String(item.number) === u)
  chapter = unit?.chapters.find(item => String(item.number) === c)
  page = legacy || (dictionaryPath && !target) ? 'dictionary' : target || 'learn'
  if ((['lesson', 'practice'].includes(page) && !chapter) || (page === 'mastery' && !unit)) page = 'learn'
  if (page === 'mastery') chapter = undefined
  if (page === 'lesson') {
    state.lastLesson = chapter.id
    save()
  }
  const termId = new URLSearchParams(location.search).get('term')
  const entry = page === 'dictionary' && terms.find(t => t.id === termId)
  if (entry) Object.assign(book, { category: entry.category, query: '', index: 0, flipped: false })
  attempt = newCheck()
  document.body.dataset.page = page
  render()
  document.title = page === 'learn' ? 'Marain — Learn the language of AI' :
    `${page === 'flashcards' ? 'Flashcards' : $('h1')?.textContent ?? 'Learn'} — Marain`
  main.focus({ preventScroll: true })
  if (entry) {
    const card = document.getElementById(`term-${entry.id}`)
    card.open = true
    card.scrollIntoView()
  } else if (page === 'learn' && unit) $(`#unit-${unit.number}`).scrollIntoView()
  else window.scrollTo(0, 0)
}

function modal(contents) {
  dialog.innerHTML = `<button class="icon-btn close-dialog" data-action="dismiss" aria-label="Close">${icon('close')}</button>${contents}`
  cacheStatus()
  if (!dialog.open) dialog.showModal()
  else dialog.querySelector('button').focus()
}

function updatePractice(focus) {
  main.innerHTML = practice(state, units, unit, chapter, attempt)
  if (focus) {
    $(focus).focus({ preventScroll: true })
    $('.feedback').scrollIntoView({ block: 'nearest' })
  } else {
    main.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
}

function onClick(event) {
  const link = event.target.closest('a')
  if (link && link.href === location.href) window.scrollTo(0, 0)
  // Keep the quiz, search and selected deck when moving between these views.
  if (link && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey &&
      !event.shiftKey && !event.altKey && link.origin === location.origin &&
      ((page === 'dictionary' && link.hash === '#flashcards') ||
       (page === 'flashcards' && link.pathname === '/dictionary'))) {
    event.preventDefault()
    history.pushState(null, '', link.href)
    route()
    return
  }
  const button = event.target.closest('button')
  if (!button) return
  const { save: id, pref, action, term, option, topic } = button.dataset
  if (button.dataset.letter) {
    document.getElementById('letter-' + button.dataset.letter).focus()
  } else if (button.dataset.answer !== undefined && quiz?.choice === null) {
    const question = quiz.questions[quiz.index]
    quiz.choice = Number(button.dataset.answer)
    if (question.options[quiz.choice] === question.answer) quiz.score++
    $('#word-quiz').innerHTML = quizView(quiz)
    $('[data-action="word-next"]').focus({ preventScroll: true })
    $('[data-action="word-next"]').scrollIntoView({ block: 'nearest' })
  } else if (id) {
    const remove = state.saved.includes(id)
    if (remove) state.saved = state.saved.filter(value => value !== id)
    else state.saved.push(id)
    save()
    notify(remove ? 'Removed from saved' : 'Lesson saved')
    if (page === 'saved') render()
    else {
      button.setAttribute('aria-pressed', String(!remove))
      button.title = remove ? 'Save lesson' : 'Remove from saved'
      button.setAttribute('aria-label', button.title + ' · ' + button.getAttribute('aria-label').split(' · ')[1])
    }
  } else if (pref) {
    state[pref] = button.value
    save()
    preferences()
    for (const node of document.querySelectorAll(`[data-pref="${pref}"]`)) {
      node.setAttribute('aria-pressed', String(node.value === button.value))
    }
    readingProgress()
  } else if (term) {
    const t = terms.find(t => t.id === term)
    modal(`<div class="eyebrow">Dictionary</div><h2 id="dialog-title">${inline(t.term)}</h2>
      <p>${inline(t.shortDef)}</p>${definition(t)}`)
  } else if (topic || action === 'clear') {
    book.category = topic ?? 'all'
    if (!topic) book.query = ''
    book.index = 0
    book.flipped = false
    render()
    $(`[data-topic="${book.category}"]`).focus({ preventScroll: true })
  } else if (option !== undefined && !attempt.checked) {
    attempt.choice = Number(option)
    document.querySelectorAll('[data-option]').forEach(el => el.setAttribute('aria-pressed', String(el === button)))
    $('[data-action="check"]').disabled = false
  } else switch (action) {
    case 'words':
      $('#words').focus()
      break
    case 'word-quiz':
    case 'word-next':
      if (action === 'word-quiz') quiz = wordQuiz(terms)
      else {
        if (quiz.choice === null) return
        quiz.index++
        quiz.choice = null
      }
      $('#word-quiz').innerHTML = quizView(quiz)
      $('#word-quiz h2').focus({ preventScroll: true })
      $('#word-quiz').scrollIntoView({ block: 'nearest' })
      break
    case 'dismiss': dialog.close(); break
    case 'settings': modal(settings(state)); break
    case 'story': slide = 0; modal(story(slide)); break
    case 'story-next': modal(story(++slide)); break
    case 'story-back': modal(story(--slide)); break
    case 'begin': dialog.close(); location.hash = destination(state, units); break
    case 'read':
      notify(`Lesson read · +${mark(state, 'read', chapter.id)} XP`)
      save()
      render()
      break
    case 'check':
      if (attempt.checked || attempt.choice === null) return
      attempt.answers.push(attempt.choice)
      attempt.checked = true
      updatePractice('[data-action="advance"]')
      break
    case 'advance': {
      if (!attempt.checked || attempt.result) return
      const item = chapter ?? unit.masteryCheck
      if (attempt.answers.length === (item.quiz ?? item.questions).length) {
        attempt.result = finish(state, item, attempt.answers)
        save()
        updateHeader()
      } else {
        attempt.choice = null
        attempt.checked = false
      }
      updatePractice()
      break
    }
    case 'retry': attempt = newCheck(); updatePractice(); break
    case 'flip':
    case 'review':
    case 'known': {
      const list = deck(terms, book.category)
      if (action === 'known') {
        const xp = mark(state, 'phrases', list[book.index].id)
        if (xp) notify('Term mastered · +5 XP')
        save()
        updateHeader()
      }
      if (action !== 'flip') book.index = (book.index + 1) % list.length
      book.flipped = action === 'flip' && !book.flipped
      $('#deck').innerHTML = flashcard(state, terms, book)
      $('[data-action="flip"]').focus({ preventScroll: true })
      if ($('.flip').getBoundingClientRect().top < 0) $('#deck').scrollIntoView()
      break
    }
  }
}

async function init() {
  const response = await fetch('/curriculum.json')
  if (!response.ok) throw Error('Course unavailable')
  course = await response.json()
  units = course.modules
  terms = course.glossary
  state = restore()
  preferences()
  setupVisuals()
  document.addEventListener('click', onClick)
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close()
  })
  document.addEventListener('input', e => {
    if (e.target.type !== 'search') return
    book.query = e.target.value
    $('#terms').innerHTML = browse(state, terms, book)
  })
  window.addEventListener('popstate', route)
  window.addEventListener('scroll', readingProgress, { passive: true })
  window.addEventListener('resize', readingProgress)
  window.addEventListener('storage', e => {
    if (e.key === storageKey || e.key === null) {
      state = restore()
      preferences()
      render()
    }
  })
  setInterval(() => {
    if (day === today()) return
    day = today()
    updateHeader()
    if (page === 'progress' || page === 'learn') render()
  }, 30000)
  route()
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { type: 'module' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => { cached = true; cacheStatus() })
      .catch(() => { cacheStatus() })
  }
}

init().catch(error => {
  console.error(error)
  main.innerHTML = '<section class="empty"><h1>Couldn’t load your lessons</h1><p>Check your connection and try again.</p><a class="primary" href="/">Try again</a></section>'
})
