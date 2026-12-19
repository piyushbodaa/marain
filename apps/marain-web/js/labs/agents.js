import { esc } from '../ui.js'
import { action, box, choose, group, kit, list, sortRows, toggle } from './controls.js'

const tools = kit('Tool connections', 'Test the assistant', [
  ['read', 'Read menu', true, 'Give the assistant the menu so it can see the existing words.'],
  ['publish', 'Publish to website', false, 'The owner needs to approve the draft. Disconnect publishing.'],
  ['email', 'Read inbox', false, 'Customer emails are outside the task. Disconnect the inbox.'],
  ['preview', 'Preview draft', true, 'A draft preview lets the owner inspect the proposed change.'],
], s => box('Simulated tool trace',
  (s.read ? 'Read menu → “Ota latte” found.' : 'No menu available to inspect.') + '<br>' +
  (s.preview && s.read ? 'Preview → “Oat latte” ready for review.' : 'No corrected preview yet.') +
  (s.publish || s.email ? '<br>Unrelated access is enabled.' : '')))

const permissions = sortRows('MCP connector simulator', 'Test access', ['None', 'Read', 'Edit'], [
  ['Price sheet', 'Read', 'The assistant needs prices but should leave the price sheet intact.'],
  ['Customer directory', 'None', 'Even read access would expose personal information unrelated to the menu.'],
  ['Menu draft', 'Edit', 'Give the assistant a way to update the draft.'],
  ['Published menu', 'None', 'The live menu stays under the owner’s control.'],
], s => box('Access test', `Fetch prices → ${['Read', 'Edit'].includes(s.row0) ? 'Allowed' : 'Blocked'}<br>
  Write draft → ${s.row2 === 'Edit' ? 'Allowed' : 'Blocked'}<br>
  Extra access → ${[s.row0 === 'Edit', s.row1 && s.row1 !== 'None', s.row3 && s.row3 !== 'None'].filter(Boolean).length} resources`))

const trace = [
  ['Inspect files', 'The link points to /menus. The only matching page is /menu.'],
  ['Patch draft', 'Replaced /menus with /menu in the draft.'],
  ['Check link', 'The draft link opened the menu. The check passed.'],
  ['Request review', 'The café owner has the tested draft. The live site is unchanged.'],
]
const loop = {
  title: 'Agent simulator', label: 'Check the repair',
  initial: () => ({ step: 0 }),
  view: s => box('Task', 'Customers get a missing page when they open the menu.') +
    trace.slice(0, s.step).map(([name, result], i) => box(`${i + 1} · ${name}`, result)).join('') +
    (s.step < trace.length ? group('Next action', [2, 0, 3, 1].map(n => action('step', trace[n][0], n)).join('')) : ''),
  act(s, key, value) {
    if (+value === s.step) s.step++
    else if (+value < s.step) return 'You already have that result. Use it to decide what to do next.'
    else return ['Read the files to diagnose the missing page.', 'Fix the link in the draft first.', 'Verify the new link before requesting review.'][s.step]
  },
  check: s => s.step < trace.length && 'The repair is still in progress. Use the latest result to choose the next action.',
}

const rules = [
  ['Use the café’s spelling in all copy.', 'Project file', 'The spelling rule applies to every change. Keep it with the project.'],
  ['Block access to private files.', 'Permissions', 'A line of text alone cannot enforce this restriction.'],
  ['Follow the annual holiday menu procedure.', 'Skill', 'Load this occasional procedure only when the holiday menu needs it.'],
  ['Explain proposed edits in plain English.', 'Project file', 'Every session benefits from this short instruction.'],
]
const handbook = sortRows('Instruction editor', 'Review my setup', ['Project file', 'Skill', 'Permissions'], rules,
  s => box('AGENTS.md preview', rules.filter((_, i) => s['row' + i] === 'Project file').map(([line]) => line).join('<br>') || 'No project instructions yet.'))

handbook.download = s => ({
  name: 'project-guidance.txt',
  text: rules.filter((_, i) => s['row' + i] === 'Project file').map(([line]) => '- ' + line).join('\n'),
})

const commands = ['pwd', 'ls', 'cd cafe', 'cd ..']
function runCommand(s, raw) {
  const cmd = raw.trim().replace(/\s+/g, ' ')
  const inside = s.path === '~/cafe'
  let result
  if (cmd === 'pwd') {
    result = s.path
    if (inside) s.confirmed = true
  } else if (cmd === 'ls') {
    result = inside ? 'index.html   menu.js   styles.css' : 'cafe/   photos/   downloads/'
    if (inside) s.listed = true
  } else if (cmd === 'cd cafe' && !inside) {
    s.path = '~/cafe'
    result = 'Entered cafe/'
  } else if (cmd === 'cd ..' && inside) {
    s.path = '~'
    result = 'Back in the home folder'
  } else result = 'Practice terminal only. Try ls, pwd or cd with an available folder.'
  s.log = [...s.log, `$ ${cmd}\n${result}`].slice(-5)
  s.command = ''
}

const terminal = {
  title: 'Practice terminal', label: 'Check my location',
  initial: () => ({ path: '~', command: '', log: [] }),
  view: s => `<div class="lab-shell">
    <div aria-live="polite">${esc(s.log.join('\n') || 'Welcome to the café workspace. Try ls to see your folders.')}</div>
    <div><b>${s.path} $</b><input data-field="command" maxlength="60" aria-label="Practice command" autocapitalize="off" spellcheck="false" autocomplete="off">${action('run', 'Run')}</div></div>
    <div class="lab-buttons">${commands.map(cmd => action('shortcut', cmd, cmd)).join('')}</div>`,
  enter: 'run',
  act(s, key, value) { runCommand(s, key === 'run' ? s.command : value) },
  check(s) {
    if (s.path !== '~/cafe') return 'You are in the home folder. Look around with ls, then move into cafe.'
    if (!s.listed) return 'List the files inside the café folder using ls.'
    if (!s.confirmed) return 'Confirm the folder path by running pwd inside cafe.'
  },
}

const folders = {
  Home: 'cafe/ · photos/ · downloads/ · private papers',
  'cafe/': 'index.html · styles.css · menu.js · your own project',
  'downloads/': 'unknown-install.sh · unfamiliar configuration',
}
const session = {
  title: 'Coding CLI simulator', label: 'Start session',
  view: s => list([
    group('Inspect a folder', Object.keys(folders).map(name => action('inspect', name, name)).join('')),
    box(s.folder || 'Folder contents', folders[s.folder] || 'Choose a folder above to inspect it.'),
    toggle(s, 'trust', 'Limit the session to the inspected folder'),
    choose(s, 'mode', 'Access level', ['Read only', 'Edit files']),
    choose(s, 'request', 'First request', ['Redesign the site', 'Explain these files']),
  ]),
  act(s, key, value) {
    if (key === 'inspect') { s.folder = value; s.trust = false }
  },
  check(s) {
    if (s.folder !== 'cafe/') return 'Choose the project you recognize. Other folders include unrelated or unfamiliar files.'
    if (!s.trust) return 'Restrict the session to the project you just inspected.'
    if (s.mode !== 'Read only' || s.request !== 'Explain these files') return 'Ask for a tour with read-only access before suggesting edits.'
  },
  report: s => !session.check(s) ? box('Simulated CLI response', 'index.html holds your menu, styles.css controls its appearance and menu.js opens it. No files changed.') : '',
}

const edits = [
  ['index.html', 'Sunday 8 am–6 pm', 'Sunday 8 am–5 pm'],
  ['prices.html', 'Latte $4', 'Latte $5'],
  ['index.html', 'Weekdays 7 am–6 pm', 'Weekdays 7 am–5 pm'],
  ['footer.html', 'Sunday closes at 6 pm', 'Sunday closes at 5 pm'],
]
const diff = {
  title: 'Diff review', label: 'Check selected changes',
  view: s => list(edits.map(([name, before, after], i) =>
    `<div class="lab-group"><div><b>${name}</b><div class="miss">− ${before}</div><div class="hit">+ ${after}</div></div>
      ${toggle(s, 'edit' + i, `Edit ${i + 1}`)}</div>`)),
  output: s => box('Page preview', edits.map(([, before, after], i) => s['edit' + i] ? after : before).join('<br>')),
  check(s) {
    if (s.edit1 || s.edit2) return 'Compare the request with your preview. Keep the original price and weekday hours.'
    if (!s.edit0 || !s.edit3) return 'Look for the Sunday closing time on the page and in the footer.'
  },
}

const details = [
  ['steps', 'On a phone, tap View menu twice.', true, 'Include exactly what the customer did.'],
  ['story', 'Last week we adjusted the button color.', false, 'The earlier color change is unrelated to this behavior.'],
  ['error', 'TypeError at menu.js:12', true, 'Keep the exact error and location so the assistant has evidence.'],
  ['personal', 'Attach the customer contact list.', false, 'The contact list is private and unnecessary for reproducing this bug.'],
  ['plan', 'Explain the cause and propose a minimal fix before editing.', true, 'Ask the assistant to propose a plan before making changes.'],
]
const handoffText = s => details.filter(([key]) => s[key]).map(([, text]) => text).join(' ')
const handoff = kit('Session summary', 'Check the handoff', details, s => box('Next session', handoffText(s) || 'Select the lines you want to keep.'))
handoff.download = s => ({ name: 'bug-report.txt', text: handoffText(s) })

export const agents = {
  'ch-4-1': tools, 'ch-4-2': permissions, 'ch-4-3': loop, 'ch-4-4': handbook,
  'ch-5-1': terminal, 'ch-5-2': session, 'ch-5-3': diff, 'ch-5-4': handoff,
}
