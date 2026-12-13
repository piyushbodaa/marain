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
import androidx.compose.foundation.layout.defaultMinSize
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
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.EmojiEvents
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.marain.learn.data.MasteryCheckOutcome
import app.marain.learn.data.ProgressEngine
import app.marain.learn.data.UserProgress
import app.marain.learn.data.model.Chapter
import app.marain.learn.data.model.Curriculum
import app.marain.learn.data.model.CurriculumModule
import app.marain.learn.data.model.QuizQuestion
import app.marain.learn.ui.components.ResultMetricCell
import app.marain.learn.ui.components.TactileButton
import app.marain.learn.ui.components.VisualExample
import app.marain.learn.ui.components.TactileOptionCard
import app.marain.learn.ui.components.rememberMarkdown
import app.marain.learn.ui.theme.LocalMarainColors
import app.marain.learn.ui.theme.PlusJakartaSansFontFamily
import app.marain.learn.ui.theme.editorialUnitPalette
import kotlinx.serialization.json.Json

private val masteryOutcomeJson = Json {
  ignoreUnknownKeys = true
  encodeDefaults = true
  coerceInputValues = true
  explicitNulls = false
}

private data class MasteryCheckedFeedback(
  val isCorrect: Boolean,
  val title: String,
  val explanation: String,
  val buttonLabel: String,
)

private val masteryFeedbackSaver: Saver<MasteryCheckedFeedback?, Any> =
  listSaver<MasteryCheckedFeedback?, Any>(
  save = { feedback ->
    if (feedback == null) {
      emptyList()
    } else {
      listOf(
        feedback.isCorrect,
        feedback.title,
        feedback.explanation,
        feedback.buttonLabel,
      )
    }
  },
  restore = { list ->
    if (list.size < 4) {
      null
    } else {
      MasteryCheckedFeedback(
        isCorrect = list[0] as Boolean,
        title = list[1] as String,
        explanation = list[2] as String,
        buttonLabel = list[3] as String,
      )
    }
  },
)

private val masteryBooleanListSaver: Saver<SnapshotStateList<Boolean>, Any> = listSaver(
  save = { it.toList() },
  restore = { saved -> mutableStateListOf<Boolean>().apply { addAll(saved) } },
)

private val masteryStringListSaver: Saver<SnapshotStateList<String>, Any> = listSaver(
  save = { it.toList() },
  restore = { saved -> mutableStateListOf<String>().apply { addAll(saved) } },
)

private val masteryOutcomeSaver: Saver<MasteryCheckOutcome?, Any> =
  listSaver<MasteryCheckOutcome?, Any>(
  save = { outcome ->
    if (outcome == null) {
      emptyList()
    } else {
      listOf(
        outcome.moduleId,
        outcome.moduleNumber,
        masteryOutcomeJson.encodeToString(UserProgress.serializer(), outcome.updatedProgress),
        outcome.passed,
        outcome.isFirstPass,
        outcome.isPerfectScore,
        outcome.correctCount,
        outcome.totalQuestions,
        outcome.minCorrectToPass,
        outcome.accuracyPercent,
        outcome.passingScorePercent,
        outcome.xpEarned,
        outcome.updatedStreakDays,
        outcome.previousTier.level,
        outcome.newTier.level,
        outcome.unlockedNewTier,
      )
    }
  },
  restore = { list ->
    if (list.size < 16) {
      null
    } else {
      val progress = runCatching {
        masteryOutcomeJson.decodeFromString(UserProgress.serializer(), list[2] as String)
      }.getOrDefault(UserProgress())
      val prevLevel = list[13] as Int
      val newLevel = list[14] as Int
      val prevTier = ProgressEngine.fluencyTiers.firstOrNull { it.level == prevLevel }
        ?: ProgressEngine.fluencyTiers.first()
      val newTier = ProgressEngine.fluencyTiers.firstOrNull { it.level == newLevel }
        ?: ProgressEngine.fluencyTiers.first()
      MasteryCheckOutcome(
        moduleId = list[0] as String,
        moduleNumber = list[1] as Int,
        updatedProgress = progress,
        passed = list[3] as Boolean,
        isFirstPass = list[4] as Boolean,
        isPerfectScore = list[5] as Boolean,
        correctCount = list[6] as Int,
        totalQuestions = list[7] as Int,
        minCorrectToPass = list[8] as Int,
        accuracyPercent = list[9] as Int,
        passingScorePercent = list[10] as Int,
        xpEarned = list[11] as Int,
        updatedStreakDays = list[12] as Int,
        previousTier = prevTier,
        newTier = newTier,
        unlockedNewTier = list[15] as Boolean,
      )
    }
  },
)

@Composable
fun MasteryCheckScreen(
  curriculum: Curriculum,
  module: CurriculumModule,
  onClose: () -> Unit,
  onCompleteMasteryCheck: (correctCount: Int, totalQuestions: Int) -> MasteryCheckOutcome,
  onContinueToNextLesson: (String) -> Unit,
  onReviewModule: (String) -> Unit,
  onOpenProgress: () -> Unit,
  onBackToPath: () -> Unit,
  modifier: Modifier = Modifier,
  initialOutcome: MasteryCheckOutcome? = null,
) {
  val marain = LocalMarainColors.current
  val unitPalette = editorialUnitPalette(module.number, isDark = marain.isDark)
  val masteryCheck = module.masteryCheck
  val questions = masteryCheck?.questions.orEmpty()

  var currentIndex by rememberSaveable(module.id) { mutableIntStateOf(0) }
  var selectedOption by rememberSaveable(module.id) { mutableStateOf<Int?>(null) }
  var hasChecked by rememberSaveable(module.id) { mutableStateOf(false) }
  var correctCount by rememberSaveable(module.id) { mutableIntStateOf(0) }
  val resultsPerQuestion = rememberSaveable(module.id, saver = masteryBooleanListSaver) {
    mutableStateListOf()
  }
  val missedQuestionIds = rememberSaveable(module.id, saver = masteryStringListSaver) {
    mutableStateListOf()
  }
  var checkedFeedback by rememberSaveable(module.id, stateSaver = masteryFeedbackSaver) {
    mutableStateOf(null)
  }
  var outcome by rememberSaveable(module.id, stateSaver = masteryOutcomeSaver) {
    mutableStateOf(initialOutcome)
  }

  val nextUnit = remember(module.id, curriculum) {
    curriculum.orderedModules().firstOrNull { it.number > module.number }
  }
  val nextUnitFirstChapter: Chapter? = remember(nextUnit) {
    nextUnit?.chapters?.minByOrNull { it.number }
  }

  val finishedOutcome = outcome
  if (finishedOutcome != null && masteryCheck != null) {
    val questionsById = remember(questions) { questions.associateBy { it.id } }
    val missedQuestions = remember(questionsById, missedQuestionIds.toList()) {
      missedQuestionIds.mapNotNull { questionsById[it] }
    }

    MasteryCheckResultScreen(
      module = module,
      outcome = finishedOutcome,
      missedQuestions = missedQuestions,
      nextUnit = nextUnit,
      nextUnitFirstChapter = nextUnitFirstChapter,
      onContinueToNextLesson = onContinueToNextLesson,
      onReviewModule = { onReviewModule(module.id) },
      onOpenProgress = onOpenProgress,
      onBackToPath = onBackToPath,
      onRetry = {
        currentIndex = 0
        selectedOption = null
        hasChecked = false
        correctCount = 0
        resultsPerQuestion.clear()
        missedQuestionIds.clear()
        checkedFeedback = null
        outcome = null
      },
      modifier = modifier,
    )
    return
  }

  if (masteryCheck == null || questions.isEmpty()) {
    LaunchedEffect(module.id) {
      onClose()
    }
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
    if (safeIndex + 1 < questions.size) {
      currentIndex = safeIndex + 1
      selectedOption = null
      hasChecked = false
    } else {
      hasChecked = false
      outcome = onCompleteMasteryCheck(correctCount, questions.size)
    }
  }

  Scaffold(
    modifier = modifier.fillMaxSize(),
    containerColor = MaterialTheme.colorScheme.background,
    topBar = {
      Column {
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
              contentDescription = "Close mastery check",
              tint = MaterialTheme.colorScheme.onBackground,
            )
          }

          // Segmented progress track reflecting exact right/wrong mastery check status
          Row(
            modifier = Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
          ) {
            questions.indices.forEach { idx ->
              val segmentColor = when {
                idx < resultsPerQuestion.size -> {
                  if (resultsPerQuestion[idx]) marain.correctAccent else marain.wrongAccent
                }
                idx == safeIndex -> unitPalette.accent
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

          Surface(
            modifier = Modifier.padding(end = 8.dp),
            shape = RoundedCornerShape(8.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, marain.cardBorder),
          ) {
            Text(
              text = "Pass ${masteryCheck.minCorrectToPass}/${questions.size}",
              fontFamily = PlusJakartaSansFontFamily,
              fontWeight = FontWeight.Bold,
              fontSize = 11.5.sp,
              color = MaterialTheme.colorScheme.onSurface,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            )
          }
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
                  if (right) {
                    correctCount += 1
                  } else {
                    missedQuestionIds.add(question.id)
                  }
                  resultsPerQuestion.add(right)
                  checkedFeedback = MasteryCheckedFeedback(
                    isCorrect = right,
                    title = if (right) "Correct" else "Not quite",
                    explanation = question.explanation,
                    buttonLabel = if (safeIndex + 1 < questions.size) "Next Question" else "See Mastery Result",
                  )
                  hasChecked = true
                },
                enabled = selectedOption != null && !hasChecked,
                fillColor = unitPalette.fill,
                lipColor = unitPalette.lip,
                contentColor = unitPalette.onFill,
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
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Text(
          text = "UNIT ${module.number} MASTERY CHECK · Q${safeIndex + 1} OF ${questions.size}",
          style = MaterialTheme.typography.labelSmall,
          color = unitPalette.accent,
        )
        Text(
          text = "$correctCount right",
          style = MaterialTheme.typography.labelMedium,
          color = marain.inkMuted,
        )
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
internal fun MasteryCheckResultScreen(
  module: CurriculumModule,
  outcome: MasteryCheckOutcome,
  missedQuestions: List<QuizQuestion>,
  nextUnit: CurriculumModule?,
  nextUnitFirstChapter: Chapter?,
  onContinueToNextLesson: (String) -> Unit,
  onReviewModule: () -> Unit,
  onOpenProgress: () -> Unit,
  onBackToPath: () -> Unit,
  onRetry: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val unitPalette = editorialUnitPalette(module.number, isDark = marain.isDark)

  Surface(
    modifier = modifier.fillMaxSize(),
    color = MaterialTheme.colorScheme.background,
  ) {
    Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .windowInsetsPadding(WindowInsets.safeDrawing)
        .padding(horizontal = 24.dp, vertical = 28.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      Spacer(modifier = Modifier.height(6.dp))

      // Mastery Result Emblem
      Surface(
        modifier = Modifier.size(74.dp),
        shape = RoundedCornerShape(22.dp),
        color = if (outcome.passed) marain.masteredGold else marain.wrongContainer,
        border = if (outcome.passed) null else BorderStroke(1.5.dp, marain.wrongAccent),
      ) {
        Box(contentAlignment = Alignment.Center) {
          Icon(
            imageVector = if (outcome.passed) Icons.Rounded.Verified else Icons.Rounded.Replay,
            contentDescription = null,
            tint = if (outcome.passed) marain.onMasteredGold else marain.wrongAccent,
            modifier = Modifier.size(38.dp),
          )
        }
      }

      Text(
        text = if (outcome.passed) {
          "UNIT ${module.number} MASTERED · ${outcome.accuracyPercent}%"
        } else {
          "MASTERY CHECK · NEED ≥${outcome.passingScorePercent}%"
        },
        style = MaterialTheme.typography.labelSmall,
        color = if (outcome.passed) marain.streakAccent else marain.wrongAccent,
      )

      Text(
        text = if (outcome.passed) {
          "Unit ${module.number} mastered."
        } else {
          "Not mastered yet."
        },
        style = MaterialTheme.typography.displaySmall,
        color = MaterialTheme.colorScheme.onBackground,
        textAlign = TextAlign.Center,
      )

      Text(
        text = if (outcome.passed) {
          "You proved your understanding of \"${module.title}\" with ${outcome.correctCount}/${outcome.totalQuestions} correct."
        } else {
          "You got ${outcome.correctCount}/${outcome.totalQuestions} (${outcome.accuracyPercent}%). Score at least ${outcome.minCorrectToPass}/${outcome.totalQuestions} (${outcome.passingScorePercent}%) to master Unit ${module.number}."
        },
        style = MaterialTheme.typography.bodyLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
      )

      // Fluency Milestone Unlock Callout (only when a new CEFR tier was genuinely unlocked)
      if (outcome.passed && outcome.unlockedNewTier) {
        Surface(
          modifier = Modifier.fillMaxWidth(),
          shape = RoundedCornerShape(14.dp),
          color = MaterialTheme.colorScheme.primaryContainer,
          border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary),
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            Box(
              modifier = Modifier
                .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(MaterialTheme.colorScheme.primary)
                .padding(horizontal = 8.dp, vertical = 6.dp),
              contentAlignment = Alignment.Center,
            ) {
              Text(
                text = outcome.newTier.cefrCode,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.onPrimary,
              )
            }
            Column(
              modifier = Modifier.weight(1f),
              verticalArrangement = Arrangement.spacedBy(3.dp),
            ) {
              Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp),
              ) {
                Icon(
                  imageVector = Icons.Rounded.EmojiEvents,
                  contentDescription = null,
                  tint = MaterialTheme.colorScheme.onPrimaryContainer,
                  modifier = Modifier.size(15.dp),
                )
                Text(
                  text = "FLUENCY MILESTONE UNLOCKED",
                  style = MaterialTheme.typography.labelSmall,
                  color = MaterialTheme.colorScheme.onPrimaryContainer,
                )
              }
              Text(
                text = "${outcome.newTier.cefrCode} · ${outcome.newTier.title}",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onPrimaryContainer,
              )
              Text(
                text = outcome.newTier.canDoStatement,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onPrimaryContainer,
              )
            }
          }
        }
      }

      // 3-Column Score Breakdown Strip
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
            value = if (outcome.passed) "Passed" else "${outcome.accuracyPercent}%",
            label = "NEED ≥${outcome.passingScorePercent}%",
            valueColor = if (outcome.passed) marain.correctAccent else marain.wrongAccent,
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
        }
      }

      // Missed Questions Concept Recap (helps learners close exact gaps before retrying)
      if (missedQuestions.isNotEmpty()) {
        Surface(
          modifier = Modifier.fillMaxWidth(),
          shape = RoundedCornerShape(14.dp),
          color = MaterialTheme.colorScheme.surface,
          border = BorderStroke(1.dp, marain.cardBorder),
        ) {
          Column(
            modifier = Modifier
              .fillMaxWidth()
              .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            Text(
              text = "CONCEPTS TO REVIEW (${missedQuestions.size})",
              style = MaterialTheme.typography.labelSmall,
              color = marain.inkMuted,
            )
            missedQuestions.forEachIndexed { idx, missed ->
              if (idx > 0) {
                HorizontalDivider(thickness = 1.dp, color = marain.hairlineDivider)
              }
              Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                  text = rememberMarkdown(missed.question),
                  style = MaterialTheme.typography.titleSmall,
                  color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = rememberMarkdown(missed.explanation),
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                VisualExample(missed.visual, review = true)
              }
            }
          }
        }
      }

      Spacer(modifier = Modifier.height(6.dp))

      // Primary & Secondary CTAs
      if (outcome.passed) {
        if (nextUnit != null && nextUnitFirstChapter != null) {
          TactileButton(
            onClick = { onContinueToNextLesson(nextUnitFirstChapter.id) },
            fillColor = unitPalette.fill,
            lipColor = unitPalette.lip,
            contentColor = unitPalette.onFill,
            modifier = Modifier.fillMaxWidth(),
          ) {
            Text(
              text = rememberMarkdown(
                "Unit ${nextUnit.number}: ${nextUnitFirstChapter.title}",
                codeColor = unitPalette.onFill,
                codeBackground = Color.Black.copy(alpha = 0.22f),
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
        } else {
          TactileButton(
            onClick = onOpenProgress,
            modifier = Modifier.fillMaxWidth(),
          ) {
            Text(
              text = "View ${outcome.newTier.cefrCode} Fluency Progress",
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

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          OutlinedButton(
            onClick = onRetry,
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
            Text("Retake")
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
        TactileButton(
          onClick = onRetry,
          fillColor = unitPalette.fill,
          lipColor = unitPalette.lip,
          contentColor = unitPalette.onFill,
          modifier = Modifier.fillMaxWidth(),
        ) {
          Icon(
            imageVector = Icons.Rounded.Replay,
            contentDescription = null,
            modifier = Modifier.size(18.dp),
          )
          Spacer(modifier = Modifier.width(8.dp))
          Text(
            text = "Try Mastery Check Again",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
          )
        }

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          OutlinedButton(
            onClick = onReviewModule,
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, marain.cardBorder),
            colors = ButtonDefaults.outlinedButtonColors(
              contentColor = MaterialTheme.colorScheme.onSurface,
            ),
          ) {
            Text("Review Unit ${module.number}", maxLines = 1, overflow = TextOverflow.Ellipsis)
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
      }
    }
  }
}
