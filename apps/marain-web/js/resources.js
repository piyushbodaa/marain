import { icon } from './icons.js'
import { esc, inline } from './ui.js'

export const resourceCategories = {
  all: 'All',
  starter: 'Start here',
  videos: 'Videos',
  courses: 'Courses',
  playgrounds: 'Playgrounds',
  guides: 'Prompting & safety',
  tools: 'Tools & docs',
  reading: 'Reading & benchmarks',
}

export const resources = [
  {
    id: '3blue1brown-nn',
    title: 'Neural Networks & Deep Learning',
    source: '3Blue1Brown',
    url: 'https://www.3blue1brown.com/topics/neural-networks',
    category: 'videos',
    format: 'Video series',
    cost: 'Free',
    unit: 1,
    starter: true,
    summary: 'Visual, intuition-first series explaining neural networks, gradient descent, transformers, and attention without assuming a math background.',
    tags: ['neural networks', 'transformers', 'attention', 'deep learning', 'visual'],
  },
  {
    id: 'karpathy-deep-dive',
    title: 'Deep Dive into LLMs like ChatGPT',
    source: 'Andrej Karpathy',
    url: 'https://www.youtube.com/watch?v=7xTGNNLPyMI',
    category: 'videos',
    format: 'Video · 3h 31m',
    cost: 'Free',
    unit: 1,
    starter: true,
    summary: 'A clear, end-to-end tour of how modern language models are trained—from web text and tokenization to hallucinations and reinforcement learning.',
    tags: ['llm', 'pretraining', 'tokenization', 'hallucination', 'rlhf'],
  },
  {
    id: 'karpathy-intro-llms',
    title: 'Intro to Large Language Models',
    source: 'Andrej Karpathy',
    url: 'https://www.youtube.com/watch?v=zjkBMFhNj_g',
    category: 'videos',
    format: 'Video · 1h',
    cost: 'Free',
    unit: 1,
    starter: true,
    summary: 'Brisk one-hour overview of what an LLM actually is, how it behaves as a reasoning engine, and the main safety risks to watch for.',
    tags: ['llm', 'beginner', 'overview', 'security', 'weights'],
  },
  {
    id: 'elements-of-ai',
    title: 'Elements of AI',
    source: 'University of Helsinki & MinnaLearn',
    url: 'https://www.elementsofai.com/',
    category: 'courses',
    format: 'Free course',
    cost: 'Free',
    unit: 1,
    starter: true,
    summary: 'Non-technical university course designed for complete beginners, combining plain-English chapters with short exercises on what AI can and cannot do.',
    tags: ['beginner', 'course', 'foundations', 'no-code'],
  },
  {
    id: 'google-mlcc',
    title: 'Machine Learning Crash Course',
    source: 'Google for Developers',
    url: 'https://developers.google.com/machine-learning/crash-course',
    category: 'courses',
    format: 'Interactive course',
    cost: 'Free',
    unit: 1,
    summary: 'Self-paced modules with animated diagrams and practice exercises covering classification, neural networks, fairness, and language models.',
    tags: ['machine learning', 'classification', 'llm', 'google'],
  },
  {
    id: 'huggingface-learn',
    title: 'Hugging Face Learn (LLMs, Context & Agents)',
    source: 'Hugging Face',
    url: 'https://huggingface.co/learn',
    category: 'courses',
    format: 'Free courses',
    cost: 'Free',
    unit: 4,
    summary: 'Hands-on open courses covering language models, context engineering, AI agents, and open-source tooling.',
    tags: ['agents', 'llm', 'context', 'open source', 'course'],
  },
  {
    id: 'fastai-course',
    title: 'Practical Deep Learning for Coders',
    source: 'fast.ai',
    url: 'https://course.fast.ai/',
    category: 'courses',
    format: 'Video course & book',
    cost: 'Free',
    unit: 7,
    summary: 'Top-down, project-driven course for learners ready to move beyond chat tools and train real models in Python.',
    tags: ['deep learning', 'python', 'pytorch', 'hands-on'],
  },
  {
    id: 'tensorflow-playground',
    title: 'TensorFlow Playground',
    source: 'Google',
    url: 'https://playground.tensorflow.org/',
    category: 'playgrounds',
    format: 'Interactive playground',
    cost: 'Free · No login',
    unit: 1,
    starter: true,
    summary: 'Watch a small neural network learn to separate patterns live in your browser by tweaking layers, features, and connection weights.',
    tags: ['neural networks', 'weights', 'training', 'visual', 'sandbox'],
  },
  {
    id: 'tokenizer-playground',
    title: 'The Tokenizer Playground',
    source: 'Xenova · Hugging Face Spaces',
    url: 'https://huggingface.co/spaces/Xenova/the-tokenizer-playground',
    category: 'playgrounds',
    format: 'Interactive playground',
    cost: 'Free · No login',
    unit: 2,
    starter: true,
    summary: 'Paste any text and inspect how different AI tokenizers slice words into colored subword tokens and numeric IDs.',
    tags: ['tokens', 'tokenizer', 'subword', 'context', 'sandbox'],
  },
  {
    id: 'transformer-explainer',
    title: 'Transformer Explainer',
    source: 'Polo Club of Data Science',
    url: 'https://poloclub.github.io/transformer-explainer/',
    category: 'playgrounds',
    format: 'Interactive playground',
    cost: 'Free · No login',
    unit: 2,
    starter: true,
    summary: 'Run GPT-2 directly in your browser to inspect embeddings, attention heads, temperature sliders, and next-token probabilities step by step.',
    tags: ['transformer', 'attention', 'temperature', 'next-token', 'gpt'],
  },
  {
    id: 'teachable-machine',
    title: 'Teachable Machine',
    source: 'Google Creative Lab',
    url: 'https://teachablemachine.withgoogle.com/',
    category: 'playgrounds',
    format: 'Interactive playground',
    cost: 'Free · No login',
    unit: 1,
    summary: 'Train your own image, sound, or pose classifier in minutes directly in your browser—no code or account required.',
    tags: ['classification', 'training', 'no-code', 'vision', 'audio'],
  },
  {
    id: 'arena-ai',
    title: 'Arena (formerly LMArena)',
    source: 'Arena',
    url: 'https://arena.ai/',
    category: 'playgrounds',
    format: 'Model comparison',
    cost: 'Free',
    unit: 1,
    summary: 'Send a prompt to two anonymous AI models side by side, vote on the clearer answer, and explore community preference leaderboards.',
    tags: ['models', 'comparison', 'benchmark', 'evaluation', 'chat'],
  },
  {
    id: 'learn-git-branching',
    title: 'Learn Git Branching',
    source: 'Peter Cottle',
    url: 'https://learngitbranching.js.org/',
    category: 'playgrounds',
    format: 'Interactive sandbox',
    cost: 'Free · No login',
    unit: 5,
    summary: 'Visual, step-by-step Git challenges that let you practice commits, branches, and safe undos before touching real project files.',
    tags: ['git', 'commits', 'version control', 'terminal', 'sandbox'],
  },
  {
    id: 'claude-prompt-guide',
    title: 'Prompt Engineering Overview',
    source: 'Anthropic · Claude Docs',
    url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview',
    category: 'guides',
    format: 'Official guide',
    cost: 'Free',
    unit: 2,
    starter: true,
    summary: 'Practical guide to writing clearer instructions, supplying worked examples, structuring context, and deciding when prompting is enough.',
    tags: ['prompting', 'claude', 'examples', 'system prompt'],
  },
  {
    id: 'openai-prompt-guide',
    title: 'Prompt Engineering Guide',
    source: 'OpenAI API Docs',
    url: 'https://developers.openai.com/api/docs/guides/prompt-engineering',
    category: 'guides',
    format: 'Official guide',
    cost: 'Free',
    unit: 2,
    summary: 'Concrete tactics for writing unambiguous prompts, grounding replies in source text, and splitting big jobs into reliable steps.',
    tags: ['prompting', 'openai', 'grounding', 'structured output'],
  },
  {
    id: 'gemini-prompt-guide',
    title: 'Prompt Design Strategies',
    source: 'Google AI Studio Docs',
    url: 'https://aistudio.google.com/docs/prompting-strategies',
    category: 'guides',
    format: 'Official guide',
    cost: 'Free',
    unit: 2,
    summary: 'Clear examples of system instructions, few-shot prompting, formatting constraints, and combining text with images or files.',
    tags: ['prompting', 'gemini', 'multimodal', 'few-shot'],
  },
  {
    id: 'anthropic-effective-agents',
    title: 'Building Effective Agents',
    source: 'Anthropic Research',
    url: 'https://www.anthropic.com/research/building-effective-agents',
    category: 'guides',
    format: 'Engineering guide',
    cost: 'Free',
    unit: 4,
    starter: true,
    summary: 'Plain-English breakdown of when a simple workflow beats an autonomous agent, plus dependable patterns for tool use and human checks.',
    tags: ['agents', 'workflows', 'tool calling', 'human-in-the-loop', 'harness'],
  },
  {
    id: 'owasp-llm-top10',
    title: 'OWASP Top 10 for LLM Applications',
    source: 'OWASP GenAI Security Project',
    url: 'https://genai.owasp.org/llm-top-10/',
    category: 'guides',
    format: 'Security guide',
    cost: 'Free · Open',
    unit: 3,
    summary: 'Accessible reference to real-world AI risks—prompt injection, leaked secrets, unreliable outputs, and over-permissioned tools.',
    tags: ['security', 'safety', 'prompt injection', 'api keys', 'permissions'],
  },
  {
    id: 'ollama',
    title: 'Ollama',
    source: 'Ollama',
    url: 'https://ollama.com/',
    category: 'tools',
    format: 'Local AI runtime',
    cost: 'Free · Open source',
    unit: 3,
    starter: true,
    summary: 'Download and run open-weights AI models privately on your own computer—no API keys, monthly bills, or cloud accounts needed.',
    tags: ['local model', 'open weights', 'cli', 'offline', 'privacy'],
  },
  {
    id: 'mcp-docs',
    title: 'Model Context Protocol (MCP)',
    source: 'Model Context Protocol',
    url: 'https://modelcontextprotocol.io/',
    category: 'tools',
    format: 'Protocol docs',
    cost: 'Free · Open standard',
    unit: 4,
    summary: 'Official documentation for the open standard that connects AI assistants safely to local folders, tools, and external apps.',
    tags: ['mcp', 'tools', 'connectors', 'agents', 'permissions'],
  },
  {
    id: 'claude-code-docs',
    title: 'Claude Code Quickstart',
    source: 'Anthropic',
    url: 'https://code.claude.com/docs/en/quickstart',
    category: 'tools',
    format: 'CLI docs',
    cost: 'Docs free',
    unit: 5,
    summary: 'Official setup guide covering terminal workflows, permission rules, slash commands, and `CLAUDE.md` project instructions.',
    tags: ['claude code', 'cli', 'terminal', 'claude.md', 'permissions'],
  },
  {
    id: 'mdn-learn-web',
    title: 'Learn Web Development',
    source: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
    category: 'tools',
    format: 'Reference & tutorials',
    cost: 'Free · Open',
    unit: 6,
    summary: 'Friendly, authoritative tutorials for HTML, CSS, JavaScript, and browser storage when inspecting or polishing AI-built websites.',
    tags: ['html', 'css', 'javascript', 'web', 'local storage'],
  },
  {
    id: 'github-pages',
    title: 'GitHub Pages Quickstart',
    source: 'GitHub Docs',
    url: 'https://docs.github.com/en/pages/quickstart',
    category: 'tools',
    format: 'Hosting guide',
    cost: 'Free hosting',
    unit: 6,
    summary: 'Step-by-step instructions for publishing a static HTML website online for free straight from a GitHub repository.',
    tags: ['deployment', 'hosting', 'github', 'website', 'static'],
  },
  {
    id: 'huggingface-models',
    title: 'Hugging Face Model Hub',
    source: 'Hugging Face',
    url: 'https://huggingface.co/models',
    category: 'tools',
    format: 'Model directory',
    cost: 'Free to browse',
    unit: 3,
    summary: 'Explore open-weights language, vision, and audio models along with model cards, licenses, and hardware requirements.',
    tags: ['open weights', 'models', 'licenses', 'weights', 'hub'],
  },
  {
    id: 'illustrated-transformer',
    title: 'The Illustrated Transformer',
    source: 'Jay Alammar',
    url: 'https://jalammar.github.io/illustrated-transformer/',
    category: 'reading',
    format: 'Visual essay',
    cost: 'Free',
    unit: 2,
    starter: true,
    summary: 'Celebrated visual walkthrough showing step by step how transformer models turn input words into contextual predictions.',
    tags: ['transformer', 'attention', 'embeddings', 'visual', 'essay'],
  },
  {
    id: 'artificial-analysis',
    title: 'Artificial Analysis',
    source: 'Artificial Analysis',
    url: 'https://artificialanalysis.ai/',
    category: 'reading',
    format: 'Benchmarks & pricing',
    cost: 'Free',
    unit: 3,
    summary: 'Independent side-by-side comparisons of AI model quality, output speed, context length, and per-token API pricing.',
    tags: ['pricing', 'tokens', 'benchmarks', 'latency', 'models'],
  },
  {
    id: 'simon-willison-llms',
    title: 'Simon Willison on LLMs',
    source: 'Simon Willison’s Weblog',
    url: 'https://simonwillison.net/tags/llms/',
    category: 'reading',
    format: 'Field notes',
    cost: 'Free',
    unit: 5,
    summary: 'Clear, grounded notes on practical LLM tools, prompt injection, local models, and real-world coding with AI without hype.',
    tags: ['blog', 'coding', 'prompt injection', 'local models', 'practical'],
  },
  {
    id: 'one-useful-thing',
    title: 'One Useful Thing',
    source: 'Ethan Mollick',
    url: 'https://www.oneusefulthing.org/',
    category: 'reading',
    format: 'Essays',
    cost: 'Free archive',
    unit: 1,
    summary: 'Accessible essays on working thoughtfully with AI for writing, learning, teaching, and everyday decisions.',
    tags: ['essays', 'learning', 'work', 'practical', 'beginner'],
  },
]

const groupOrder = ['videos', 'courses', 'playgrounds', 'guides', 'tools', 'reading']

export function filterResources(items, { category = 'all', query = '' } = {}) {
  const normalise = text => text.toLowerCase().replace(/[-– ]/g, '')
  const needle = normalise(query.trim())
  return items.filter(item => {
    const inCategory = category === 'all' || (category === 'starter' ? Boolean(item.starter) : item.category === category)
    if (!inCategory) return false
    if (!needle) return true
    const haystack = [item.title, item.source, item.format, item.cost, item.summary, ...(item.tags ?? [])]
    return haystack.some(field => field && normalise(field).includes(needle))
  })
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function unitTitle(units, number) {
  const match = units?.find(u => u.number === number)
  return match ? `Unit ${number} · ${match.project.title}` : `Unit ${number}`
}

function resourceCard(item, units) {
  const host = hostOf(item.url)
  return `<article class="panel resource-card">
    <div class="resource-top">
      <span class="resource-format">${esc(item.format)}</span>
      ${item.starter ? '<span class="resource-pick">Start here</span>' : ''}
      <span class="resource-cost">${esc(item.cost)}</span>
    </div>
    <h3><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${inline(item.title)} ${icon('external', 16)}</a></h3>
    <div class="resource-source">${esc(item.source)}</div>
    <p>${inline(item.summary)}</p>
    <div class="resource-foot">
      ${item.unit ? `<a class="resource-unit" href="/#learn/${item.unit}">Pairs with ${esc(unitTitle(units, item.unit))}</a>` : '<span></span>'}
      <a class="resource-host" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(host)} ↗</a>
    </div>
  </article>`
}

export function resourceList(view, units = []) {
  const matches = filterResources(resources, view)
  if (!matches.length) {
    return `<div class="empty">
      <h2 role="status">No matching resources</h2>
      <p>Try a broader keyword or clear the topic filter.</p>
      <button class="outline" data-action="clear-resources">Reset filters</button>
    </div>`
  }

  const countText = `${matches.length} ${matches.length === 1 ? 'resource' : 'resources'}`
  const grouped = view.category === 'all' && !view.query.trim()
  if (!grouped) {
    return `<p class="muted" role="status">${countText}</p>
      <div class="resource-grid">${matches.map(item => resourceCard(item, units)).join('')}</div>`
  }

  const sections = groupOrder.map(key => {
    const items = matches.filter(item => item.category === key)
    if (!items.length) return ''
    return `<section class="resource-group">
      <div class="row resource-group-head">
        <h2>${esc(resourceCategories[key])}</h2>
        <span>${items.length}</span>
      </div>
      <div class="resource-grid">${items.map(item => resourceCard(item, units)).join('')}</div>
    </section>`
  }).join('')

  return `<p class="muted" role="status">${countText} across ${groupOrder.length} categories</p>${sections}`
}

export function resourcesPage(view, units = []) {
  return `<section class="resources-page narrow">
    <div class="page-title">
      <h1>AI resources</h1>
      <p>Curated free guides, videos, courses, and interactive playgrounds to deepen what you practice in Marain. Pick <strong>Start here</strong> if you’re new to AI.</p>
    </div>
    <div class="tags categories" role="group" aria-label="Resource category">
      ${Object.entries(resourceCategories).map(([key, name]) =>
        `<button data-resource-topic="${key}" aria-pressed="${view.category === key}">${esc(name)}</button>`).join('')}
    </div>
    <label class="search">${icon('search', 21)}
      <input type="search" data-search="resources" aria-label="Search resources" placeholder="Search guides, videos, courses, or tools" value="${esc(view.query)}"></label>
    <div id="resource-list">${resourceList(view, units)}</div>
    <aside class="panel resource-note">
      <p>Links open independent third-party sites in a new tab. Marain isn’t affiliated with these organizations, and availability or free tiers can change over time.</p>
      <a class="text-btn" href="https://github.com/piyushbodaa/marain/issues" target="_blank" rel="noopener noreferrer">Suggest a resource or report a broken link ${icon('external', 16)}</a>
    </aside>
  </section>`
}
