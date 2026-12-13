package app.marain.learn.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.marain.learn.data.NextStepAfterChapter
import app.marain.learn.data.ProgressEngine
import app.marain.learn.data.QuizCompletionOutcome
import app.marain.learn.data.UserProgress
import app.marain.learn.data.model.Chapter
import app.marain.learn.data.model.Curriculum
import app.marain.learn.ui.components.ResultMetricCell
import app.marain.learn.ui.components.TactileButton
import app.marain.learn.ui.components.VisualExample
import app.marain.learn.ui.components.TactileOptionCard
import app.marain.learn.ui.components.rememberMarkdown
import app.marain.learn.ui.theme.LocalMarainColors
import app.marain.learn.ui.theme.PlusJakartaSansFontFamily
import app.marain.learn.ui.theme.editorialUnitPalette
import kotlinx.serialization.json.Json

private val quizOutcomeJson = Json {
  ignoreUnknownKeys = true
  encodeDefaults = true
  coerceInputValues = true
  explicitNulls = false
}

private data class QuizCheckedFeedback(
  val isCorrect: Boolean,
  val title: String,
  val explanation: String,
  val buttonLabel: String,
  val isOutOfHearts: Boolean,
)

private val quizFeedbackSaver: Saver<QuizCheckedFeedback?, Any> =
  listSaver<QuizCheckedFeedback?, Any>(
  save = { feedback ->
    if (feedback == null) {
      emptyList()
    } else {
      listOf(
        feedback.isCorrect,
        feedback.title,
        feedback.explanation,
        feedback.buttonLabel,
        feedback.isOutOfHearts,
      )
    }
  },
  restore = { list ->
    if (list.size < 5) {
      null
    } else {
      QuizCheckedFeedback(
        isCorrect = list[0] as Boolean,
        title = list[1] as String,
        explanation = list[2] as String,
        buttonLabel = list[3] as String,
        isOutOfHearts = list[4] as Boolean,
      )
    }
  },
)

private val quizBooleanListSaver: Saver<SnapshotStateList<Boolean>, Any> = listSaver(
  save = { it.toList() },
  restore = { saved -> mutableStateListOf<Boolean>().apply { addAll(saved) } },
)

private val quizOutcomeSaver: Saver<QuizCompletionOutcome?, Any> =
  listSaver<QuizCompletionOutcome?, Any>(
  save = { outcome ->
    if (outcome == null) {
      emptyList()
    } else {
      listOf(
        quizOutcomeJson.encodeToString(UserProgress.serializer(), outcome.updatedProgress),
        outcome.xpEarned,
        outcome.comboBonusXp,
        outcome.maxCombo,
        outcome.isFirstQuizCompletion,
        outcome.isPerfectScore,
        outcome.passed,
        outcome.passingScorePercent,
        outcome.correctCount,
        outcome.totalQuestions,
        outcome.accuracyPercent,
        outcome.updatedStreakDays,
      )
    }
  },
  restore = { list ->
    if (list.size < 12) {
      null
    } else {
      val progress = runCatching {
        quizOutcomeJson.decodeFromString(UserProgress.serializer(), list[0] as String)
      }.getOrDefault(UserProgress())
      QuizCompletionOutcome(
        updatedProgress = progress,
        xpEarned = list[1] as Int,
        comboBonusXp = list[2] as Int,
        maxCombo = list[3] as Int,
        isFirstQuizCompletion = list[4] as Boolean,
        isPerfectScore = list[5] as Boolean,
        passed = list[6] as Boolean,
        passingScorePercent = list[7] as Int,
        correctCount = list[8] as Int,
        totalQuestions = list[9] as Int,
        accuracyPercent = list[10] as Int,
        updatedStreakDays = list[11] as Int,
      )
    }
  },
)

@Composable
fun ChapterQuizScreen(
  curriculum: Curriculum,
  chapter: Chapter,
  onClose: () -> Unit,
  onCompleteQuiz: (correctCount: Int, totalQuestions: Int, maxCombo: Int) -> QuizCompletionOutcome,
  onNextChapter: (String) -> Unit,
  onStartMasteryCheck: (String) -> Unit,
  onBackToPath: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val questions = chapter.quiz

  if (questions.isEmpty()) {
    LaunchedEffect(chapter.id) {
      onClose()
    }
    return
  }

  var currentIndex by rememberSaveable(chapter.id) { mutableIntStateOf(0) }
  var selectedOption by rememberSaveable(chapter.id) { mutableStateOf<Int?>(null) }
  var hasChecked by rememberSaveable(chapter.id) { mutableStateOf(false) }
  var correctCount by rememberSaveable(chapter.id) { mutableIntStateOf(0) }
  var hearts by rememberSaveable(chapter.id) { mutableIntStateOf(ProgressEngine.MAX_HEARTS) }
  var currentCombo by rememberSaveable(chapter.id) { mutableIntStateOf(0) }
  var maxCombo by rememberSaveable(chapter.id) { mutableIntStateOf(0) }
  val resultsPerQuestion = rememberSaveable(chapter.id, saver = quizBooleanListSaver) {
    mutableStateListOf()
  }
  var checkedFeedback by rememberSaveable(chapter.id, stateSaver = quizFeedbackSaver) {
    mutableStateOf(null)
  }
  var outcome by rememberSaveable(chapter.id, stateSaver = quizOutcomeSaver) {
    mutableStateOf(null)
  }

  val finishedOutcome = outcome
  if (finishedOutcome != null) {
    val nextStep = remember(chapter.id, finishedOutcome.updatedProgress, curriculum) {
      ProgressEngine.nextStepAfterChapterOrNull(
        chapterId = chapter.id,
        state = finishedOutcome.updatedProgress,
        curriculum = curriculum,
      )
    }

    QuizCelebrationScreen(
      curriculum = curriculum,
      chapter = chapter,
      outcome = finishedOutcome,
      nextStep = nextStep,
      onNextChapter = onNextChapter,
      onStartMasteryCheck = onStartMasteryCheck,
      onBackToPath = onBackToPath,
      onReviewChapter = onClose,
      onRetake = {
        currentIndex = 0
        selectedOption = null
        hasChecked = false
        correctCount = 0
        hearts = ProgressEngine.MAX_HEARTS
        currentCombo = 0
        maxCombo = 0
        resultsPerQuestion.clear()
        checkedFeedback = null
        outcome = null
      },
      modifier = modifier,
    )
    return
  }

  val safeIndex = currentIndex.coerceIn(0, questions.lastIndex)
  val question = questions[safeIndex]
  val scrollState = rememberScrollState()
  val feedbackScrollState = rememberScrollState()

  LaunchedEffect(safeIndex) {
    scrollState.scrollTo(0)
  }

  LaunchedEffect(checkedFeedback) {
    feedbackScrollState.scrollTo(0)
  }

  fun advanceOrFinish() {
    if (!hasChecked || outcome != null) return
    if (checkedFeedback?.isOutOfHearts == true && hearts == 0) {
      hearts = ProgressEngine.MAX_HEARTS
    }
    if (safeIndex + 1 < questions.size) {
      currentIndex = safeIndex + 1
      selectedOption = null
      hasChecked = false
    } else {
      hasChecked = false
      outcome = onCompleteQuiz(correctCount, questions.size, maxCombo)
    }
  }

  Scaffold(
    modifier = modifier.fillMaxSize(),
    containerColor = MaterialTheme.colorScheme.background,
    topBar = {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .windowInsetsPadding(
            WindowInsets.statusBars
              .union(WindowInsets.displayCutout)
              .only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
          )
          .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        IconButton(onClick = onClose) {
          Icon(
            imageVector = Icons.Rounded.Close,
            contentDescription = "Close practice check",
            tint = MaterialTheme.colorScheme.onBackground,
          )
        }

        // Segmented progress bar preserving per-question right/wrong status
        Row(
          modifier = Modifier.weight(1f),
          horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          questions.indices.forEach { idx ->
            val segmentColor = when {
              idx < resultsPerQuestion.size -> {
                if (resultsPerQuestion[idx]) marain.correctAccent else marain.wrongAccent
              }
              idx == safeIndex -> MaterialTheme.colorScheme.primary.copy(alpha = 0.65f)
              else -> marain.cardBorder
            }
            Box(
              modifier = Modifier
                .weight(1f)
                .height(8.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(segmentColor),
            )
          }
        }

        Row(
          modifier = Modifier
            .padding(end = 8.dp)
            .semantics(mergeDescendants = true) {
              contentDescription = "$hearts hearts remaining"
            },
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          Icon(
            imageVector = Icons.Rounded.Favorite,
            contentDescription = null,
            tint = marain.heartAccent,
            modifier = Modifier.size(18.dp),
          )
          Text(
            text = "$hearts",
            fontFamily = PlusJakartaSansFontFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
            color = MaterialTheme.colorScheme.onBackground,
          )
        }
      }
    },
    bottomBar = {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .background(MaterialTheme.colorScheme.background)
          .windowInsetsPadding(
            WindowInsets.navigationBars
              .union(WindowInsets.displayCutout)
              .only(WindowInsetsSides.Bottom + WindowInsetsSides.Horizontal),
          ),
      ) {
        AnimatedVisibility(
          visible = hasChecked && checkedFeedback != null,
          enter = slideInVertically(initialOffsetY = { it / 2 }) + fadeIn(),
        ) {
          val feedback = checkedFeedback ?: return@AnimatedVisibility
          val bannerBg = if (feedback.isCorrect) marain.correctContainer else marain.wrongContainer
          val bannerInk = if (feedback.isCorrect) marain.onCorrectContainer else marain.onWrongContainer
          val bannerAccent = if (feedback.isCorrect) marain.correctAccent else marain.wrongAccent
          val bannerLip = if (feedback.isCorrect) marain.correctLip else marain.wrongLip
          val bannerButtonInk = if (feedback.isCorrect) marain.onCorrectAccent else marain.onWrongAccent

          Surface(
            modifier = Modifier.fillMaxWidth(),
            color = bannerBg,
          ) {
            Column(modifier = Modifier.fillMaxWidth()) {
              HorizontalDivider(thickness = 1.dp, color = bannerAccent)
              Column(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(horizontal = 20.dp, vertical = 18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
              ) {
                Row(
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                  Icon(
                    imageVector = if (feedback.isCorrect) Icons.Rounded.CheckCircle else Icons.Rounded.Cancel,
                    contentDescription = null,
                    tint = bannerAccent,
                    modifier = Modifier.size(22.dp),
                  )
                  Text(
                    text = feedback.title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = bannerInk,
                  )
                }

                Column(
                  modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 180.dp)
                    .verticalScroll(feedbackScrollState),
                ) {
                  Text(
                    text = rememberMarkdown(feedback.explanation, codeColor = bannerInk),
                    style = MaterialTheme.typography.bodyMedium,
                    color = bannerInk,
                  )
                  if (!feedback.isCorrect) VisualExample(question.visual, review = true)
                }

                TactileButton(
                  onClick = { advanceOrFinish() },
                  enabled = hasChecked,
                  fillColor = bannerAccent,
                  lipColor = bannerLip,
                  contentColor = bannerButtonInk,
                  modifier = Modifier.fillMaxWidth(),
                ) {
                  Text(
                    text = feedback.buttonLabel,
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                  )
                }
              }
            }
          }
        }

        if (!hasChecked) {
          Column(modifier = Modifier.fillMaxWidth()) {
            HorizontalDivider(thickness = 1.dp, color = marain.hairlineDivider)
            Box(
              modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 14.dp),
            ) {
              TactileButton(
                onClick = {
                  if (hasChecked) return@TactileButton
                  val chosen = selectedOption ?: return@TactileButton
                  val right = chosen == question.correctIndex
                  val nextCombo = if (right) currentCombo + 1 else 0
                  val nextHearts = if (right) {
                    hearts
                  } else {
                    ProgressEngine.nextHeartsAfterAnswer(hearts, wasCorrect = false)
                  }
                  if (right) {
                    correctCount += 1
                    currentCombo = nextCombo
                    if (nextCombo > maxCombo) maxCombo = nextCombo
                  } else {
                    currentCombo = 0
                    hearts = nextHearts
                  }
                  resultsPerQuestion.add(right)

                  val hasMoreQuestions = safeIndex + 1 < questions.size
                  val isOutOfHearts = !right && nextHearts == 0 && hasMoreQuestions
                  val titleText = when {
                    right && nextCombo >= 2 -> "Correct · $nextCombo in a row!"
                    right -> "Correct"
                    isOutOfHearts -> "Out of hearts — free recharge ready"
                    else -> "Not quite"
                  }
                  val buttonLabel = when {
                    isOutOfHearts -> "Recharge Hearts & Continue"
                    hasMoreQuestions -> "Continue"
                    else -> "See Results"
                  }
                  checkedFeedback = QuizCheckedFeedback(
                    isCorrect = right,
                    title = titleText,
                    explanation = question.explanation,
                    buttonLabel = buttonLabel,
                    isOutOfHearts = isOutOfHearts,
                  )
                  hasChecked = true
                },
                enabled = selectedOption != null && !hasChecked,
                modifier = Modifier.fillMaxWidth(),
              ) {
                Text(
                  text = "Check Answer",
                  style = MaterialTheme.typography.labelLarge,
                  fontWeight = FontWeight.Bold,
                )
              }
            }
          }
        }
      }
    },
  ) { innerPadding ->
    Column(
      modifier = Modifier
        .fillMaxSize()
        .padding(innerPadding)
        .windowInsetsPadding(WindowInsets.displayCutout.only(WindowInsetsSides.Horizontal))
        .verticalScroll(scrollState)
        .padding(horizontal = 20.dp, vertical = 12.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      val typeLabel = when (question.type.lowercase().trim()) {
        "true_false" -> "MYTH BUSTER"
        "spot_mistake" -> "SPOT THE MISTAKE"
        else -> "PRACTICE CHECK"
      }

      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Text(
          text = typeLabel,
          style = MaterialTheme.typography.labelSmall,
          color = MaterialTheme.colorScheme.primary,
        )
        Text(
          text = "·",
          style = MaterialTheme.typography.labelSmall,
          color = marain.inkMuted,
        )
        Text(
          text = rememberMarkdown(chapter.title),
          style = MaterialTheme.typography.bodySmall,
          color = marain.inkMuted,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
          modifier = Modifier.weight(1f),
        )
        if (currentCombo >= 2) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp),
          ) {
            Icon(
              imageVector = Icons.Rounded.LocalFireDepartment,
              contentDescription = null,
              tint = marain.streakAccent,
              modifier = Modifier.size(15.dp),
            )
            Text(
              text = "${currentCombo}x",
              fontFamily = PlusJakartaSansFontFamily,
              fontWeight = FontWeight.ExtraBold,
              fontSize = 12.sp,
              color = marain.streakAccent,
            )
          }
        }
      }

      Text(
        text = rememberMarkdown(question.question),
        style = MaterialTheme.typography.headlineMedium,
        color = MaterialTheme.colorScheme.onBackground,
      )

      Spacer(modifier = Modifier.height(2.dp))

      Column(
        modifier = Modifier.selectableGroup(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        question.options.forEachIndexed { idx, optionText ->
          TactileOptionCard(
            letter = ('A' + idx).toString(),
            optionText = optionText,
            isChosen = selectedOption == idx,
            isCorrectOption = idx == question.correctIndex,
            hasChecked = hasChecked,
            onClick = { selectedOption = idx },
          )
        }
      }

      Spacer(modifier = Modifier.height(16.dp))
    }
  }
}

@Composable
private fun QuizCelebrationScreen(
  curriculum: Curriculum,
  chapter: Chapter,
  outcome: QuizCompletionOutcome,
  nextStep: NextStepAfterChapter?,
  onNextChapter: (String) -> Unit,
  onStartMasteryCheck: (String) -> Unit,
  onBackToPath: () -> Unit,
  onReviewChapter: () -> Unit,
  onRetake: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val rankProgress = remember(outcome.updatedProgress, curriculum) {
    ProgressEngine.fluencyRank(outcome.updatedProgress, curriculum)
  }
  val rank = rankProgress.currentTier
  val headline = when {
    outcome.isPerfectScore -> "Lesson mastered."
    outcome.passed -> "Lesson passed."
    else -> "Not mastered yet."
  }
  val subtext = when {
    outcome.isPerfectScore -> "Every question right on \"${chapter.title}\"."
    outcome.passed -> "You scored ${outcome.accuracyPercent}% on \"${chapter.title}\" (≥${outcome.passingScorePercent}% required)."
    else -> "Score at least ${outcome.passingScorePercent}% to master \"${chapter.title}\". Review the concepts and try again — wrong answers earn 0 XP."
  }

  Surface(
    modifier = modifier.fillMaxSize(),
    color = MaterialTheme.colorScheme.background,
  ) {
    Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .windowInsetsPadding(WindowInsets.safeDrawing)
        .padding(horizontal = 24.dp, vertical = 32.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.Center,
    ) {
      Surface(
        modifier = Modifier.size(74.dp),
        shape = RoundedCornerShape(22.dp),
        color = when {
          outcome.isPerfectScore -> marain.masteredGold
          outcome.passed -> MaterialTheme.colorScheme.primary
          else -> marain.wrongContainer
        },
        border = if (!outcome.passed) BorderStroke(1.5.dp, marain.wrongAccent) else null,
      ) {
        Box(contentAlignment = Alignment.Center) {
          Icon(
            imageVector = if (outcome.passed) Icons.Rounded.Check else Icons.Rounded.Replay,
            contentDescription = null,
            tint = when {
              outcome.isPerfectScore -> marain.onMasteredGold
              outcome.passed -> MaterialTheme.colorScheme.onPrimary
              else -> marain.wrongAccent
            },
            modifier = Modifier.size(38.dp),
          )
        }
      }

      Spacer(modifier = Modifier.height(18.dp))

      Text(
        text = "${rank.cefrCode} · ${rank.title.uppercase()}",
        style = MaterialTheme.typography.labelSmall,
        color = if (outcome.passed) MaterialTheme.colorScheme.primary else marain.wrongAccent,
      )

      Spacer(modifier = Modifier.height(8.dp))

      Text(
        text = headline,
        style = MaterialTheme.typography.displaySmall,
        color = MaterialTheme.colorScheme.onBackground,
        textAlign = TextAlign.Center,
      )

      Spacer(modifier = Modifier.height(8.dp))

      Text(
        text = rememberMarkdown(subtext),
        style = MaterialTheme.typography.bodyLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
      )

      if (outcome.comboBonusXp > 0) {
        Spacer(modifier = Modifier.height(10.dp))
        Text(
          text = "${outcome.maxCombo}x combo bonus (+${outcome.comboBonusXp} Practice XP)",
          style = MaterialTheme.typography.labelMedium,
          color = marain.streakAccent,
        )
      }

      Spacer(modifier = Modifier.height(24.dp))

      // Crisp 3-column hairline metrics strip
      Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, marain.cardBorder),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .padding(vertical = 16.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          ResultMetricCell(
            value = "${outcome.correctCount}/${outcome.totalQuestions}",
            label = "SCORE",
            valueColor = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.weight(1f),
          )
          Box(
            modifier = Modifier
              .width(1.dp)
              .fillMaxHeight()
              .background(marain.hairlineDivider),
          )
          ResultMetricCell(
            value = "+${outcome.xpEarned}",
            label = "PRACTICE XP",
            valueColor = MaterialTheme.colorScheme.primary,
            modifier = Modifier.weight(1f),
          )
          Box(
            modifier = Modifier
              .width(1.dp)
              .fillMaxHeight()
              .background(marain.hairlineDivider),
          )
          ResultMetricCell(
            value = "${outcome.accuracyPercent}%",
            label = if (outcome.passed) "PASSED" else "NEED ≥${outcome.passingScorePercent}%",
            valueColor = if (outcome.passed) marain.correctAccent else marain.wrongAccent,
            modifier = Modifier.weight(1f),
          )
        }
      }

      Spacer(modifier = Modifier.height(28.dp))

      if (!outcome.passed) {
        TactileButton(
          onClick = onRetake,
          modifier = Modifier.fillMaxWidth(),
        ) {
          Icon(
            imageVector = Icons.Rounded.Replay,
            contentDescription = null,
            modifier = Modifier.size(18.dp),
          )
          Spacer(modifier = Modifier.width(8.dp))
          Text(
            text = "Retry Practice Check",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
          )
        }

        Spacer(modifier = Modifier.height(12.dp))

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          OutlinedButton(
            onClick = onReviewChapter,
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, marain.cardBorder),
            colors = ButtonDefaults.outlinedButtonColors(
              contentColor = MaterialTheme.colorScheme.onSurface,
            ),
          ) {
            Text("Review Lesson")
          }
          OutlinedButton(
            onClick = onBackToPath,
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, marain.cardBorder),
            colors = ButtonDefaults.outlinedButtonColors(
              contentColor = MaterialTheme.colorScheme.onSurface,
            ),
          ) {
            Text("Back to Path")
          }
        }
      } else {
        when (nextStep) {
          is NextStepAfterChapter.UnitMasteryCheck -> {
            val unitPalette = editorialUnitPalette(nextStep.module.number, isDark = marain.isDark)
            val passPct = nextStep.module.masteryCheck?.passingScorePercent ?: 75
            Text(
              text = "Ready for Unit ${nextStep.module.number} Mastery Check (≥$passPct% to master this unit)",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
              textAlign = TextAlign.Center,
              modifier = Modifier.padding(bottom = 12.dp),
            )
            TactileButton(
              onClick = { onStartMasteryCheck(nextStep.module.id) },
              fillColor = unitPalette.fill,
              lipColor = unitPalette.lip,
              contentColor = unitPalette.onFill,
              modifier = Modifier.fillMaxWidth(),
            ) {
              Icon(
                imageVector = Icons.Rounded.Verified,
                contentDescription = null,
                modifier = Modifier.size(19.dp),
              )
              Spacer(modifier = Modifier.width(8.dp))
              Text(
                text = "Take Unit ${nextStep.module.number} Mastery Check",
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
              )
              Spacer(modifier = Modifier.width(6.dp))
              Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                contentDescription = null,
                modifier = Modifier.size(18.dp),
              )
            }
          }

          is NextStepAfterChapter.NextLesson -> {
            TactileButton(
              onClick = { onNextChapter(nextStep.chapter.id) },
              modifier = Modifier.fillMaxWidth(),
            ) {
              Text(
                text = rememberMarkdown(
                  "Next: ${nextStep.chapter.title}",
                  codeColor = MaterialTheme.colorScheme.onPrimary,
                  codeBackground = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.16f),
                ),
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f, fill = false),
              )
              Spacer(modifier = Modifier.width(6.dp))
              Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                contentDescription = null,
                modifier = Modifier.size(18.dp),
              )
            }
          }

          is NextStepAfterChapter.CourseComplete, null -> {
            TactileButton(
              onClick = onBackToPath,
              modifier = Modifier.fillMaxWidth(),
            ) {
              Text(
                text = "Back to Learning Path",
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
              )
            }
          }
        }

        Spacer(modifier = Modifier.height(12.dp))

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          OutlinedButton(
            onClick = onRetake,
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, marain.cardBorder),
            colors = ButtonDefaults.outlinedButtonColors(
              contentColor = MaterialTheme.colorScheme.onSurface,
            ),
          ) {
            Icon(
              imageVector = Icons.Rounded.Replay,
              contentDescription = null,
              modifier = Modifier.size(16.dp),
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text("Retry Check")
          }

          OutlinedButton(
            onClick = onReviewChapter,
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, marain.cardBorder),
            colors = ButtonDefaults.outlinedButtonColors(
              contentColor = MaterialTheme.colorScheme.onSurface,
            ),
          ) {
            Text("Review Lesson")
          }
        }
      }
    }
  }
}
