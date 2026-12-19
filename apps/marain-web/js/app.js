import { commitRound, quizView, wordQuiz } from './word-quiz.js'
import { blank, completeLab, finish, mark, today } from './engine.js'
import { icon } from './icons.js'
import { esc, header, inline, settings, story } from './ui.js'
import { destination, learn, lessonUrl, notFoundPage, reader, savedPage } from './learn.js'
import { newCheck, practice } from './practice.js'
import { browse, deck, definition, dictionary, flashcard, termBody } from './dictionary.js'
import { progress } from './progress.js'
import { bindWorkshop, downloadProject } from './labs/index.js'
import { siteDefaults } from './labs/website.js'
import { setupVisuals } from './visual.js'

const $ = selector => document.querySelector(selector)
const main = $('main')
const dialog = $('dialog')
const storageKey = 'marain.progress.v1'
let quiz, course, units, terms, termsById, state, page, unit, chapter, attempt
let origin, slide = 0, notification, searchTimer, cached = false, notFoundKind = 'page'
let day = today()
let initialRoute = true
const book = { query: '', category: 'all', index: 0, flipped: false, quizMode: 'starter' }

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function storageWarning() {
  $('#storage-warning').hidden = false
}

function restore() {
  const fresh = blank()
  fresh.theme = systemTheme()
  try {
    const data = JSON.parse(localStorage.getItem(storageKey))
    if (!data) return fresh
    const chapters = units.flatMap(u => u.chapters)
    fresh.site = siteDefaults(data.site ?? {})
    for (const field of ['read', 'labs', 'saved', 'phrases']) {
      const allowed = field === 'phrases' ? terms : chapters
      fresh[field] = allowed.filter(item => data[field]?.includes(item.id)).map(t => t.id)
    }
    for (const field of ['xp', 'bestDay', 'streak', 'longest', 'answered', 'correct', 'combo', 'lastDay']) {
      const value = data[field]
      if (Number.isSafeInteger(value) && (field === 'lastDay' || value >= 0)) fresh[field] = value
    }
    if (fresh.correct > fresh.answered) fresh.correct = fresh.answered
    for (const field of ['activity', 'scores']) {
      for (const [key, value] of Object.entries(data[field] ?? {})) {
        if (Number.isSafeInteger(value) && value >= 0) fresh[field][key] = value
      }
    }
    if (['light', 'sepia', 'dark'].includes(data.theme)) fresh.theme = data.theme
    if (['small', 'medium', 'large'].includes(data.size)) fresh.size = data.size
    if (typeof data.lastLesson === 'string' && chapters.some(c => c.id === data.lastLesson)) {
      fresh.lastLesson = data.lastLesson
    }
  } catch { storageWarning() }
  return fresh
}

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)) }
  catch { storageWarning() }
}

function notify(text) {
  const toast = $('#toast')
  toast.classList.remove('interactive')
  toast.textContent = text
  toast.hidden = false
  clearTimeout(notification)
  notification = setTimeout(() => { toast.hidden = true }, 2100)
}

function showUpdateBanner(waiting) {
  const toast = $('#toast')
  clearTimeout(notification)
  toast.classList.add('interactive')
  toast.innerHTML = '<span>New version of Marain available</span> <button class="toast-btn" data-action="reload-sw">Reload</button>'
  toast.hidden = false
  toast.querySelector('[data-action="reload-sw"]').addEventListener('click', () => {
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }, { once: true })
}

function preferences() {
  document.documentElement.dataset.theme = state.theme
  document.documentElement.dataset.size = state.size
  const meta = $('meta[name="theme-color"]')
  if (meta) meta.content = getComputedStyle(document.body).backgroundColor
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

function createWordQuiz(mode = book.quizMode) {
  book.quizMode = mode
  const pool = mode === 'starter' ? deck(terms, 'starter') : terms
  return wordQuiz(pool, { deferSave: true, mode, allTerms: terms })
}

function syncHeadMeta() {
  let title = 'Marain — Learn the language of AI'
  if (page === 'dictionary') title = 'AI dictionary — Marain'
  else if (page === 'flashcards') title = 'Flashcards — Marain'
  else if (page === 'saved') title = 'Saved lessons — Marain'
  else if (page === 'progress') title = 'Progress — Marain'
  else if (page === 'notfound') title = 'Page Not Found — Marain'
  else if (page === 'lesson' && chapter) title = `${chapter.activity.title} — Marain`
  else if (page === 'practice' && unit && chapter) {
    title = attempt?.result
      ? `${attempt.result.pass ? 'Lesson passed' : 'Practice results'} · Unit ${unit.number}, Lesson ${chapter.number} — Marain`
      : `Unit ${unit.number} · Lesson ${chapter.number} practice — Marain`
  } else if (page === 'mastery' && unit) {
    title = attempt?.result
      ? `${attempt.result.pass ? 'Unit mastered' : 'Mastery check results'} · Unit ${unit.number} — Marain`
      : `Unit ${unit.number} mastery check — Marain`
  }
  document.title = title

  const canonicalUrl = page === 'dictionary'
    ? 'https://marain.fun/dictionary'
    : page === 'lesson' && unit && chapter
      ? `https://marain.fun${lessonUrl(unit.number, chapter.number)}`
      : 'https://marain.fun/'
  const canonical = $('link[rel="canonical"]')
  if (canonical) canonical.href = canonicalUrl
  const ogUrl = $('meta[property="og:url"]')
  if (ogUrl) ogUrl.content = canonicalUrl
  const ogTitle = $('meta[property="og:title"]')
  if (ogTitle) ogTitle.content = title
}

function hydrateTermCard(details) {
  if (!details || details.dataset.hydrated) return
  const entry = termsById.get(details.dataset.termId)
  if (!entry) return
  details.insertAdjacentHTML('beforeend', termBody(entry))
  details.dataset.hydrated = '1'
}

function render() {
  updateHeader()
  switch (page) {
    case 'saved': main.innerHTML = savedPage(state, units); break
    case 'dictionary':
    case 'flashcards': {
      if (page === 'dictionary') quiz ??= createWordQuiz(book.quizMode)
      main.innerHTML = dictionary(state, terms, book, page === 'flashcards', quiz, { lazy: true })
      const active = $('.categories [aria-pressed=true]')
      const tabs = $('.categories')
      if (active && tabs) {
        tabs.scrollLeft = active.getBoundingClientRect().left - tabs.getBoundingClientRect().left - tabs.clientWidth / 3
      }
      break
    }
    case 'progress': main.innerHTML = progress(state, course); break
    case 'lesson':
      main.innerHTML = reader(state, course, unit, chapter, origin)
      bindWorkshop($('.workshop'), unit, chapter, state.site, project => {
        const xp = completeLab(state, chapter, project)
        save()
        updateHeader()
        return xp
      })
      break
    case 'mastery':
    case 'practice': main.innerHTML = practice(state, units, unit, chapter, attempt); break
    case 'notfound': main.innerHTML = notFoundPage(notFoundKind); break
    default: main.innerHTML = learn(state, course, unit)
  }
  cacheStatus()
  readingProgress()
  syncHeadMeta()
}

function route() {
  const isInitial = initialRoute
  initialRoute = false
  if (!$('#toast').classList.contains('interactive')) $('#toast').hidden = true
  document.querySelectorAll('dialog[open]').forEach(d => d.close())

  const [target, uRaw, cRaw] = location.hash.slice(1).split('/')
  const dictionaryPath = location.pathname === '/dictionary'
  const learnMatch = location.pathname.match(/^\/learn\/([^/]+)\/([^/]+)$/)
  const legacyDict = target === 'dictionary' || target === 'phrasebook'

  let u = uRaw
  let c = cRaw
  if (legacyDict) {
    const url = new URL('/dictionary', location.origin)
    if (u) url.searchParams.set('term', u)
    history.replaceState(null, '', url)
  } else if (target === 'lesson' && u && c) {
    // Normalize legacy #lesson/u/c bookmarks to clean crawlable /learn/u/c paths.
    history.replaceState(null, '', lessonUrl(u, c))
  } else if (dictionaryPath && target) {
    history.replaceState(null, '', '/' + location.hash)
  } else if (learnMatch && target) {
    history.replaceState(null, '', '/' + location.hash)
  }

  const effectiveLearn = location.pathname.match(/^\/learn\/([^/]+)\/([^/]+)$/)
  if (effectiveLearn && !target) {
    u = effectiveLearn[1]
    c = effectiveLearn[2]
  }

  const validHashPages = new Set(['', 'learn', 'lesson', 'practice', 'mastery', 'saved', 'progress', 'flashcards', 'dictionary', 'phrasebook'])
  if ((effectiveLearn && !target) || target === 'lesson') {
    if (page !== 'lesson') origin = page
  }

  unit = units.find(item => String(item.number) === u)
  chapter = unit?.chapters.find(item => String(item.number) === c)

  if (legacyDict || (dictionaryPath && !target)) {
    page = 'dictionary'
  } else if (effectiveLearn && !target) {
    page = chapter ? 'lesson' : 'notfound'
    notFoundKind = 'lesson'
  } else if (!validHashPages.has(target)) {
    page = 'notfound'
    notFoundKind = 'page'
  } else {
    page = target || 'learn'
    if (['lesson', 'practice'].includes(page) && !chapter) {
      page = 'notfound'
      notFoundKind = 'lesson'
    } else if (page === 'mastery' && !unit) {
      page = 'notfound'
      notFoundKind = 'mastery'
    } else if (page === 'learn' && u && !unit) {
      page = 'notfound'
      notFoundKind = 'lesson'
    }
  }

  if (page === 'mastery') chapter = undefined
  if (page === 'lesson') {
    state.lastLesson = chapter.id
    save()
  }

  const params = new URLSearchParams(location.search)
  const termId = params.get('term')
  const entry = page === 'dictionary' && termId ? termsById.get(termId) : null
  if (entry) {
    Object.assign(book, { category: 'all', query: '', index: 0, flipped: false })
  }
  attempt = newCheck()
  document.body.dataset.page = page
  render()

  if (!isInitial) main.focus({ preventScroll: true })
  if (entry) {
    const card = document.getElementById(`term-${entry.id}`)
    if (card) {
      hydrateTermCard(card)
      card.open = true
      card.scrollIntoView()
    }
    // Remove ?term= after opening so later reloads don't snap back to the shared term.
    history.replaceState(null, '', '/dictionary')
  } else if (page === 'learn' && unit) {
    $(`#unit-${unit.number}`)?.scrollIntoView()
  } else {
    window.scrollTo(0, 0)
  }
}

function modal(contents) {
  dialog.innerHTML = `<button class="icon-btn close-dialog" data-action="dismiss" aria-label="Close">${icon('close')}</button>${contents}`
  cacheStatus()
  if (!dialog.open) dialog.showModal()
  else dialog.querySelector('button')?.focus()
}

function updatePractice(focus) {
  main.innerHTML = practice(state, units, unit, chapter, attempt)
  syncHeadMeta()
  if (focus) {
    $(focus)?.focus({ preventScroll: true })
    $('.feedback')?.scrollIntoView({ block: 'nearest' })
  } else {
    main.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
}

function updateMasteredSubtitle() {
  const subtitle = $('[data-mastered-count]')
  if (subtitle) {
    subtitle.textContent = `${state.phrases.length.toLocaleString('en-US')} of ${terms.length.toLocaleString('en-US')} terms mastered`
  }
}

function onClick(event) {
  const link = event.target.closest('a')
  if (link) {
    if (link.href === location.href) window.scrollTo(0, 0)
    const isSpaNav = !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey &&
      !event.shiftKey && !event.altKey && link.origin === location.origin && !link.target &&
      (link.pathname === '/' || link.pathname === '/dictionary' || /^\/learn\/\d+\/\d+$/.test(link.pathname))
    if (isSpaNav) {
      event.preventDefault()
      // Reset category filter when entering Dictionary from top nav, preserve only via explicit keep-filter link.
      if (link.pathname === '/dictionary' && !link.hasAttribute('data-keep-filter')) {
        book.category = 'all'
        book.query = ''
      }
      if (link.href !== location.href) history.pushState(null, '', link.href)
      route()
      return
    }
  }

  // Click anywhere on flashcard surface to flip without breaking links or text selection.
  const flipSurface = event.target.closest('[data-flip-surface]')
  if (flipSurface && !event.target.closest('a, button, video, input, summary, details')) {
    if (!window.getSelection()?.toString()) {
      const list = deck(terms, book.category)
      if (list.length) {
        book.flipped = !book.flipped
        $('#deck').innerHTML = flashcard(state, terms, book)
        $('[data-action="flip"]')?.focus({ preventScroll: true })
      }
    }
    return
  }

  const button = event.target.closest('button')
  if (!button) return
  const { save: id, pref, action, term, option, topic, quizMode } = button.dataset
  if (button.dataset.letter) {
    const heading = document.getElementById('letter-' + button.dataset.letter)
    if (heading) {
      heading.scrollIntoView({ block: 'start' })
      heading.focus({ preventScroll: true })
    }
  } else if (quizMode) {
    quiz = createWordQuiz(quizMode)
    $('#word-quiz').innerHTML = quizView(quiz)
    $(`[data-quiz-mode="${quizMode}"]`)?.focus({ preventScroll: true })
  } else if (button.dataset.answer !== undefined && quiz?.choice === null) {
    commitRound(quiz)
    const question = quiz.questions[quiz.index]
    quiz.choice = Number(button.dataset.answer)
    const right = question.options[quiz.choice] === question.answer
    if (right) quiz.score++
    quiz.history.push({ question, choice: quiz.choice, right })
    $('#word-quiz').innerHTML = quizView(quiz)
    $('[data-action="word-next"]')?.focus({ preventScroll: true })
    $('[data-action="word-next"]')?.scrollIntoView({ block: 'nearest' })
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
      const lessonTitle = button.dataset.title ?? button.getAttribute('aria-label').split(' · ').slice(1).join(' · ')
      button.setAttribute('aria-label', `${button.title} · ${lessonTitle}`)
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
    const t = termsById.get(term)
    if (!t) return
    modal(`<div class="eyebrow">Dictionary</div><h2 id="dialog-title">${inline(t.term)}</h2>
      <p>${inline(t.shortDef)}</p>${definition(t)}`)
  } else if (topic || action === 'clear') {
    book.category = topic ?? 'all'
    if (!topic) book.query = ''
    book.index = 0
    book.flipped = false
    render()
    $(`[data-topic="${book.category}"]`)?.focus({ preventScroll: true })
  } else if (option !== undefined && !attempt.checked) {
    attempt.choice = Number(option)
    document.querySelectorAll('[data-option]').forEach(el => el.setAttribute('aria-pressed', String(el === button)))
    $('[data-action="check"]').disabled = false
  } else switch (action) {
    case 'words': {
      const targetEl = $('#words')
      if (targetEl) {
        targetEl.scrollIntoView({ block: 'start' })
        targetEl.focus({ preventScroll: true })
      }
      break
    }
    case 'top':
      window.scrollTo({ top: 0, behavior: 'smooth' })
      $('#words')?.focus({ preventScroll: true })
      break
    case 'word-quiz':
    case 'word-next':
      if (action === 'word-quiz') quiz = createWordQuiz(book.quizMode)
      else {
        if (quiz.choice === null) return
        quiz.index++
        quiz.choice = null
      }
      $('#word-quiz').innerHTML = quizView(quiz)
      $('#word-quiz h2')?.focus({ preventScroll: true })
      $('#word-quiz')?.scrollIntoView({ block: 'nearest' })
      break
    case 'dismiss': dialog.close(); break
    case 'settings': modal(settings(state)); break
    case 'download-project': downloadProject(state, button.value); break
    case 'story': slide = 0; modal(story(slide)); break
    case 'story-next': slide = Math.min(2, slide + 1); modal(story(slide)); break
    case 'story-back': slide = Math.max(0, slide - 1); modal(story(slide)); break
    case 'begin': {
      dialog.close()
      const dest = destination(state, units)
      if (dest.startsWith('/learn/')) {
        history.pushState(null, '', dest)
        route()
      } else {
        location.href = dest
      }
      break
    }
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
      if (!list.length) break
      const current = list[book.index]
      if (action === 'known') {
        if (!book.flipped && !state.phrases.includes(current.id)) break
        const xp = mark(state, 'phrases', current.id)
        if (xp) notify('Term mastered · +5 XP')
        save()
        updateHeader()
        updateMasteredSubtitle()
      }
      if (action !== 'flip') book.index = (book.index + 1) % list.length
      book.flipped = action === 'flip' && !book.flipped
      $('#deck').innerHTML = flashcard(state, terms, book)
      $('[data-action="flip"]')?.focus({ preventScroll: true })
      if ($('.flip')?.getBoundingClientRect().top < 0) $('#deck')?.scrollIntoView()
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
  termsById = new Map(terms.map(t => [t.id, t]))
  state = restore()
  preferences()
  setupVisuals()
  document.addEventListener('click', onClick)
  document.addEventListener('toggle', e => {
    if (e.target instanceof HTMLDetailsElement && e.target.classList.contains('term') && e.target.open) {
      hydrateTermCard(e.target)
    }
  }, true)
  if ('ResizeObserver' in window) new ResizeObserver(readingProgress).observe(main)
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close()
  })
  document.addEventListener('input', e => {
    if (e.target.type !== 'search') return
    const value = e.target.value
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      if (book.query === value) return
      book.query = value
      const container = $('#terms')
      if (container) container.innerHTML = browse(state, terms, book, { lazy: true })
    }, 120)
  })
  window.addEventListener('popstate', route)
  window.addEventListener('scroll', readingProgress, { passive: true })
  window.addEventListener('resize', readingProgress)
  window.addEventListener('storage', e => {
    if (e.key === storageKey || e.key === null) {
      state = restore()
      preferences()
      updateHeader()
      updateMasteredSubtitle()
      const activeEl = document.activeElement
      const typing = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement
      const playing = [...document.querySelectorAll('video')].some(v => !v.paused && !v.ended)
      if (!typing && !playing && ['learn', 'progress', 'saved'].includes(page)) render()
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
    let refreshing = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      refreshing = true
      location.reload()
    })
    navigator.serviceWorker.register('/sw.js')
      .then(reg => {
        if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting)
        reg.addEventListener('updatefound', () => {
          const next = reg.installing
          if (!next) return
          next.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(next)
          })
        })
        return navigator.serviceWorker.ready
      })
      .then(() => { cached = true; cacheStatus() })
      .catch(() => { cacheStatus() })
  }
}

init().catch(error => {
  console.error(error)
  const retryHref = esc(location.pathname + location.search + location.hash)
  main.innerHTML = `<section class="empty"><h1>Couldn’t load your lessons</h1><p>Check your connection and try again.</p><a class="primary" href="${retryHref}">Try again</a></section>`
})
