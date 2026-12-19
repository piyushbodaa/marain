import { esc } from '../ui.js'
import { action, box, note, toggle } from './controls.js'

function queue(s, add = true, serve = true) {
  return `<div class="counter"><b>${esc(s.name)} · Orders waiting</b>
    <strong class="${s.count < 0 ? 'miss' : ''}">${s.count}</strong>
    <div class="lab-buttons">${add ? action('plus', 'Add order') : ''}${serve ? action('minus', 'Serve order') : ''}</div>
  </div>`
}
const initial = site => ({ name: site.name, count: 0 })
const memory = {
  title: 'Storage simulator', label: 'Compare reloads', initial,
  view: s => toggle(s, 'store', 'Enable local storage') + queue(s, true, false) +
    action('reload', 'Simulate reload') + note(`${s.lost ? '✓' : '○'} Watch an order disappear · ${s.kept ? '✓' : '○'} Recover a saved order`),
  act(s, key) {
    if (key === 'plus') s.count++
    if (key === 'reload') {
      if (!s.count) return 'There is no order yet. Add one first.'
      if (s.store) s.kept = true
      else { s.lost = true; s.count = 0 }
    }
  },
  check(s) {
    if (!s.lost) return 'Turn storage off, add an order and simulate a reload to see what disappears.'
    if (!s.kept) return 'Turn storage on, add an order and simulate a reload to recover it.'
  },
}
const mvp = {
  title: 'Feature builder', label: 'Test the workflow', initial,
  view: s => `<div class="lab-buttons">${toggle(s, 'add', 'Add orders')}${toggle(s, 'theme', 'Night mode')}
    ${toggle(s, 'serve', 'Serve orders')}${toggle(s, 'badge', 'Loyalty badge')}</div>
    <div class="${s.theme ? 'night' : ''}">${s.badge ? '★ Regular customer' : ''}${queue(s, s.add, s.serve)}</div>`,
  act(s, key) {
    if (key === 'plus') s.count++
    if (key === 'minus' && s.count > 0) { s.served = true; s.count-- }
  },
  check(s) {
    if (s.theme || s.badge) return 'Trim the extra features. Which ones can wait until after the counter works?'
    if (!s.add || !s.serve) return 'A barista needs both actions to get an order through the queue.'
    if (!s.served || s.count !== 0) return 'Try adding an order and serving it. Verify that the queue returns to zero.'
  },
}
const debug = {
  title: 'Bug workshop', label: 'Run regression checks', initial,
  view: s => queue(s) +
    (s.reproduced ? box('Bug reproduced', 'Serve at zero → −1. Expected zero. The handler subtracts even when the queue is empty.') +
      toggle(s, 'fixed', 'Apply a guard · Only serve when count > 0') +
      note(`${s.boundary ? '✓' : '○'} Serve at zero · ${s.normal ? '✓' : '○'} Add and serve after the fix`) :
      note('Try serving before adding any orders.')),
  act(s, key) {
    if (key === 'fixed') { s.count = 0; s.boundary = s.normal = false }
    if (key === 'plus') s.count++
    if (key === 'minus') {
      if (s.fixed && !s.count) s.boundary = true
      else {
        if (s.fixed) s.normal = true
        s.count--
        if (s.count < 0) s.reproduced = true
      }
    }
  },
  check(s) {
    if (!s.reproduced) return 'Reproduce the problem by serving when the count is zero.'
    if (!s.fixed) return 'Apply the guard to the broken handler.'
    if (!s.boundary) return 'Try serving from zero with the fix applied.'
    if (!s.normal) return 'Now prove the counter still serves real orders. Add one and serve it.'
  },
}

const backup = {
  title: 'Recovery test', label: 'Build my counter', initial,
  view: s => queue(s) + `<div class="lab-buttons">${action('save', 'Save backup')}${action('empty', 'Clear queue')}
    ${action('restore', 'Restore backup', '', s.saved == null)}</div>` +
    note(`Backup · ${s.saved == null ? 'None' : s.saved + ' orders'}${s.emptied ? ' · Queue cleared' : ''}${s.restored ? ' · Restored' : ''}`),
  act(s, key) {
    s.restored = false
    if (key === 'plus') s.count++
    if (key === 'minus') s.count = Math.max(0, s.count - 1)
    if (key === 'save') {
      if (s.count < 2) return 'Add at least two orders before making a backup.'
      s.saved = s.count
      s.emptied = false
    }
    if (key === 'empty') { s.count = 0; s.emptied = s.saved != null }
    if (key === 'restore') {
      s.restored = s.emptied && !s.count
      s.count = s.saved
    }
  },
  check(s) {
    if (!s.saved) return 'Back up at least two orders before clearing the practice queue.'
    if (!s.emptied || !s.restored) return 'Clear the queue, then restore your backup to verify the saved count.'
  },
  download: s => ({ name: 'order-counter.html', text: counterApp(s.name) }),
}

function counterApp(name) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} · Orders</title><style>
body{background:#f1f6ee;color:#174735;font:1rem/1.5 system-ui;text-align:center;margin:12vh auto;padding:1rem;max-width:30rem;overflow-wrap:anywhere}
h1{font-family:Georgia,serif}output{display:block;font:bold 6rem Georgia,serif}button{background:#155541;color:#fff;border:0;border-radius:1rem;padding:.85rem 1rem;margin:.3rem;font:inherit;cursor:pointer}
button:disabled{opacity:.55;cursor:default}.secondary{background:white;color:#155541}
</style></head><body><main><h1>${esc(name)}</h1>Orders waiting<output aria-live="polite">0</output>
<button id="add">Add order</button><button id="serve">Serve order</button>
<p><button class="secondary" id="save">Save backup</button><button class="secondary" id="restore">Restore backup</button></p>
<p role="status"></p></main><script>
const get = selector => document.querySelector(selector)
let count = 0, backup = null, saved = true
const key = 'cafe.counter.v1.' + document.title
try {
  const data = JSON.parse(localStorage.getItem(key))
  if (Number.isSafeInteger(data?.count) && data.count >= 0) count = data.count
  if (Number.isSafeInteger(data?.backup) && data.backup >= 0) backup = data.backup
} catch { saved = false }
function update() {
  get('output').textContent = count
  get('#serve').disabled = count === 0
  get('#restore').disabled = backup === null
  try { localStorage.setItem(key, JSON.stringify({ count, backup })) } catch { saved = false }
  get('[role=status]').textContent = (saved ? 'Saved in this browser. ' : 'Storage unavailable. Changes last until you close this page. ') +
    (backup === null ? 'No backup yet.' : 'Backup count · ' + backup)
}
get('#add').onclick = () => { count++; update() }
get('#serve').onclick = () => { count = Math.max(0, count - 1); update() }
get('#save').onclick = () => { backup = count; update() }
get('#restore').onclick = () => { if (backup !== null) count = backup; update() }
update()
</script></body></html>`
}

export const counters = { 'ch-7-1': memory, 'ch-7-2': mvp, 'ch-7-3': debug, 'ch-7-4': backup }
