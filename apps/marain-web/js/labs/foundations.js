import { esc, meter } from '../ui.js'
import { action, box, choose, field, group, kit, list, note } from './controls.js'

const reviews = [
  'Loved the cold brew!',
  'Still waiting for my order.',
  'My coffee was cold again.',
  'Your staff made my morning.',
]
const tests = [
  ['Still waiting for my coffee.', 'Upset'],
  ['Loved today’s cold brew.', 'Happy'],
  ['You made my morning!', 'Happy'],
  ['Cold coffee again. Disappointing.', 'Upset'],
]

const words = text => new Set(text.toLowerCase().match(/[a-z]+/g).filter(w => w.length > 2))
function overlap(a, b) {
  const tokens = words(a)
  return [...words(b)].filter(w => tokens.has(w)).length
}

// One nearest neighbour, using a word overlap count. Labels come from the learner.
export function classify(s, text) {
  const scores = reviews.map(example => overlap(text, example))
  const max = Math.max(...scores)
  const index = scores.indexOf(max)
  const rule = words(text).has('cold') ? 'Upset' : 'Happy'
  if (!max || scores.lastIndexOf(max) !== index) return { rule, prediction: 'Unsure' }
  return { rule, prediction: s['r' + index], example: reviews[index] }
}

export function predictions(s) {
  return tests.map(([text, expected]) => ({ text, expected, ...classify(s, text) }))
}

const filter = {
  title: 'Label the reviews', label: 'Test my filter',
  initial: () => ({ probe: 'I hated the cold brew.' }),
  explore(s) {
    const { rule, prediction, example } = classify(s, s.probe)
    return box(`Rule · ${rule}  /  Your model · ${prediction}`, example
      ? `Closest training review · “${example}”`
      : 'No single example stands out. Try using words from a training review.')
  },
  view(s) {
    const n = reviews.filter((_, i) => s['r' + i]).length
    return `<div class="lab-count">${meter(n, reviews.length, 'Reviews labeled')}<b>${n} of 4 labeled</b></div>` +
      list(reviews.map((text, i) => choose(s, 'r' + i, `“${text}”`, ['Happy', 'Upset'])))
  },
  check(s) {
    const results = predictions(s)
    if (results.some(r => !r.prediction)) return 'Label each of the four training reviews first.'
    const miss = results.find(r => r.prediction !== r.expected)
    if (miss) return `Your model matched this example to a new review. Check the label on “${miss.example}” and test again.`
  },
  report(s) {
    const results = predictions(s)
    if (results.some(r => !r.prediction)) return ''
    const score = key => results.filter(r => r[key] === r.expected).length
    const cell = (value, expected) => `<td class="${value === expected ? 'hit' : 'miss'}">${value === expected ? '✓' : '✕'} ${value}</td>`
    return `<table class="predictions"><caption>Results on four unseen reviews</caption>
      <thead><tr><th scope="col">New review</th><th scope="col">Rule · ${score('rule')}/4</th><th scope="col">Yours · ${score('prediction')}/4</th></tr></thead>
      <tbody>${results.map(r => `<tr><th scope="row">${r.text}</th>${cell(r.rule, r.expected)}${cell(r.prediction, r.expected)}</tr>`).join('')}</tbody></table>
      ${note('The rule flags both cold drinks and misses the wait. Your model compares words with the examples you labeled.')}
      ${score('prediction') === tests.length ? `<div class="probe">
        ${field(s, 'probe', 'Can you fool your filter? Try your own review.', 160)}
        <div data-probe aria-live="polite">${filter.explore(s)}</div>
        ${note('A customer can love or hate the same drink. What happens if you change only that word?')}
      </div>` : ''}`
  },
}

const openings = [['Sorry', 60], ['Thanks', 40]]
const continuations = {
  Sorry: [[' about', 70], [' for', 30]],
  Thanks: [[' for', 80], [' so', 20]],
  'Sorry about': [[' the wait.', 75], [' the delay.', 25]],
  'Sorry for': [[' the mix-up.', 65], [' the delay.', 35]],
  'Thanks for': [[' waiting.', 55], [' your patience.', 45]],
  'Thanks so': [[' much.', 95], [' very much.', 5]],
}
const replies = {
  title: 'Next-token simulator', label: 'Compare replies',
  initial: () => ({ draft: '', replies: [] }),
  view(s) {
    const next = s.draft ? continuations[s.draft] : openings
    return box('Customer', '“I’ve been waiting for ten minutes.”') +
      s.replies.map((text, i) => box(`Reply ${i + 1}`, esc(text))).join('') +
      (s.replies.length < 2 ? box('Your draft', esc(s.draft || '…')) +
        (next ? group('Pick the next piece', next.map(([chunk, odds]) =>
          action('append', `${chunk.trim()} · ${odds}%`, chunk)).join('')) :
          group('End of reply', action('keep', 'Keep reply') + action('clear', 'Rewrite'))) : '') +
      note('Illustrative probabilities. Each choice represents one or more tokens.')
  },
  act(s, key, value) {
    if (key === 'append') s.draft += value
    if (key === 'keep' && s.replies.includes(s.draft)) return 'You made the same reply twice. Select Rewrite and choose a different path.'
    if (key === 'keep') s.replies.push(s.draft)
    if (key !== 'append') s.draft = ''
  },
  check: s => s.replies.length < 2 && 'Finish and keep two different replies so you can compare them.',
}

const models = ['Fast · 1', 'Expert · 4', 'Local · 0']
const jobs = ['Sort 200 public reviews in seconds', 'Reason through a complex supplier dispute', 'Summarize a private journal offline']
const costs = s => jobs.reduce((sum, _, i) => sum + (s['job' + i] === models[1] ? 4 : s['job' + i] === models[0] ? 1 : 0), 0)
const routing = {
  title: 'Model planner', label: 'Run the jobs',
  view: s => note('In this simulation, Fast handles bulk work, Expert handles complex reasoning and Local handles short tasks offline on a slow laptop. Prices are in credits.') +
    list(jobs.map((job, i) => choose(s, 'job' + i, job, models))),
  output: s => box('Total cost', `${costs(s)} of 5 credits`),
  check(s) {
    if (jobs.some((_, i) => !s['job' + i])) return 'Assign all three jobs to see if they fit.'
    if (s.job2 !== models[2]) return 'The journal must stay on the laptop. Which option works without an internet connection?'
    if (s.job1 !== models[1]) return 'The dispute needs the model that can reason through several constraints.'
    if (costs(s) > 5) return 'Over budget. Try a cheaper model for the bulk reviews.'
    if (s.job0 !== models[0]) return 'The laptop is too slow for this many reviews. Choose a model built for speed.'
  },
}

const chat = kit('Chat simulator', 'Send the request', [
  ['history', 'Earlier message · Sunday at 6 pm', true, 'The question is missing a time. Attach the earlier message.'],
  ['schedule', 'Hours tool · Sunday 8 am–5 pm', true, 'Supply a source for opening hours so the assistant can compare the times.'],
  ['contacts', 'Customer address book', false, 'Remove the address book. A question about hours needs no contact details.'],
  ['write', 'Permission to change hours', false, 'Remove edit access. The customer only needs a lookup.'],
], s => box('Simulated answer', !s.history ? 'Which day and time do you mean?' :
  !s.schedule ? 'I need the café’s Sunday hours to check.' : 'The café closes at 5 pm on Sunday, an hour before you arrive.') +
  (s.contacts || s.write ? note('The app is also sharing unnecessary access.') : ''))

export const foundations = { 'ch-1-1': filter, 'ch-1-2': replies, 'ch-1-3': routing, 'ch-1-4': chat }
