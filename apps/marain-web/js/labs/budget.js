import { action, box, choose, group, list, note, toggle } from './controls.js'

const plans = {
  title: 'Monthly bill simulator', label: 'Check my budget',
  initial: () => ({ batches: 2 }),
  view: s => note('Staff chat costs $20 per month. Each API batch costs $2 extra. These are fictional prices.') +
    group('Review batches', action('less', '− 1 batch', '', s.batches === 0) +
      `<strong>${s.batches}</strong>` + action('more', '+ 1 batch', '', s.batches >= 20)),
  act(s, key) { s.batches += key === 'less' ? -1 : 1 },
  output: s => box(`Monthly total · $${20 + s.batches * 2}`, `$20 chat plan + $${s.batches * 2} API usage. ${s.batches > 5
    ? `$${s.batches * 2 - 10} over budget.` : `$${10 - s.batches * 2} left.`}`),
  check(s) {
    if (s.batches > 5) return 'The chat plan still costs $20. Drop a batch and check the total again.'
    if (s.batches < 5) return 'There is still room for another $2 batch. Try serving more reviews.'
  },
}

const keys = {
  title: 'Practice key console', label: 'Test both services',
  view(s) {
    return note('Fictional credentials only. No real keys or network requests are used.') +
      list([group('Reviews • exposed key', action('revoke', s.revoked ? 'Revoked' : 'Revoke key', '', s.revoked)),
        group('Menu • separate key', action('menu', s.blocked ? 'Reactivate menu key' : 'Disable menu key')),
        choose(s, 'scope', 'New key scope', ['All projects', 'Reviews only']),
        group('Reviews service', action('connect', 'Issue & connect new key', '', !s.scope))])
  },
  act(s, key) {
    if (key === 'revoke') s.revoked = true
    if (key === 'menu') s.blocked = !s.blocked
    if (key === 'connect') s.connected = s.scope
  },
  output: s => box('Service status', `Menu · ${s.blocked ? 'Disconnected' : 'Online'}<br>Reviews · ${s.connected
    ? `Online with new key (${s.connected})` : s.revoked ? 'Disconnected' : 'Using exposed key'}<br>Exposed key · ${s.revoked ? 'Disabled' : 'Still active'}`),
  check(s) {
    if (!s.revoked) return 'The exposed key still works. Revoke it to prevent further use.'
    if (s.blocked) return 'The unrelated menu service is down. Reactivate its independent key.'
    if (!s.connected) return 'Select a scope and connect a replacement for reviews.'
    if (s.connected !== 'Reviews only') return 'The connected key can reach every project. Issue and connect one for reviews only.'
  },
}

const secrets = {
  title: 'Request simulator', label: 'Inspect the build',
  view: s => list([choose(s, 'storage', 'Store the practice key in', ['Frontend bundle', 'Server .env']),
    choose(s, 'request', 'Browser calls', ['AI provider', 'Café server']),
    toggle(s, 'ignored', 'Exclude .env in .gitignore')]),
  output: s => box('Request path', `Browser → ${s.request === 'Café server' ? 'Café server → AI provider' : s.request || '…'}<br>${
    s.storage === 'Frontend bundle' ? 'The browser can see the key.' :
    s.storage ? 'The key stays on the server.' : 'Choose a location for the key.'}`),
  check(s) {
    if (s.storage !== 'Server .env') return 'Anything in a frontend bundle is visible to visitors. Move the key to the server.'
    if (s.request !== 'Café server') return 'Your browser must go through the server so it can use the secret there.'
    if (!s.ignored) return 'The new server file could be added to Git. Exclude it before staging files.'
  },
}

export const bill = (input, output) => (input * 4 + output * 16) * 1000 / 1_000_000
const pricing = {
  title: 'Token budget simulator', label: 'Run cost check',
  initial: () => ({ input: '500', output: '200' }),
  view: s => note('Example rates per million tokens are $4 for input and $16 for output.') +
    list([choose(s, 'input', 'Input per request', ['100', '200', '300', '500']),
      choose(s, 'output', 'Output per reply', ['25', '50', '100', '200'])]),
  output: s => box(`1,000 replies · $${bill(s.input, s.output).toFixed(2)}`,
    `Input costs $${bill(s.input, 0).toFixed(2)}. Output costs $${bill(0, s.output).toFixed(2)}.`),
  check(s) {
    if (+s.input < 200) return 'The answer lost some of its evidence. Restore at least 200 input tokens.'
    if (+s.output < 50) return 'Allow at least 50 tokens for a useful reply.'
    if (bill(s.input, s.output) > 2) return 'Still over $2. Compare the input and output costs and shorten one of them.'
  },
}

export const budget = { 'ch-3-1': plans, 'ch-3-2': keys, 'ch-3-3': secrets, 'ch-3-4': pricing }
