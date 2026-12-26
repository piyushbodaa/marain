// Mirrors Android's ProgressEngine. Lesson and unit scores are best correct counts.
export const goal = 50
export const dailyGoals = [25, 50, 75, 100]
export const dailyGoal = state => dailyGoals.includes(state?.goal) ? state.goal : goal
export const tiers = [
  ['A0', 'Newcomer', 0, 'Start exploring the language of AI.'],
  ['A1', 'First Contact', 1, 'Explain how AI predicts text and spot hallucinations.'],
  ['A2', 'Signal Listener', 2, 'Manage tokens, context windows, and clear prompts.'],
  ['B1', 'Key Bearer', 3, 'Protect keys, set spending caps, and estimate costs.'],
  ['B2', 'Terminal Speaker', 5, 'Work safely with agents, tools, and coding assistants.'],
  ['C1', 'Web Shaper', 6, 'Plan, check, and publish websites with AI.'],
  ['C2', 'Fluent Builder', 7, 'Build, test, and ship complete apps with AI.'],
].map(([code, name, units, skill]) => ({ code, name, units, skill }))

export function today(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
}

export function blank() {
  return {
    read: [], labs: [], site: {}, saved: [], phrases: [], scores: {}, activity: {},
    xp: 0, correct: 0, answered: 0, combo: 0, bestDay: 0,
    streak: 0, longest: 0, lastDay: null, lastLesson: null,
    theme: 'system', size: 'medium', goal, motion: 'system', autoNotes: false, quizMode: 'starter',
  }
}

export const dailyXp = (state, day = today()) => state.activity[day] ?? 0
export const streak = (state, day = today()) =>
  state.lastDay !== null && Math.abs(day - state.lastDay) <= 1 ? state.streak : 0

function earn(state, xp, day) {
  const delta = state.lastDay === null ? Infinity : day - state.lastDay
  if (delta === 1) state.streak++
  else if (delta !== 0 && delta !== -1) state.streak = 1
  if (delta !== -1) state.lastDay = day
  state.longest = Math.max(state.longest, state.streak)
  state.xp += xp
  state.activity[day] = dailyXp(state, day) + xp
  state.bestDay = Math.max(state.bestDay, state.activity[day])
  for (const date of Object.keys(state.activity)) {
    if (day - date > 7) delete state.activity[date]
  }
}

export function mark(state, kind, id, day = today()) {
  if (state[kind].includes(id)) return 0
  state[kind].push(id)
  const xp = kind === 'read' ? 10 : 5
  earn(state, xp, day)
  return xp
}

// Use the original lesson credit once, whether earned here or by passing practice.
// Keep activity completion separate so legacy scores never imply a completed lab.
export function completeLab(state, chapter, project, day = today()) {
  if (!state.labs.includes(chapter.id)) state.labs.push(chapter.id)
  if (project) Object.assign(state.site, project)
  return mark(state, 'read', chapter.id, day)
}

export const questions = item => item.quiz ?? item.questions
export const percent = (correct, total) => Math.round(correct / total * 100)
export function required(item) {
  const total = questions(item).length
  // Lesson scores round to the nearest percent, so 2/3 passes at 67%.
  return item.quiz ? Math.ceil(total * .665) : Math.ceil(total * item.passThreshold - 1e-9)
}

export function maxLessonXp(item) {
  const total = questions(item).length
  if (!item.quiz) return item.xpReward + 10
  // Answers (+5 each), first-pass bonus, streak combo (+5), mark-read (+10), perfect (+10).
  return total * 5 + Math.max(10, item.xpReward - total * 5) + (total >= 2 ? 5 : 0) + 10 + 10
}

export const passed = (state, item) => state.scores[item.id] >= required(item)
export const mastered = (state, unit) => passed(state, unit.masteryCheck)
export const completed = (state, unit) => unit.chapters.filter(c => passed(state, c)).length
export const rank = count => tiers.filter(t => t.units <= count).at(-1)
export const unitCount = (state, units) => units.filter(u => mastered(state, u)).length

export function grade(answers, item) {
  let correct = 0, run = 0, combo = 0
  answers.forEach((choice, i) => {
    if (choice === questions(item)[i].correctIndex) {
      correct++
      combo = Math.max(combo, ++run)
    } else run = 0
  })
  return { correct, run, combo }
}

export function finish(state, item, answers, day = today()) {
  const total = questions(item).length
  if (!total || answers.length !== total) throw Error('Incomplete check')
  const { correct, combo } = grade(answers, item)
  const best = state.scores[item.id] ?? 0
  const pass = correct >= required(item)
  const first = pass && !passed(state, item)
  let xp = 0
  if (item.quiz) {
    xp = Math.max(0, correct - best) * 5
    if (first) xp += Math.max(10, item.xpReward - total * 5)
    if (pass) {
      if (combo >= 2 && (first || combo > state.combo)) xp += 5
      state.combo = Math.max(state.combo, combo)
      if (!state.read.includes(item.id)) {
        state.read.push(item.id)
        xp += 10
      }
    }
    state.lastLesson = item.id
  } else if (first) xp = item.xpReward
  if (correct === total && best < total) xp += 10
  if (xp || pass) earn(state, xp, day)
  state.scores[item.id] = Math.max(correct, best)
  state.answered += total
  state.correct += correct
  return { pass, first, correct, total, combo, xp }
}

export function nextStep(state, units) {
  const unit = units.find(u => !mastered(state, u))
  if (!unit) return { unit: units[0], done: true }
  const lesson = unit.chapters.find(c => !passed(state, c))
  return { unit, lesson }
}

export function milestones(state, units) {
  const count = unitCount(state, units)
  const target = dailyGoal(state)
  return [
    ['book', 'First lesson mastered', 'Pass a lesson practice check', units.reduce((n, u) => n + completed(state, u), 0), 1],
    ['target', 'Daily goal', `Earn ${target} XP in one day`, state.bestDay, target],
    ['bolt', 'Sharp recall', 'Get three answers right in a row', state.combo, 3],
    ['cards', 'Dictionary builder', 'Master five flashcards', state.phrases.length, 5],
    ['fire', 'Three-day habit', 'Practice three days in a row', state.longest, 3],
    ['star', 'First unit mastered', 'Pass your first unit check', count, 1],
    ['trophy', 'C2 Fluent Builder', 'Master all seven units', count, units.length],
  ]
}
