import type { Visual } from './schema.ts';

// Each entry describes the actual capture. Dates, prices and outputs in a
// recording belong to that session. See apps/marain-web/ARTWORK.md for details.
type Source = readonly [name: string, reference?: string];

function capture(id: string, [source, reference]: Source, caption: string, alt: string, seconds?: number): Visual {
  return { id, source, reference, caption, alt, seconds };
}

const shell = ['Bash · ttyd', 'https://github.com/tsl0922/ttyd'] as const;
const claude = ['Claude Code 2.1.346', 'https://code.claude.com/docs/en/quickstart'] as const;
const commands = ['Claude Code 2.1.346', 'https://code.claude.com/docs/en/commands'] as const;
const chat = ['Qwen2.5 · Llama Chat', 'https://github.com/ggml-org/llama.cpp/tree/master/tools/server'] as const;
const model = ['Qwen2.5 · llama.cpp', 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF'] as const;
const playground = ['TensorFlow Playground', 'https://playground.tensorflow.org/'] as const;
const tokenizer = ['Xenova · The Tokenizer Playground', 'https://huggingface.co/spaces/Xenova/the-tokenizer-playground'] as const;
const git = ['Git', 'https://git-scm.com/docs'] as const;
const editor = ['bat · Project files', 'https://github.com/sharkdp/bat'] as const;
const bill = ['Bill splitter · Chromium'] as const;
const local = ['Marain · Chromium'] as const;
const api = ['llama.cpp · Local API', 'https://github.com/ggml-org/llama.cpp/tree/master/tools/server'] as const;

export const visuals = {
  'terminal': capture('terminal', shell, 'List the files, then read the start of one.',
    'Bash changes into my-website. ls lists app.js, index.html and styles.css. The head command prints the first three lines of index.html.', 9),
  'cli': capture('cli', shell, 'Each program answers the same --version flag.',
    'The terminal shows the installed versions of Git, Node.js and Claude Code after three commands.', 10),
  'claude-code': capture('claude-code', claude, 'Open the project and type a request at the Claude prompt.',
    'In Bash, cd my-website opens the project folder. Running claude starts Claude Code. The request to add a dark mode toggle to the navigation bar is ready to send.', 11),
  'working-directory': capture('working-directory', shell, 'Compare the paths before and after cd.',
    'The second pwd ends in my-website. Running ls there shows the three files in that directory.', 9),
  'diff': capture('diff', git, 'The minus line leaves. The plus line replaces it.',
    'In the Git diff for styles.css, the button background changes from slategray in red to seagreen in green.', 6),
  'compact-command': capture('compact-command', commands, 'Type /compact to see what the command does.',
    'Claude Code offers /compact to summarize a conversation and /autocompact to set the automatic threshold. The menu is open and neither command has run.', 6),
  'git': capture('git', git, 'First find the modified file, then inspect its edits.',
    'git status --short marks styles.css with M. git diff shows the change to the background color.', 7),
  'commit': capture('commit', git, 'The newest snapshot sits at the top of this history.',
    'Git lists three commits for the form, calculation and phone layout. git show lists the file changed by the latest commit.', 8),
  'local-model': capture('local-model', ['Ollama · Qwen2.5', 'https://docs.ollama.com/cli'], 'Run a model already installed on this computer.',
    'ollama list shows a local Qwen2.5 model. After ollama run qwen2.5:0.5b, it answers Paris when asked for the capital of France.', 14),
  'claude-md': capture('claude-md', editor, 'Read the instructions stored beside the app.',
    'The bill splitter’s CLAUDE.md asks for a phone-friendly layout, prices in dollars, a JavaScript syntax check and a plain-language explanation.', 6),
  'console-error': capture('console-error', ['Node.js', 'https://nodejs.org/api/errors.html'], 'Follow the caret to the misspelled variable.',
    'Node reports a ReferenceError on line 3 of split.js. The code declares total but tries to divide totla by people.', 8),

  'ai': capture('ai', playground, 'Watch the network learn to separate two groups of dots.',
    'Training in TensorFlow Playground produces a blue region around the center dots and orange around the outside. The loss graph falls.', 7),
  'llm': capture('llm', chat, 'Watch the model write a sentence, then check its token count.',
    'A local language model writes about a lost key. The statistics below the reply show 27 generated tokens.', 9),
  'next-token-prediction': capture('next-token-prediction', model, 'See which token the model favors after “Peanut butter and”.',
    'A Python query ranks five next tokens from the local Qwen model. Jelly leads at 28.4%, followed by peanut at 20.1% and honey at 9.4%.', 6),
  'model-weights': capture('model-weights', playground, 'Point to a connection to see its learned weight.',
    'TensorFlow Playground displays the value 0.58 for one connection. The thickness and color of each line show its strength and sign.', 6),
  'open-weights': capture('open-weights', ['Qwen · Hugging Face', 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/main'],
    'Find the model files under Files and versions.', 'The Qwen2.5 repository lists downloadable GGUF files with different sizes and a license file.'),
  'multimodal': capture('multimodal', ['SmolVLM · Llama Chat', 'https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF'],
    'Ask a vision model about a photograph.', 'A user attaches Christopher Gower’s desk photo and asks what is on the desk. SmolVLM identifies the laptop.', 25),
  'training-vs-inference': capture('training-vs-inference', ['scikit-learn · Python', 'https://scikit-learn.org/stable/modules/tree.html'],
    'Fit a decision tree, then try two new page counts.', 'The model trains on four labeled lengths. Its predict method classifies 4 pages as short and 301 pages as a book.', 24),
  'chat-wrapper': capture('chat-wrapper', chat, 'Ask a follow-up question in the same conversation.',
    'The user introduces a dog named Coco. When asked for the name in a later message, the model answers Coco.', 11),

  'token': capture('token', tokenizer, 'One long word can span several colored pieces.',
    'The selected tokenizer splits “Unbelievable! The fox jumped.” into eight tokens from 29 characters.', 7),
  'tokenizer': capture('tokenizer', tokenizer, 'Switch from colored text to token IDs.',
    'The GPT-4 tokenizer turns “Red fox.” into three IDs in order, 6161, 39935 and 13.', 6),
  'context-window': capture('context-window', chat, 'Open the context meter to check how much space is left.',
    'The chat’s usage popover shows 98 tokens used in a context window of about 8,190 tokens, with about 8,090 remaining.', 10),
  'prompt': capture('prompt', chat, 'Ask for a specific format and check the result.',
    'The request asks for a two-line poem about rain. The model returns two lines.', 8),
  'system-prompt': capture('system-prompt', chat, 'Set a writing style in the System Message field.',
    'The user opens the plus menu, chooses System Message and types instructions to explain things in one short sentence for a child.', 6),
  'temperature': capture('temperature', model, 'Compare four completions at each temperature.',
    'With temperature zero the model chooses jelly four times. With temperature one it chooses peanut, maple and jelly across the four runs.', 5),
  'hallucination': capture('hallucination', ['Qwen2.5 · Check the Nobel record', 'https://www.nobelprize.org/prizes/literature/1968/summary/'],
    'The model is wrong. Yasunari Kawabata won the 1968 prize.',
    'Qwen accepts the false premise that Shakespeare won a Nobel Prize and invents a year. The Nobel record names Yasunari Kawabata as the 1968 literature laureate.', 10),
  'grounding': capture('grounding', chat, 'Check the reply against the menu in the question.',
    'The prompt supplies prices of $3 for tea and $5 for coffee. The model uses both prices in its reply.', 9),

  'ai-credits': capture('ai-credits', ['Hugging Face · Pricing and billing', 'https://huggingface.co/docs/inference-providers/pricing'],
    'Compare included credits with extra usage.', 'A snapshot of the Inference Providers table shows which plans include monthly credits and which support additional purchases.'),
  'api': capture('api', api, 'Send text to the server and read the JSON it returns.',
    'curl checks the server and sends “Red fox.” to the tokenize endpoint. The local Qwen tokenizer returns three token IDs.', 11),
  'api-key': capture('api-key', api, 'An authorized request succeeds with the key kept out of sight.',
    'The local server returns 401 when the request lacks a key. With the API_KEY variable it returns 200. No key value appears on screen.', 10),
  'env-file': capture('env-file', ['Node.js · Environment variables', 'https://nodejs.org/api/environment_variables.html'],
    'Follow two settings from .env into a running program.', 'A local .env file holds an app name and port. Node loads the file and prints Split the bill and 8080.', 10),
  'gitignore': capture('gitignore', git, 'Watch .env disappear from the list of untracked files.',
    'After adding .env to .gitignore, git status omits .env and git check-ignore confirms the match.', 12),
  'token-pricing': capture('token-pricing', ['Claude Platform · Pricing', 'https://platform.claude.com/docs/en/about-claude/pricing'],
    'Read input and output prices separately. MTok means a million tokens.', 'A snapshot of Anthropic’s pricing table lists different costs for reading and writing tokens. Follow the link for current rates.'),
  'rate-limit': capture('rate-limit', ['GitHub REST API', 'https://docs.github.com/en/rest/rate-limit/rate-limit'],
    'Read the request limit and remaining allowance.', 'GitHub’s rate limit endpoint reports a limit of 60, with 14 requests used and 46 remaining in this session.', 9),
  'ai-harness': capture('ai-harness', commands, 'Explore the commands the app adds around the model.',
    'Typing a slash opens Claude Code commands for working directories, context management and background sessions.', 6),
  'ai-agent': capture('ai-agent', chat, 'Watch an agent use the clock to answer a question.',
    'The agent requests access to a time tool. After approval it reads the returned timestamp and reports the date of the session.', 15),
  'tool-calling': capture('tool-calling', chat, 'See the exact tool requested before it runs.',
    'Llama Chat asks permission to call get_info. After approval the model reports what its browser environment can do.', 14),
  'mcp': capture('mcp', ['Claude Code · MCP', 'https://code.claude.com/docs/en/mcp'], 'Check the connection to a filesystem server.',
    'Claude Code adds a local MCP server scoped to the current directory. The list command shows the files server connected.', 12),
  'agent-loop': capture('agent-loop', chat, 'Follow a question through a tool call and back to the answer.',
    'The model requests the time, receives a timestamp after approval and uses the result to answer the question about the year.', 14),
  'human-in-the-loop': capture('human-in-the-loop', chat, 'The tool waits for a decision.',
    'Llama Chat shows a request to use get_datetime with Allow once and Deny buttons. Playback stops before either option is chosen.', 9),
  'skills-and-rules': capture('skills-and-rules', editor, 'Open a project skill to see when and how to use it.',
    'A SKILL.md file in the project’s skills directory lists checks for splitting a $60 bill and handling a group of zero.', 7),

  'html': capture('html', editor, 'Find the heading, two inputs, button and output in the HTML.',
    'The bill splitter’s index.html contains an h1, labeled number fields, a Calculate button and an output element.', 6),
  'css': capture('css', editor, 'Find the lines that give Calculate its color and rounded corners.',
    'The CSS button rule sets a seagreen background, white text, padding and a border radius.', 6),
  'javascript': capture('javascript', bill, 'Enter $60 and three people, then press Calculate.',
    'The JavaScript in the running bill splitter calculates $20.00 each from a total of $60 and a group size of three.', 5),
  'mini-spec': capture('mini-spec', editor, 'Finish the brief with a result you can test.',
    'BRIEF.md describes the bill splitter, the two inputs, the button and the expected result of $20 per person for a $60 bill.', 5),
  'deployment': capture('deployment', ['curl · marain.fun', 'https://marain.fun/'], 'Check that the published site responds.',
    'A request to marain.fun returns HTTP 200. A second request retrieves the title of the deployed page.', 9),
  'state': capture('state', ['TodoMVC · JavaScript', 'https://todomvc.com/examples/javascript-es6/dist/'], 'Check off an item and watch the count change.',
    'After two tasks are added, Buy milk is checked off and Walk the dog stays active. The counter reads one item left.', 7),
  'local-storage': capture('local-storage', local, 'Reload Marain and check the saved lesson.',
    'The user bookmarks the first lesson in Marain. After a reload the same browser still shows it in Saved lessons.', 7),
  'mvp': capture('mvp', bill, 'Two inputs and one action are enough to split a bill.',
    'The running calculator shows a $48 bill divided among four people, giving $12.00 each.'),
  'frontend-backend': capture('frontend-backend', ['Marain · Local server'], 'Ask the same server for a web page and its data.',
    'One request returns the Marain HTML title. A second reads the curriculum JSON, showing the first phrasebook term and the count of 50 terms.', 13),
  'mobile-preview': capture('mobile-preview', ['Chrome for Developers · Device Mode', 'https://developer.chrome.com/docs/devtools/device-mode'],
    'Change the viewport size in the toolbar above the page.', 'Google’s Chrome DevTools screenshot shows the device dimensions, zoom setting and a page preview beside its HTML.'),
  'backup': capture('backup', shell, 'List the contents of the finished archive.',
    'The zip command copies the HTML, CSS and JavaScript files. Listing backup.zip confirms all three files are present.', 9),

  'right-tool': capture('right-tool', ['JavaScript · Node.js', 'https://nodejs.org/'], 'Use arithmetic for an exact total.',
    'A JavaScript program adds 12, 8.50 and 5. Running it in Node prints 25.50.', 7),
  'live-search': capture('live-search', ['Nobel Prize API', 'https://api.nobelprize.org/2.1/nobelPrize/lit/1968'],
    'Look up the winner directly in the Nobel Prize records.', 'A live API request for the 1968 literature prize returns Yasunari Kawabata.', 12),
  'model-tiers': capture('model-tiers', ['Ollama · Qwen2.5', 'https://ollama.com/library/qwen2.5'], 'Compare model sizes within one family.',
    'The Ollama library lists several sizes of Qwen2.5, from 0.5 billion parameters upward, with their download sizes and context lengths.'),
  'project-keys': capture('project-keys', api, 'Removing one local key leaves the other project working.',
    'Both project keys succeed at first. After the café key is unset in the shell, its request returns 401 while the shop still gets 200. This only removes the local variable.', 16),
  'read-access': capture('read-access', ['Claude Code · Permissions', 'https://code.claude.com/docs/en/permissions'],
    'Find the files this project denies Claude permission to read.', 'The Deny tab in Claude Code lists rules for reading .env and files matching .env.*.', 8),
  'command-review': capture('command-review', shell, 'Read the help text before using an unfamiliar command.',
    'ls lists the project files. Running rm --help displays its purpose without removing any files.', 7),
  'folder-trust': capture('folder-trust', ['Claude Code · Workspace trust', 'https://code.claude.com/docs/en/security'],
    'Check the folder path before deciding whether to trust it.', 'Claude Code identifies the my-website directory and offers to exit or trust the folder. Exit is selected.'),
  'fresh-browser': capture('fresh-browser', local, 'Compare the same page in a fresh browser profile.',
    'Marain’s Saved lessons page shows an empty reading list in a browser profile with no previous progress.'),
};
