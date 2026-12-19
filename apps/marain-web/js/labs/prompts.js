import { esc, meter } from '../ui.js'
import { box, field, kit, note, toggle } from './controls.js'

// Greedy longest match with a single-code-point fallback for unfamiliar text.
const vocabulary = ['latte', 'please', 'today', 'menu', 'cold', 'brew', 'oat', 'and', 'our', 'on', 'is']
export function tokenize(text) {
  const pieces = []
  while (text) {
    const piece = vocabulary.find(word => text.startsWith(word)) ?? String.fromCodePoint(text.codePointAt(0))
    pieces.push(piece)
    text = text.slice(piece.length)
  }
  return pieces
}

const tokens = {
  title: 'Token counter', label: 'Check the menu',
  initial: () => ({ menu: 'on our menu today: cold brew and oat latte!' }),
  view: s => field(s, 'menu', 'Edit the menu', 95),
  output(s) {
    const parts = tokenize(s.menu)
    return box(`${parts.length} / 8 tokens`, `<div class="token-stream">${parts.map(t =>
      `<span>${t === ' ' ? '␣' : esc(t)}</span>`).join('')}</div>`) +
      note('This small practice vocabulary splits unfamiliar words into characters. Each ␣ marks a space.')
  },
  check(s) {
    if (!/\bcold brew\b/i.test(s.menu) || !/\boat latte\b/i.test(s.menu)) return 'Keep both drink names intact, including the space in each name.'
    if (tokenize(s.menu).length > 8) return 'Still over eight. Try lowercase words and a single space between drinks.'
  },
}

const docs = [
  ['hours', 'Sunday hours · 8 am–5 pm', 20],
  ['story', 'Our founding story', 40],
  ['pickup', 'Pickup ends at closing time', 30],
  ['menu', 'Full seasonal menu', 55],
]
const context = kit('Context window', 'Test the request', docs.map(([key, label, count]) => [
  key, `${label} · ${count} tokens`, key === 'hours' || key === 'pickup',
  { hours: 'What time does the café close? Add the hours.', pickup: 'Check if pickup is allowed after closing.',
    story: 'Remove the founding story to leave room for the reply.', menu: 'The seasonal menu uses 55 tokens. Keep only the notes needed for pickup.' }[key],
]), s => {
  const used = docs.reduce((total, [key, , count]) => total + (s[key] ? count : 0), 25)
  return box(`${used} / 100 tokens used`, `${meter(used, 100, 'Context used')}Question uses 25 tokens. ${used > 100
    ? `Over by ${used - 100}.` : `${100 - used} left for a reply.`}`)
})
context.report = s => s.hours && s.pickup && !s.menu && !s.story
  ? box('Grounded answer', 'Pickup ends at 5 pm on Sundays. Please collect your latte before closing.') : ''

const requirements = [
  ['Audience', /\b(customer|guest|visitor|patron|regular|client|diner|shopper)s?\b/i, 'Say who will read the reply, such as a customer.'],
  ['Sunday', /\bsun(day)?\b/i, 'Include the day so weekday hours do not creep into the draft.'],
  ['Closing time', /\b(5(?::00)?\s*p\.?m|17:00|five\s*p\.?m)\b/i, 'Include the confirmed closing time of 5 pm.'],
  ['Warm tone', /\b(warm(ly)?|friendly|kind(ly)?|welcoming)\b/i, 'Give the assistant a tone. Try “warm” or “friendly”.'],
  ['One sentence', /\b(one|1|single)[ -]sentence\b/i, 'Specify the length as one sentence.'],
]
const prompt = {
  title: 'Prompt editor', label: 'Check my prompt',
  initial: () => ({ prompt: 'Write something nice.' }),
  view: s => field(s, 'prompt', 'Your instructions', 450, true) + note('Use fictional details. This local checker looks for specific words and numbers.'),
  output: s => `<div class="lab-buttons">${requirements.map(([name, pattern]) =>
    pattern.test(s.prompt) ? `<span class="criterion hit">✓ ${name}</span>` : `<span class="criterion">○ ${name}</span>`).join('')}</div>`,
  check: s => requirements.find(([, pattern]) => !pattern.test(s.prompt))?.[2],
  report: s => requirements.every(([, pattern]) => pattern.test(s.prompt))
    ? box('Example reply to compare', 'We’d love to see you before we close at 5 pm on Sunday!') : '',
  download: s => ({ name: 'customer-prompt.txt', text: s.prompt }),
}

const claims = [
  ['open', 'We open at 8 am on Sunday.', 'Opening time unconfirmed.'],
  ['close', 'We close at 7 pm.', 'We close at 5 pm.'],
  ['wheel', 'The entrance is step-free.', 'Entrance details unconfirmed.'],
  ['parking', 'Parking is free.', 'Please check parking costs before visiting.'],
]
const verify = {
  title: 'Source check', label: 'Check corrections',
  view: s => box('Posted notice', 'Sunday · 8 am to 5 pm. Step-free entrance on Oak Street.') +
    note('Select any claim to replace it in the draft. Select it again to undo.') +
    `<div class="lab-buttons">${claims.map(([key, line]) => toggle(s, key, line)).join('')}</div>`,
  output: s => box('Your revised draft', claims.map(([key, line, correction]) => s[key] ? correction : line).join(' ')),
  check(s) {
    if (s.open || s.wheel) return 'The opening time and step-free entrance appear in the notice. Keep those claims.'
    if (!s.close) return 'Compare the closing time in the notice with the one in the draft.'
    if (!s.parking) return 'The notice says nothing about parking. Remove that promise.'
  },
}

export const prompts = { 'ch-2-1': tokens, 'ch-2-2': context, 'ch-2-3': prompt, 'ch-2-4': verify }
