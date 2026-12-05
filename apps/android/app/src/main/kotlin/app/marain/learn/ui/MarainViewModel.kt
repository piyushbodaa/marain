package app.marain.learn.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.marain.learn.data.CurriculumRepository
import app.marain.learn.data.FontScaleOption
import app.marain.learn.data.MasteryCheckOutcome
import app.marain.learn.data.PhraseMasteryOutcome
import app.marain.learn.data.ProgressRepository
import app.marain.learn.data.QuizCompletionOutcome
import app.marain.learn.data.ReadingTheme
import app.marain.learn.data.UserProgress
import app.marain.learn.data.model.Curriculum
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

sealed interface CurriculumUiState {
  data object Loading : CurriculumUiState
  data class Ready(val curriculum: Curriculum) : CurriculumUiState
  data class Error(val message: String) : CurriculumUiState
}

class MarainViewModel(application: Application) : AndroidViewModel(application) {
  private val appContext = application.applicationContext
  private val curriculumRepository = CurriculumRepository(appContext)

  @Volatile
  private var progressRepository: ProgressRepository? = null
  private var progressCollectionJob: Job? = null
  private var loadJob: Job? = null

  private val _curriculumState = MutableStateFlow<CurriculumUiState>(CurriculumUiState.Loading)
  val curriculumState: StateFlow<CurriculumUiState> = _curriculumState.asStateFlow()

  private val _progress = MutableStateFlow(UserProgress())
  val progress: StateFlow<UserProgress> = _progress.asStateFlow()

  private val _todayEpochDay = MutableStateFlow(LocalDate.now().toEpochDay())
  val todayEpochDay: StateFlow<Long> = _todayEpochDay.asStateFlow()

  init {
    loadInitialData()
  }

  fun retryLoadCurriculum() {
    loadInitialData()
  }

  fun refreshTodayEpochDay() {
    val latest = progressRepository?.currentEpochDay() ?: LocalDate.now().toEpochDay()
    if (_todayEpochDay.value != latest) {
      _todayEpochDay.value = latest
    }
  }

  fun onCompleteOnboarding() {
    requireProgressRepository().completeOnboarding()
  }

  fun onChapterOpened(chapterId: String) {
    requireProgressRepository().markChapterOpened(chapterId)
  }

  fun onMarkChapterRead(chapterId: String) {
    requireProgressRepository().markChapterRead(chapterId)
  }

  fun onQuizCompleted(
    chapterId: String,
    correctCount: Int,
    totalQuestions: Int,
    chapterXpReward: Int,
    maxCombo: Int,
  ): QuizCompletionOutcome = requireProgressRepository().recordQuizResult(
    chapterId = chapterId,
    correctCount = correctCount,
    totalQuestions = totalQuestions,
    chapterXpReward = chapterXpReward,
    maxCombo = maxCombo,
  )

  fun onMasteryCheckCompleted(
    moduleId: String,
    correctCount: Int,
    totalQuestions: Int,
  ): MasteryCheckOutcome {
    val loadedCurriculum = (_curriculumState.value as? CurriculumUiState.Ready)?.curriculum
      ?: curriculumRepository.loadCurriculum()
    val module = requireNotNull(loadedCurriculum.findModule(moduleId)) {
      "Unknown curriculum moduleId: $moduleId"
    }
    return requireProgressRepository().recordMasteryCheckResult(
      module = module,
      correctCount = correctCount,
      totalQuestions = totalQuestions,
      curriculum = loadedCurriculum,
    )
  }

  fun onMarkPhraseMastered(termId: String): PhraseMasteryOutcome =
    requireProgressRepository().markPhraseMastered(termId)

  fun onToggleBookmark(chapterId: String) {
    requireProgressRepository().toggleBookmark(chapterId)
  }

  fun onSelectReadingTheme(theme: ReadingTheme) {
    requireProgressRepository().setReadingTheme(theme)
  }

  fun onSelectFontScale(scale: FontScaleOption) {
    requireProgressRepository().setFontScale(scale)
  }

  private fun loadInitialData() {
    loadJob?.cancel()
    _curriculumState.value = CurriculumUiState.Loading
    loadJob = viewModelScope.launch {
      if (progressRepository == null) {
        val loadedRepo = withContext(Dispatchers.IO) {
          ProgressRepository(appContext)
        }
        attachProgressRepository(loadedRepo)
      }

      val result = withContext(Dispatchers.IO) {
        curriculumRepository.loadCurriculumResult()
      }
      result.fold(
        onSuccess = { curriculum ->
          _curriculumState.value = CurriculumUiState.Ready(curriculum)
        },
        onFailure = { error ->
          _curriculumState.value = CurriculumUiState.Error(
            message = error.localizedMessage?.takeIf { it.isNotBlank() }
              ?: "Unable to load the offline Marain curriculum.",
          )
        },
      )
    }
  }

  private fun attachProgressRepository(repo: ProgressRepository) {
    progressRepository = repo
    _progress.value = repo.progress.value
    _todayEpochDay.value = repo.currentEpochDay()
    if (progressCollectionJob == null) {
      progressCollectionJob = viewModelScope.launch {
        repo.progress.collect { state ->
          _progress.value = state
        }
      }
    }
  }

  private fun requireProgressRepository(): ProgressRepository {
    progressRepository?.let { return it }
    val created = ProgressRepository(appContext)
    attachProgressRepository(created)
    return created
  }
}
