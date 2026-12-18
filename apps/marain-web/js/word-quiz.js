import { inline, meter } from './ui.js'

// Each scenario lists its answer first. The answer ID also identifies the question.
const scenarios = [
  ['You type “Explain rain to a five-year-old.” What is that instruction called?', 'prompt', 'web-output', 'web-citation', 'web-memory'],
  ['A chatbot confidently quotes a book that never existed. What happened?', 'hallucination', 'web-retrieval', 'web-stream', 'web-pretrain'],
  ['A chat gets too long for the model to see all the earlier messages. Which limit did it hit?', 'context-window', 'rate-limit', 'temperature', 'web-latency'],
  ['An assistant reads a photo and answers a spoken question about it. What kind of AI handles these different formats?', 'multimodal', 'web-tts', 'web-ocr', 'web-zero'],
  ['A model splits a word into smaller pieces before reading it. What is each piece called?', 'token', 'prompt', 'web-label', 'web-input'],
  ['You give a model three examples before asking it to follow the pattern. Which technique are you using?', 'web-few', 'web-zero', 'web-one', 'web-role'],
  ['A chatbot looks up the school rules and uses them to write its answer. Which technique combines those steps?', 'web-rag', 'web-finetune', 'web-asr', 'web-ml'],
  ['Your phone turns a photo of a receipt into editable text. What did it use?', 'web-ocr', 'web-tts', 'web-asr', 'web-image'],
  ['A team teaches an existing model a new writing style with extra training examples. What is this called?', 'web-finetune', 'web-inference', 'web-stream', 'web-retrieval'],
  ['A model has finished learning. You use it to identify a flower. What stage is this?', 'web-inference', 'web-pretrain', 'web-label', 'web-training'],
  ['An ordinary email gets flagged as spam. What kind of mistake is that?', 'web-falsepositive', 'web-falsenegative', 'web-recall', 'web-precision'],
  ['You wait three seconds for the first word of a reply. What are you measuring?', 'web-latency', 'web-throughput', 'web-accuracy', 'web-recall'],
  ['A tutor saves your preferred language for future chats. Which feature does that?', 'web-memory', 'web-cutoff', 'web-sampling', 'web-template'],
  ['You want to compare two models using the same standard test. What do you need?', 'web-benchmark', 'web-template', 'web-checkpoint', 'web-dataset'],
  ['A service pauses your requests because you sent too many in one minute. What did you reach?', 'rate-limit', 'context-window', 'web-cutoff', 'web-throughput'],
  ['You ask for a new song, a sketch and a short story. Which kind of AI creates all three?', 'web-genai', 'web-classification', 'web-clustering', 'web-ocr'],
  ['Which field teaches software to learn patterns from examples?', 'web-ml', 'web-markdown', 'deployment', 'api'],
  ['A shop’s website answers questions through a message window. What are you talking to?', 'web-chatbot', 'web-dataset', 'web-network', 'tokenizer'],
  ['What do we call a step-by-step procedure for solving a problem?', 'web-algorithm', 'web-feature', 'web-prediction', 'model-weights'],
  ['A filter sorts messages into spam and ordinary mail. What task is it performing?', 'web-classification', 'web-regression', 'web-clustering', 'web-extract'],
  ['What task estimates a numerical house price from its size and location?', 'web-regression', 'web-classification', 'web-sentiment', 'web-clustering'],
  ['A tool groups similar photos without being told which groups exist. Which method fits?', 'web-clustering', 'web-classification', 'web-regression', 'web-summary'],
  ['A store wants to know whether customers sound happy or annoyed. What should it use?', 'web-sentiment', 'web-ocr', 'web-asr', 'web-retrieval'],
  ['A music app suggests songs based on your listening habits. What powers this feature?', 'web-recommendation', 'web-ocr', 'tokenizer', 'web-sandbox'],
  ['Which field deals with computers processing human language?', 'web-nlp', 'web-vision', 'web-gpu', 'cli'],
  ['What do we call a system built for just one task, like recognising postcodes?', 'web-narrow', 'web-agi', 'web-asi', 'multimodal'],
  ['What kind of model learns from vast amounts of text to generate language?', 'llm', 'web-dataset', 'web-gpu', 'web-vectordb'],
  ['Which company makes ChatGPT?', 'web-openai', 'web-anthropic', 'web-deepseek', 'web-llama'],
  ['Which assistant belongs to Google?', 'web-gemini', 'web-claude', 'web-chatgpt', 'web-llama'],
  ['Which family of models comes from Anthropic?', 'web-claude', 'web-gemini', 'web-llama', 'web-gpt'],
  ['Which programming language shares its name with a snake and is popular in AI?', 'web-python', 'html', 'css', 'web-json'],
  ['What do we call the document you give an AI to summarise?', 'web-input', 'web-output', 'web-prediction', 'web-completion'],
  ['You ask for a poem. What is the poem the model returns called?', 'web-output', 'web-input', 'web-dataset', 'prompt'],
  ['Which term describes the background information that helps a model interpret a question?', 'web-context', 'temperature', 'web-latency', 'token'],
  ['Which date tells you roughly how recent a model’s original knowledge is?', 'web-cutoff', 'web-latency', 'web-epoch', 'web-retention'],
  ['What setting changes how random a model’s word choices are?', 'temperature', 'context-window', 'rate-limit', 'web-latency'],
  ['Which component splits a sentence into pieces a language model can process?', 'tokenizer', 'web-embedding', 'web-transformer', 'agent-loop'],
  ['What is the practice of testing and improving instructions for a model called?', 'web-prompting', 'web-training', 'web-classification', 'web-quant'],
  ['You ask for a translation without showing any worked examples. Which prompting method is that?', 'web-zero', 'web-one', 'web-few', 'web-role'],
  ['You provide exactly one worked example before asking for a similar result. Which method is this?', 'web-one', 'web-zero', 'web-role', 'web-cot'],
  ['“Act as my maths tutor” is an example of which technique?', 'web-role', 'web-few', 'web-cot', 'web-negative'],
  ['What do you call a reusable instruction with blanks for the audience and topic?', 'web-template', 'web-completion', 'web-dataset', 'token'],
  ['You say “make that shorter” after getting a draft. What is your new message called?', 'web-follow', 'system-prompt', 'web-output', 'web-citation'],
  ['Which button asks a chatbot for a fresh answer to the same request?', 'web-regenerate', 'web-stream', 'web-extract', 'web-summary'],
  ['What lets you read the start of an answer while the model is still writing it?', 'web-stream', 'web-training', 'web-retrieval', 'web-batch'],
  ['A reply ends halfway through a word because it hit a length limit. What happened?', 'web-truncation', 'web-bias', 'web-sampling', 'web-retrieval'],
  ['You turn an hour of meeting notes into five key points. Which task is this?', 'web-summary', 'web-extract', 'web-sentiment', 'web-asr'],
  ['You want only the invoice numbers from a folder of receipts. Which task pulls out those specific facts?', 'web-extract', 'web-summary', 'web-sentiment', 'web-clustering'],
  ['What term describes an answer that must follow a fixed set of fields and types?', 'web-structured', 'web-completion', 'prompt', 'web-memory'],
  ['What is a collection of examples used together called?', 'web-dataset', 'token', 'web-label', 'web-feature'],
  ['A photo is tagged “cat” so a model can learn from it. What is the tag called?', 'web-label', 'web-feature', 'web-batch', 'web-prediction'],
  ['A model uses mileage to estimate a car’s value. What is mileage in this task?', 'web-feature', 'web-label', 'web-output', 'web-loss'],
  ['A developer generates fictional receipts for testing. What kind of data is this?', 'web-synthetic', 'web-pii', 'web-prediction', 'web-memory'],
  ['Which learning method pairs training examples with correct answers?', 'web-supervised', 'web-unsupervised', 'web-rl', 'web-inference'],
  ['A model discovers patterns in data without being given labels. Which broad learning approach is this?', 'web-unsupervised', 'web-supervised', 'web-rlhf', 'web-finetune'],
  ['A game-playing agent learns by receiving rewards. What kind of learning is that?', 'web-rl', 'web-regression', 'web-inference', 'web-clustering'],
  ['People rank chatbot replies to guide a reward signal for further training. Which method uses this feedback?', 'web-rlhf', 'web-rag', 'web-ocr', 'web-tts'],
  ['What is the broad initial learning stage before a model is adapted to a specific job?', 'web-pretrain', 'web-posttrain', 'web-inference', 'web-eval'],
  ['Which examples should you keep untouched until the final performance check?', 'web-testset', 'web-trainset', 'web-validation', 'prompt'],
  ['A model memorises practice problems but fails on unfamiliar ones. What is this called?', 'web-overfit', 'web-generalise', 'web-inference', 'web-distill'],
  ['A handwriting reader works well on a new writer’s notes. What ability does that demonstrate?', 'web-generalise', 'web-overfit', 'web-truncation', 'web-bias'],
  ['A small model learns to imitate a larger model’s replies. Which technique is being used?', 'web-distill', 'web-quant', 'web-clustering', 'web-rag'],
  ['What is one complete pass through all the training examples called?', 'web-epoch', 'web-batch', 'web-checkpoint', 'token'],
  ['What do we call a group of training examples processed together in one step?', 'web-batch', 'web-epoch', 'web-label', 'web-feature'],
  ['Which setting controls how large an adjustment training makes at each step?', 'web-lr', 'web-latency', 'temperature', 'context-window'],
  ['What can a team save during training so it can resume after a power cut?', 'web-checkpoint', 'web-citation', 'web-label', 'web-template'],
  ['Which mechanism helps a model connect “it” to the right noun in a sentence?', 'web-attention', 'web-latency', 'web-embedding', 'web-sampling'],
  ['Which architecture is the T in GPT short for?', 'web-transformer', 'tokenizer', 'web-training', 'token'],
  ['A model activates a few specialised parts for each token. What design does it use?', 'web-moe', 'web-multiagent', 'web-rag', 'web-rl'],
  ['Which AI system can plan a series of steps and act on your behalf?', 'ai-agent', 'tokenizer', 'web-dataset', 'api-key'],
  ['What is it called when a model asks a calculator to work out a total?', 'tool-calling', 'web-training', 'web-memory', 'web-embedding'],
  ['Which protocol helps AI apps connect to external tools and data sources?', 'mcp', 'html', 'web-json', 'css'],
  ['An assistant asks you to approve a purchase before it acts. What is this safeguard called?', 'human-in-the-loop', 'web-inference', 'web-sampling', 'web-stream'],
  ['Several AI agents divide up research, drafting and review. What kind of system is this?', 'web-multiagent', 'web-moe', 'web-transformer', 'web-network'],
  ['An app files new receipts automatically each day. What do we call removing that manual step?', 'web-automation', 'web-alignment', 'web-classification', 'web-pretrain'],
  ['What links an AI assistant to a service like your calendar?', 'web-connector', 'tokenizer', 'web-embedding', 'web-feature'],
  ['A handbook is split into smaller sections before indexing. What is this step called?', 'web-chunk', 'web-rerank', 'web-sampling', 'web-finetune'],
  ['Which representation turns the meaning of a sentence into a list of numbers?', 'web-embedding', 'web-label', 'prompt', 'web-citation'],
  ['Where would you store embeddings to find nearby matches quickly?', 'web-vectordb', 'web-sandbox', 'context-window', 'tokenizer'],
  ['A search for “lost password” finds “recover your login” by meaning. Which search technique is this?', 'web-semantic', 'web-rerank', 'web-classification', 'web-summary'],
  ['What is the step that reorders retrieved results after a closer relevance check?', 'web-rerank', 'web-chunk', 'web-embedding', 'web-extract'],
  ['Which part of an answer points you to the original source of a claim?', 'web-citation', 'token', 'prompt', 'web-label'],
  ['What is a restricted environment for testing generated code called?', 'web-sandbox', 'web-repo', 'web-endpoint', 'web-cloud'],
  ['Your phone converts spoken directions into written words. Which technology is responsible?', 'web-asr', 'web-tts', 'web-ocr', 'web-clone'],
  ['Which feature would let you listen to a written article being read aloud?', 'web-tts', 'web-asr', 'web-ocr', 'web-vision'],
  ['A camera recognises pedestrians in live footage. Which field covers this task?', 'web-vision', 'web-nlp', 'web-sentiment', 'web-tts'],
  ['What is an AI-made video that convincingly imitates a real person called?', 'web-deepfake', 'web-watermark', 'web-embedding', 'web-citation'],
  ['What controls the initial random choices when you want to reproduce a generated image?', 'web-seed', 'temperature', 'web-batch', 'web-epoch'],
  ['You want to replace just one object inside an existing image. Which technique fills the selected area?', 'web-inpaint', 'web-outpaint', 'web-upscale', 'web-watermark'],
  ['Which technique extends a landscape beyond its original edges?', 'web-outpaint', 'web-inpaint', 'web-upscale', 'web-ocr'],
  ['What increases a picture’s resolution by estimating extra detail?', 'web-upscale', 'web-outpaint', 'web-watermark', 'web-asr'],
  ['What can a creator embed in an image to help identify its origin?', 'web-watermark', 'prompt', 'web-seed', 'web-label'],
  ['A system consistently makes more errors for one accent than others. What problem might this indicate?', 'web-bias', 'web-latency', 'web-truncation', 'web-sampling'],
  ['A spam filter misses an actual spam message. What is that error called?', 'web-falsenegative', 'web-falsepositive', 'web-recall', 'web-precision'],
  ['A model gets 90 of 100 predictions right. Which overall measure equals 90%?', 'web-accuracy', 'web-precision', 'web-recall', 'web-loss'],
  ['Of all messages flagged as spam, what measure tells you the fraction that really are spam?', 'web-precision', 'web-recall', 'web-accuracy', 'web-loss'],
  ['Of all the actual spam messages, what measure tells you the fraction caught by the filter?', 'web-recall', 'web-precision', 'web-accuracy', 'web-loss'],
  ['A chatbot agrees with your wrong answer just to please you. What is this behaviour called?', 'web-sycophancy', 'grounding', 'web-alignment', 'web-overfit'],
  ['Which term describes how long a service keeps your chat records?', 'web-retention', 'web-latency', 'web-memory', 'context-window'],
  ['Which word doesn’t belong?', 'web-gpu', 'web-chatgpt', 'web-claude', 'web-gemini',
    'ChatGPT, Claude and Gemini are AI assistants. A GPU is a chip that helps run AI.'],
]

function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const historyKey = 'marain.dictionary.questions.v1'
const scenarioById = new Map(scenarios.map(row => [row[1], row]))
let memory = []

function nextRound(byId) {
  // Read again on each attempt so other tabs and reloads share the rotation.
  let seen = memory
  try {
    const saved = JSON.parse(window.localStorage.getItem(historyKey))
    if (Array.isArray(saved)) seen = saved
  } catch { /* Storage may be disabled. Keep rotating in this tab. */ }

  seen = [...new Set(seen)].filter(id => byId.has(id))
  const used = new Set(seen)
  const remaining = [...byId.keys()].filter(id => !used.has(id))
  const round = shuffle(remaining).slice(0, 5)
  if (round.length < 5) {
    // Begin a new cycle with older questions, never the previous round.
    const older = seen.slice(0, Math.floor(seen.length / 2))
    seen = shuffle(older).slice(0, 5 - round.length)
    round.push(...seen)
  } else {
    seen.push(...round)
  }
  memory = seen
  try { window.localStorage.setItem(historyKey, JSON.stringify(seen)) } catch { /* In-memory fallback. */ }
  return round.map(id => byId.get(id))
}

function definitionQuestion(answer, terms) {
  // Some textbook definitions name the term in the explanation.
  const name = answer.term.split(' (')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const first = answer.shortDef.split(/(?<=\.)\s+(?=[A-Z])/)[0]
  const definition = first.length >= 80 ? first : answer.shortDef
  const clue = definition.replace(new RegExp(`\\b${name}s?\\b`, 'gi'), '____')
  // Avoid close synonyms from the same topic as alternative answers.
  const others = shuffle(terms.filter(t => t.category !== answer.category)).slice(0, 3)
  return {
    prompt: `Which term matches this definition? ${clue}`,
    answer,
    options: shuffle([answer, ...others]),
    explanation: answer.example ?? (clue === answer.shortDef ? '' : answer.shortDef),
  }
}

export function wordQuiz(terms) {
  const byId = new Map(terms.map(t => [t.id, t]))
  const questions = nextRound(byId).map(answer => {
    const scenario = scenarioById.get(answer.id)
    if (!scenario) return definitionQuestion(answer, terms)
    const [prompt, , a, b, c, explanation] = scenario
    const options = shuffle([answer, byId.get(a), byId.get(b), byId.get(c)])
    return { prompt, explanation, answer, options }
  })
  return { questions, index: 0, score: 0, choice: null }
}

export function quizView({ questions, index, score, choice }) {
  const item = questions[index]
  if (!item) return `<h2 tabindex="-1">You scored ${score} out of ${questions.length}</h2>
    <button class="primary" data-action="word-quiz">Try another round</button>`
  const { prompt, answer, options, explanation } = item
  const checked = choice !== null
  return `<div class="quiz-position">Question ${index + 1} of ${questions.length}</div>
    ${meter(index + Number(checked), questions.length, 'Questions answered')}
    <h2 tabindex="-1" id="word-question">${inline(prompt)}</h2>
    <div class="word-options" role="group" aria-labelledby="word-question">${options.map((t, i) =>
      `<button data-answer="${i}" aria-pressed="${choice === i}" ${checked ? 'disabled' : ''}
        data-result="${!checked ? '' : t === answer ? 'right' : choice === i ? 'wrong' : ''}">${inline(t.term.split(' (')[0])}</button>`).join('')}</div>
    ${checked ? `<p role="status"><strong>${options[choice] === answer ? 'Correct!' : 'The answer is ' + inline(answer.term) + '.'}</strong>
      ${inline(explanation ?? answer.shortDef)}</p>` : ''}
    <div class="word-footer"><button class="primary" data-action="word-next" ${checked ? '' : 'disabled'}>
      ${index + 1 === questions.length ? 'See score' : 'Continue'}</button></div>`
}
