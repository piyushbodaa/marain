import { icon } from './icons.js'
import { grade, nextStep, passed, percent, questions, rank, required, unitCount } from './engine.js'
import { inline, pad } from './ui.js'
import { destination, lessonUrl } from './learn.js'
import { reviewExample } from './visual.js'

export function newCheck() {
  return { answers: [], choice: null, checked: false, result: null }
}

export function practice(state, units, unit, chapter, attempt) {
  const item = chapter ?? unit.masteryCheck
  const { answers, choice, checked, result } = attempt
  const list = questions(item)
  const total = list.length
  const index = answers.length - Number(checked)
  const q = list[index]
  const { correct, run } = grade(answers, item)
  const exit = chapter ? lessonUrl(unit.number, chapter.number) : `/#learn/${unit.number}`
  if (result) return summary(state, units, unit, chapter, result, answers, exit)
  const right = choice === q.correctIndex
  return `<section class="narrow quiz">
    <div class="quiz-head">
      <a class="icon-btn" href="${exit}" aria-label="Close check">${icon('close', 26)}</a>
      <div class="segments">${list.map((question, i) =>
        `<span class="${i < answers.length ? answers[i] === question.correctIndex ? 'correct' : 'incorrect' : i === index ? 'here' : ''}"></span>`
      ).join('')}</div>
      <span class="status-badge" aria-label="${correct} of ${answers.length} answered correctly">${correct} right</span>
    </div>
    <div class="row"><span class="eyebrow">Unit ${pad(unit.number)} · ${chapter ? `Lesson ${chapter.number} practice` : 'Mastery check'}</span>
      <b>${index + 1} / ${total}</b></div>
    <h1 id="question">${inline(q.question)}</h1>
    <div class="options" role="group" aria-labelledby="question">
    ${q.options.map((option, i) => {
      const selected = choice === i
      const reveal = checked && i === q.correctIndex
      const status = reveal ? 'correct' : checked && selected ? 'incorrect' : ''
      return `<button data-option="${i}" aria-pressed="${selected}" class="option ${status}" ${checked ? 'disabled' : ''}>
        <span>${String.fromCharCode(65 + i)}</span><span>${inline(option)}</span>
        ${status ? icon(reveal ? 'check' : 'close') : ''}
      </button>`
    }).join('')}</div>
    ${checked ? `<div class="feedback ${right ? 'correct' : 'incorrect'}" role="status">
      <h2>${icon(right ? 'check' : 'info')} ${right ? run > 1 ? `Correct · ${run} in a row` : 'Correct!' :
        `The answer is ${String.fromCharCode(65 + q.correctIndex)}`}</h2>
      <p>${inline(q.explanation)}</p>
      ${right ? '' : reviewExample(q)}
      <button class="primary" data-action="advance">${index + 1 === total ? 'See results' : 'Continue'} ${icon('arrow')}</button>
    </div>` : `<div class="row verify">
      <span>${required(item)} of ${total} to pass</span>
      <button class="primary" data-action="check" ${choice === null ? 'disabled' : ''}>Check answer</button>
    </div>`}
  </section>`
}

function nextLink(state, units, unit, chapter) {
  if (chapter) {
    const next = unit.chapters.slice(chapter.number).find(c => !passed(state, c))
      ?? unit.chapters.find(c => !passed(state, c))
    if (next) return [lessonUrl(unit.number, next.number), `Go to lesson ${next.number}`]
    if (!passed(state, unit.masteryCheck)) return [`/#mastery/${unit.number}`, 'Take mastery check']
  }
  const step = nextStep(state, units)
  return [destination(state, units), step.done ? 'View progress' : `Continue unit ${step.unit.number}`]
}

function summary(state, units, unit, chapter, result, answers, exit) {
  const item = chapter ?? unit.masteryCheck
  const { pass, first, correct, total, xp } = result
  const count = unitCount(state, units)
  const tier = rank(count)
  const unlocked = !chapter && first && rank(count - 1)?.code !== tier.code
  const missed = questions(item).filter((q, i) => answers[i] !== q.correctIndex)
  const [next, label] = nextLink(state, units, unit, chapter)
  return `<section class="narrow results">
    <div class="panel">
      <span class="badge">${icon(pass ? 'trophy' : 'rotate', 36)}</span>
      <p class="eyebrow">Unit ${pad(unit.number)} · ${chapter ? 'Practice' : 'Mastery check'}</p>
      <h1>${pass ? chapter ? 'Lesson passed!' : 'Unit mastered!' : 'Keep practicing'}</h1>
      ${unlocked ? `<h2>New level · ${tier.code} ${tier.name}</h2>` : ''}
      <p>${pass ? inline(chapter?.activity.title ?? unit.project.title) : `Get at least ${required(item)} of ${total} correct to pass. You can try again anytime.`}</p>
      <div class="score">
        <div><b>${correct} / ${total}</b>Correct</div>
        <div><b>${percent(correct, total)}%</b>Accuracy</div>
        <div><b>+${xp}</b>XP earned</div>
      </div>
      <div class="actions">
        ${pass ? `<a class="primary" href="${next}">${label} ${icon('arrow')}</a>` :
          `<a class="outline" href="${exit}">Review ${chapter ? 'lesson' : 'unit'}</a>`}
        <button class="${pass ? 'outline' : 'primary'}" data-action="retry">${icon('rotate', 17)} Try again</button>
      </div>
    </div>
    ${missed.length ? `<h2>Review missed questions</h2>${missed.map(q =>
      `<div class="panel review"><h3>${inline(q.question)}</h3>
      <p><b>${icon('check', 16)} ${inline(q.options[q.correctIndex])}</b></p><p>${inline(q.explanation)}</p>
      ${reviewExample(q)}</div>`).join('')}` : ''}
    <a href="/" class="text-btn">${icon('back')} Learning path</a>
  </section>`
}
