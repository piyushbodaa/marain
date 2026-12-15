import { inline, meter } from './ui.js'

// Each scenario lists its answer first. Shuffle both questions and choices per round.
const scenarios = [
  ['You type “Explain rain to a five-year-old.” What is that instruction called?', 'prompt', 'web-output', 'web-citation'],
  ['A chatbot confidently quotes a book that never existed. What happened?', 'hallucination', 'web-retrieval', 'web-stream'],
  ['A chat gets too long for the model to see all the earlier messages. Which limit did it hit?', 'context-window', 'rate-limit', 'temperature'],
  ['An assistant reads a photo and answers a spoken question about it. What kind of AI handles these different formats?', 'multimodal', 'web-tts', 'web-ocr'],
  ['A model splits a word into smaller pieces before reading it. What is each piece called?', 'token', 'prompt', 'web-label'],
  ['You give a model three examples before asking it to follow the pattern. Which technique are you using?', 'web-few', 'web-zero', 'web-one'],
  ['A chatbot looks up the school rules and uses them to write its answer. Which technique combines those steps?', 'web-rag', 'web-finetune', 'web-asr'],
  ['Your phone turns a photo of a receipt into editable text. What did it use?', 'web-ocr', 'web-tts', 'web-asr'],
  ['A team teaches an existing model a new writing style with extra training examples. What is this called?', 'web-finetune', 'web-inference', 'web-stream'],
  ['A model has finished learning. You use it to identify a flower. What stage is this?', 'web-inference', 'web-pretrain', 'web-label'],
  ['An ordinary email gets flagged as spam. What kind of mistake is that?', 'web-falsepositive', 'web-falsenegative', 'web-recall'],
  ['You wait three seconds for the first word of a reply. What are you measuring?', 'web-latency', 'web-throughput', 'web-accuracy'],
  ['A tutor saves your preferred language for future chats. Which feature does that?', 'web-memory', 'web-cutoff', 'web-sampling'],
  ['You want to compare two models using the same standard test. What do you need?', 'web-benchmark', 'web-template', 'web-checkpoint'],
  ['A service pauses your requests because you sent too many in one minute. What did you reach?', 'rate-limit', 'context-window', 'web-cutoff'],
]

function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function wordQuiz(terms) {
  const questions = shuffle(scenarios).slice(0, 5).map(([prompt, ...ids]) => {
    const choices = ids.map(id => terms.find(t => t.id === id))
    return { prompt, answer: choices[0], options: shuffle(choices) }
  })
  return { questions, index: 0, score: 0, choice: null }
}

export function quizView({ questions, index, score, choice }) {
  const item = questions[index]
  if (!item) return `<h2 id="dialog-title">You scored ${score} out of ${questions.length}</h2>
    <div class="word-options"><button class="primary" data-action="word-quiz">Try another round</button>
    <button class="outline" data-action="dismiss">Back to dictionary</button></div>`
  const { prompt, answer, options } = item
  const checked = choice !== null
  return `<div class="eyebrow">AI vocabulary · ${index + 1} of ${questions.length}</div>
    ${meter(index + Number(checked), questions.length, 'Questions answered')}
    <h2 id="dialog-title">${inline(prompt)}</h2>
    <div class="word-options">${options.map((t, i) =>
      `<button class="outline" data-answer="${i}" ${checked ? 'disabled' : ''}
        data-result="${!checked ? '' : t === answer ? 'right' : choice === i ? 'wrong' : ''}">${inline(t.term)}</button>`).join('')}
    ${checked ? `<p role="status"><strong>${options[choice] === answer ? 'Correct!' : 'The answer is ' + inline(answer.term) + '.'}</strong>
      ${inline(answer.shortDef)}</p><button class="primary" data-action="word-next">
      ${index + 1 === questions.length ? 'See score' : 'Next question'}</button>` : ''}</div>`
}
