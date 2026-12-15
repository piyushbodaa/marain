import { inline, meter } from './ui.js'

// Each scenario lists its answer first. Shuffle both questions and choices per round.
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
]

function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const opening = [
  ['Which word doesn’t belong?', 'web-gpu', 'web-chatgpt', 'web-claude', 'web-gemini',
    'ChatGPT, Claude and Gemini are AI assistants. A GPU is a chip that helps run AI.'],
  ['Which word doesn’t belong?', 'web-python', 'web-chatgpt', 'web-claude', 'web-gemini',
    'Python is a programming language. The other three are AI assistants.'],
  ['Which word doesn’t belong?', 'web-chatgpt', 'web-gpu', 'web-cpu', 'web-npu',
    'A GPU, a CPU and an NPU are computer chips. ChatGPT is a chat service.'],
]

export function wordQuiz(terms) {
  const round = [shuffle(opening)[0], ...shuffle(scenarios).slice(0, 4)]
  const questions = round.map(([prompt, correct, a, b, c, explanation]) => {
    const ids = [correct, a, b, c]
    const choices = ids.map(id => terms.find(t => t.id === id))
    return { prompt, explanation, answer: choices[0], options: shuffle(choices) }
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
