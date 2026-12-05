package app.marain.learn.data

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import app.marain.learn.data.model.Curriculum
import app.marain.learn.data.model.CurriculumModule
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json
import java.time.LocalDate

class ProgressRepository(
  private val prefs: SharedPreferences,
  private val todayEpochDayProvider: () -> Long = { LocalDate.now().toEpochDay() },
) {
  constructor(
    context: Context,
    todayEpochDayProvider: () -> Long = { LocalDate.now().toEpochDay() },
  ) : this(
    prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE),
    todayEpochDayProvider = todayEpochDayProvider,
  )

  private val lock = Any()
  private val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
    coerceInputValues = true
    explicitNulls = false
  }

  private var lastPersistedRawJson: String? = null
  private val _progress = MutableStateFlow(loadStoredProgress())
  val progress: StateFlow<UserProgress> = _progress.asStateFlow()

  fun completeOnboarding() {
    update { ProgressEngine.completeOnboarding(it) }
  }

  fun resetOnboarding() {
    update { ProgressEngine.resetOnboarding(it) }
  }

  fun markChapterOpened(chapterId: String) {
    update { ProgressEngine.markChapterOpened(it, chapterId) }
  }

  fun markChapterRead(chapterId: String) {
    update { state ->
      val today = todayEpochDayProvider()
      ProgressEngine.markChapterRead(state, chapterId, today)
    }
  }

  fun recordQuizResult(
    chapterId: String,
    correctCount: Int,
    totalQuestions: Int,
    chapterXpReward: Int,
    maxCombo: Int,
  ): QuizCompletionOutcome = synchronized(lock) {
    val current = _progress.value
    val today = todayEpochDayProvider()
    val outcome = ProgressEngine.recordQuizResult(
      state = current,
      chapterId = chapterId,
      correctCount = correctCount,
      totalQuestions = totalQuestions,
      chapterXpReward = chapterXpReward,
      todayEpochDay = today,
      maxCombo = maxCombo,
    )
    if (outcome.updatedProgress != current) {
      persistLocked(outcome.updatedProgress)
      _progress.value = outcome.updatedProgress
    }
    outcome
  }

  fun recordMasteryCheckResult(
    module: CurriculumModule,
    correctCount: Int,
    totalQuestions: Int,
    curriculum: Curriculum,
  ): MasteryCheckOutcome = synchronized(lock) {
    val current = _progress.value
    val today = todayEpochDayProvider()
    val outcome = ProgressEngine.recordMasteryCheckResult(
      state = current,
      module = module,
      correctCount = correctCount,
      totalQuestions = totalQuestions,
      curriculum = curriculum,
      todayEpochDay = today,
    )
    if (outcome.updatedProgress != current) {
      persistLocked(outcome.updatedProgress)
      _progress.value = outcome.updatedProgress
    }
    outcome
  }

  fun markPhraseMastered(termId: String): PhraseMasteryOutcome = synchronized(lock) {
    val current = _progress.value
    val today = todayEpochDayProvider()
    val outcome = ProgressEngine.markPhraseMastered(
      state = current,
      termId = termId,
      todayEpochDay = today,
    )
    if (outcome.updatedProgress != current) {
      persistLocked(outcome.updatedProgress)
      _progress.value = outcome.updatedProgress
    }
    outcome
  }

  fun toggleBookmark(chapterId: String) {
    update { ProgressEngine.toggleBookmark(it, chapterId) }
  }

  fun setReadingTheme(theme: ReadingTheme) {
    update { ProgressEngine.setReadingTheme(it, theme) }
  }

  fun setFontScale(scale: FontScaleOption) {
    update { ProgressEngine.setFontScale(it, scale) }
  }

  fun currentEpochDay(): Long = todayEpochDayProvider()

  private fun update(transform: (UserProgress) -> UserProgress) {
    synchronized(lock) {
      val current = _progress.value
      val next = transform(current)
      if (next == current) return
      persistLocked(next)
      _progress.value = next
    }
  }

  private fun loadStoredProgress(): UserProgress = synchronized(lock) {
    val rawPrimary = prefs.getString(KEY_PROGRESS_JSON, null)
    if (rawPrimary != null) {
      val decodedPrimary = runCatching {
        json.decodeFromString(UserProgress.serializer(), rawPrimary)
      }.getOrNull()
      if (decodedPrimary != null) {
        lastPersistedRawJson = rawPrimary
        return@synchronized decodedPrimary
      }
      // Preserve corrupt primary payload in quarantine instead of silently discarding it.
      prefs.edit {
        putString(KEY_PROGRESS_CORRUPT_QUARANTINE, rawPrimary)
      }
    }

    val rawBackup = prefs.getString(KEY_PROGRESS_BACKUP_JSON, null)
    if (rawBackup != null) {
      val decodedBackup = runCatching {
        json.decodeFromString(UserProgress.serializer(), rawBackup)
      }.getOrNull()
      if (decodedBackup != null) {
        lastPersistedRawJson = rawBackup
        // Restore valid backup back to primary so subsequent loads are clean.
        prefs.edit {
          putString(KEY_PROGRESS_JSON, rawBackup)
        }
        return@synchronized decodedBackup
      }
    }

    UserProgress()
  }

  private fun persistLocked(state: UserProgress) {
    val encoded = json.encodeToString(UserProgress.serializer(), state)
    val backupPayload = lastPersistedRawJson ?: encoded
    prefs.edit {
      putString(KEY_PROGRESS_BACKUP_JSON, backupPayload)
      putString(KEY_PROGRESS_JSON, encoded)
    }
    lastPersistedRawJson = encoded
  }

  companion object {
    const val PREFS_NAME = "marain_learn_prefs"
    const val KEY_PROGRESS_JSON = "user_progress_json"
    const val KEY_PROGRESS_BACKUP_JSON = "user_progress_json_backup"
    const val KEY_PROGRESS_CORRUPT_QUARANTINE = "user_progress_json_corrupt"
  }
}
