import { esc } from '../ui.js'
import { action, box, choose, field, list, note, toggle } from './controls.js'

const palette = { Forest: '#155541', Plum: '#74375a', Ocean: '#1c506b' }
const beverages = '<span>Cold brew <b>$3</b></span><span>Oat latte <b>$4</b></span>'

// Only the public copy and color of the two completed design steps carry forward.
export function siteDefaults(saved = {}) {
  const clean = (key, max, fallback) => typeof saved[key] === 'string' && saved[key].trim()
    ? saved[key].trim().slice(0, max) : fallback
  return {
    name: clean('name', 36, 'Juniper Café'),
    headline: clean('headline', 70, 'Good coffee, slow mornings'),
    color: Object.hasOwn(palette, saved.color) ? saved.color : 'Forest',
  }
}

function preview(s, { phone = false, stack = false, open = false, styled = true } = {}) {
  return `<div class="site-preview ${phone ? 'phone' : ''} ${styled ? s.color : 'plain'}">
    <small>${esc(s.name || 'Your café')}</small>
    <strong>${esc(s.headline)}</strong>
    ${action('menu', open ? 'Hide menu' : 'View menu')}
    ${open ? `<div class="drinks ${stack ? 'stacked' : ''}">${beverages}</div>` : ''}
    <small>Sunday · 8 am to 5 pm</small>
  </div>`
}

const builder = {
  title: 'Website builder', label: 'Test my page',
  initial: site => ({ ...site, name: '', color: '' }),
  view: s => field(s, 'name', 'HTML · Café name', 36) + note('Use a fictional name. Your completed design stays in this browser for the next lessons.') + list([
    choose(s, 'color', 'CSS · Button color', Object.keys(palette)),
    toggle(s, 'wired', 'JavaScript · Connect the menu button'),
  ]),
  output: s => preview(s, { open: s.wired && s.open }),
  act(s, key) {
    if (key === 'wired') s.open = false
    if (key === 'menu') {
      if (!s.wired) return 'The button has no behavior yet. Connect it with JavaScript above.'
      s.open = !s.open
    }
  },
  check(s) {
    if (!s.name.trim() || !s.color) return 'Give the café a name and choose a button color to see the effect of HTML and CSS.'
    if (!s.wired || !s.open) return 'Connect the button, then open the menu to prove it works.'
  },
  project: s => ({ name: s.name, color: s.color }),
}

const briefText = s => `Build a single page for ${s.name}. The audience is ${s.audience.toLowerCase()}. Use the headline “${s.headline.trim()}”. Add a ${s.color.toLowerCase()} button to ${s.goal.toLowerCase()}. Show cold brew ($3), oat latte ($4) and Sunday hours (8 am to 5 pm). On phones, ${s.layout.toLowerCase()}. Use two columns on larger screens. Keep it in one index.html file.`
const brief = {
  title: 'Site brief', label: 'Build my brief',
  initial: site => ({ ...site, headline: '' }),
  view: s => field(s, 'headline', 'Homepage headline', 70) + list([
    choose(s, 'audience', 'Visitors', ['Local regulars', 'Commuters', 'Students']),
    choose(s, 'goal', 'Main action', ['Book a table', 'View menu']),
    choose(s, 'layout', 'Phone layout', ['Stack the drinks', 'Keep two columns']),
  ]),
  output: s => box(s.name, s.headline.trim() ? esc(s.headline) : 'Your headline will appear here.'),
  check(s) {
    if (s.headline.trim().split(/\s+/u).length < 2) return 'Write a headline of at least two words for the actual page.'
    if (!s.audience) return 'Pick a group of visitors to help guide the wording.'
    if (s.goal !== 'View menu') return 'Focus the page on a single action that lets visitors see the drinks.'
    if (s.layout !== 'Stack the drinks') return 'Give each drink its own row on narrow phones.'
  },
  report: s => !brief.check(s) ? box('Reusable prompt', esc(briefText(s))) : '',
  project: s => ({ headline: s.headline }),
  download: s => ({ name: 'cafe-brief.txt', text: briefText(s) }),
}

const layout = {
  title: 'Responsive preview', label: 'Check both sizes',
  initial: site => ({ ...site, width: 'Phone', layout: 'Two columns' }),
  view: s => list([
    choose(s, 'layout', 'Menu layout', ['Two columns', 'Always stack', 'Stack on phones']),
    choose(s, 'width', 'Preview width', ['Phone', 'Desktop']),
  ]),
  output: s => preview(s, { open: !s.hidden, phone: s.width === 'Phone',
    stack: s.layout === 'Always stack' || (s.width === 'Phone' && s.layout === 'Stack on phones') }) +
    note(`Checked on this layout · ${s.Phone ? '✓' : '○'} Phone · ${s.Desktop ? '✓' : '○'} Desktop`),
  act(s, key) {
    if (key === 'menu') s.hidden = !s.hidden
    if (key === 'layout') s.Phone = s.Desktop = false
    if (!s.hidden && (key === 'width' || key === 'layout' || key === 'menu')) s[s.width] = true
  },
  check(s) {
    if (s.hidden) return 'Open the menu so you can see how the drinks are arranged.'
    if (s.layout === 'Two columns') return 'The phone still has two columns. Give each drink its own row on small screens.'
    if (s.layout === 'Always stack') return 'Check the wider preview. Keep two columns there.'
    if (!s.Phone || !s.Desktop) return 'Switch widths to verify the other preview with your current layout.'
  },
}

const files = [
  ['html', 'index.html'], ['css', 'styles.css'], ['env', '.env'], ['js', 'menu.js'], ['data', 'staff-notes.txt'],
]
const pack = {
  title: 'Public files', label: 'Build my website',
  initial: site => ({ ...site }),
  view: s => `<div class="lab-buttons">${files.map(([key, name]) => toggle(s, key, name)).join('')}</div>`,
  output: s => s.html ? preview(s, { styled: s.css, open: s.open && s.js }) : box('Local preview', 'Select your entry page to preview the site.'),
  act(s, key) {
    if (key !== 'menu') s.open = false
    else if (!s.js) return 'The button needs its menu script. Include menu.js in the build.'
    else s.open = !s.open
  },
  check(s) {
    if (s.env || s.data) return 'Private notes and environment files do not belong in a public download.'
    if (!s.html || !s.css || !s.js) return 'Include the page, the styles and the menu behavior.'
    if (!s.open) return 'Test the selected files by opening the menu in the preview.'
  },
  download: s => ({ name: 'index.html', text: website(s) }),
}

// User-supplied text is confined to escaped HTML text nodes in the export.
function website(s) {
  const { name, headline, color } = siteDefaults(s)
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)}</title><style>
body{background:#faf6eb;color:${palette[color]};font:1.1rem/1.6 system-ui;text-align:center;margin:12vh auto;padding:1rem;max-width:38rem;overflow-wrap:anywhere}
h1{font:700 clamp(2.5rem,7vw,4rem)/1.15 Georgia,serif}button{background:${palette[color]};color:white;border:0;border-radius:2rem;padding:.8rem 1.6rem;font:inherit;cursor:pointer}
#drinks:not([hidden]){display:grid;gap:1rem;grid-template-columns:1fr 1fr;margin:2rem 0}span{background:white;padding:1rem;border-radius:1rem}b{display:block}
@media(max-width:480px){#drinks:not([hidden]){grid-template-columns:1fr}}
</style></head><body><main><strong>${esc(name)}</strong><h1>${esc(headline)}</h1>
<button aria-expanded="false" aria-controls="drinks">View menu</button>
<div id="drinks" hidden>${beverages}</div><p>Sunday · 8 am to 5 pm</p></main>
<script>
const drinks = document.querySelector('#drinks')
document.querySelector('button').addEventListener('click', function () {
  drinks.hidden = !drinks.hidden
  this.textContent = drinks.hidden ? 'View menu' : 'Hide menu'
  this.setAttribute('aria-expanded', String(!drinks.hidden))
})
</script></body></html>`
}

export const websites = { 'ch-6-1': builder, 'ch-6-2': brief, 'ch-6-3': layout, 'ch-6-4': pack }
