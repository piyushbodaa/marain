import { icon } from './icons.js'
import { esc, pad } from './ui.js'

const time = value => `${Math.floor(value / 60)}:${pad(Math.floor(value % 60))}`

export function visual(example) {
  if (!example) return ''
  const { id, alt, caption, seconds, source, reference } = example
  const image = `/media/${encodeURIComponent(id)}.webp`
  const credit = reference?.startsWith('https://')
    ? `<a class="capture-source" href="${esc(reference)}" target="_blank" rel="noopener noreferrer">${esc(source)} <span aria-hidden="true">↗</span></a>`
    : `<span class="capture-source">${esc(source)}</span>`
  return `<figure class="visual">
    <img loading="lazy" decoding="async" width="1280" height="640" src="${image}" alt="${esc(alt)}">
    <figcaption>
      <span>${esc(caption)}${credit}</span>
      ${seconds ? `<button class="play-demo" data-clip="/media/${encodeURIComponent(id)}.mp4">${icon('play', 16)} Play demo <span aria-hidden="true">${time(seconds)}</span><span class="sr-only">, ${seconds} seconds</span></button>` : ''}
      <button class="icon-btn" data-zoom aria-label="Enlarge image">${icon('zoom', 19)}</button>
    </figcaption>
  </figure>`
}

export function reviewExample(question) {
  if (!question.visual) return ''
  return `<details class="review-example">
    <summary>${icon('down', 17)} See a visual example</summary>
    ${visual(question.visual)}</details>`
}

// Keep playback and seeking below the picture. Native overlays can cover several
// lines of a terminal on a phone, especially while paused to read a command.
function startDemo(button) {
  const figure = button.closest('figure')
  const poster = figure.querySelector('img')
  const zoom = figure.querySelector('[data-zoom]')
  const original = button.innerHTML
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.poster = poster.src
  video.setAttribute('aria-label', poster.alt)
  video.src = button.dataset.clip
  poster.after(video)
  poster.hidden = true
  const seek = document.createElement('input')
  seek.type = 'range'
  seek.setAttribute('aria-label', 'Video position')
  seek.step = '0.1'
  seek.value = 0
  const clock = document.createElement('span')
  button.after(seek, clock)

  function update() {
    const label = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause'
    button.innerHTML = icon(video.ended ? 'rotate' : video.paused ? 'play' : 'pause', 16) + label
  }
  function position() {
    if (!Number.isFinite(video.duration)) return
    seek.max = video.duration
    seek.value = video.currentTime
    const duration = Math.round(video.duration)
    clock.textContent = time(video.ended ? duration : video.currentTime) + ' / ' + time(duration)
    seek.setAttribute('aria-valuetext', clock.textContent)
  }
  function restore() {
    video.remove()
    seek.remove()
    clock.remove()
    poster.hidden = false
    button.innerHTML = original
    zoom.innerHTML = icon('zoom', 19)
    zoom.setAttribute('aria-label', 'Enlarge image')
  }
  seek.addEventListener('input', () => { video.currentTime = Number(seek.value) })
  for (const event of ['play', 'pause', 'ended', 'seeked']) video.addEventListener(event, update)
  video.addEventListener('timeupdate', position)
  video.addEventListener('loadedmetadata', position)
  video.addEventListener('error', () => {
    restore()
    const unavailable = document.createElement('span')
    unavailable.className = 'status-muted'
    unavailable.textContent = 'Video unavailable'
    button.replaceWith(unavailable)
  })
  zoom.innerHTML = icon('fullscreen', 18)
  zoom.setAttribute('aria-label', 'Toggle full screen')
  return video
}

function play(button) {
  const video = button.closest('figure').querySelector('video') ?? startDemo(button)
  if (video.paused) video.play().catch(() => {
    // A browser may require another gesture. Keep native controls as a fallback.
    if (video.isConnected && !video.error) video.controls = true
  })
  else video.pause()
}

function enlarge(button) {
  const figure = button.closest('figure')
  const video = figure.querySelector('video')
  if (video) {
    if (document.fullscreenElement === figure) document.exitFullscreen().catch(() => {})
    else if (document.fullscreenEnabled) figure.requestFullscreen().catch(() => { video.controls = true })
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen()
    else video.controls = true
    return
  }
  const dialog = document.createElement('dialog')
  dialog.className = 'image-dialog'
  dialog.setAttribute('aria-label', 'Enlarged example')
  dialog.innerHTML = `<div class="image-actions">
    <button class="text-btn" data-size-toggle>Actual size</button>
    <button class="icon-btn" aria-label="Close image">${icon('close')}</button></div>
    <div class="image-viewport"></div>`
  const image = figure.querySelector('img').cloneNode()
  image.hidden = false
  const description = document.createElement('p')
  description.textContent = image.alt
  image.alt = ''
  const viewport = dialog.querySelector('.image-viewport')
  const toggle = dialog.querySelector('[data-size-toggle]')
  viewport.append(image)
  dialog.append(description)
  document.body.append(dialog)
  const syncToggle = () => { toggle.hidden = viewport.clientWidth >= 1280 }
  toggle.addEventListener('click', () => {
    const full = viewport.classList.toggle('actual-size')
    toggle.textContent = full ? 'Fit image' : 'Actual size'
  })
  dialog.querySelector('.icon-btn').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close()
  })
  window.addEventListener('resize', syncToggle)
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', syncToggle)
    dialog.remove()
  }, { once: true })
  dialog.showModal()
  syncToggle()
}

export function setupVisuals() {
  document.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (button?.hasAttribute('data-clip')) play(button)
    if (button?.hasAttribute('data-zoom')) enlarge(button)
  })
  document.addEventListener('play', event => {
    document.querySelectorAll('.visual video').forEach(v => {
      if (v !== event.target) v.pause()
    })
  }, true)
  // Pause videos inside closing dialogs in all browsers (not just ones supporting dialog toggle).
  document.addEventListener('close', event => {
    if (event.target instanceof HTMLDialogElement) {
      event.target.querySelectorAll('video').forEach(v => v.pause())
    }
  }, true)
  document.addEventListener('toggle', event => {
    if (event.target.matches('dialog[open]')) {
      document.querySelectorAll('main .visual video').forEach(v => v.pause())
    } else if (event.target.matches('details:not([open]),dialog:not([open])')) {
      event.target.querySelectorAll('video').forEach(v => v.pause())
    }
  }, true)
}
