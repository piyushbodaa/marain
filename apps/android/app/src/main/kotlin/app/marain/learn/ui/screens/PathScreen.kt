package app.marain.learn.ui.screens

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import app.marain.learn.data.FluencyRankProgress
import app.marain.learn.data.NextLearningAction
import app.marain.learn.data.ProgressEngine
import app.marain.learn.data.UnitMasteryStatus
import app.marain.learn.data.UserProgress
import app.marain.learn.data.model.Chapter
import app.marain.learn.data.model.Curriculum
import app.marain.learn.data.model.CurriculumModule
import app.marain.learn.data.model.MasteryCheck
import app.marain.learn.ui.components.EditorialProgressBar
import app.marain.learn.ui.components.TactileButton
import app.marain.learn.ui.components.rememberMarkdown
import app.marain.learn.ui.theme.LocalMarainColors
import app.marain.learn.ui.theme.UnitEditorialPalette
import app.marain.learn.ui.theme.editorialUnitPalette

private val PATH_OFFSET_FACTORS = listOf(0f, 1f, 0f, -1f, 0f)
private val NODE_BUTTON_SIZE = 72.dp

@Composable
fun PathScreen(
  curriculum: Curriculum,
  progress: UserProgress,
  todayEpochDay: Long,
  onOpenGuidebook: (String) -> Unit,
  onOpenChapter: (String) -> Unit,
  onOpenMasteryCheck: (String) -> Unit,
  onOpenProgress: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val effectiveStreak = remember(progress, todayEpochDay) {
    ProgressEngine.effectiveStreakDays(progress, todayEpochDay)
  }
  val rankProgress = remember(progress, curriculum) {
    ProgressEngine.fluencyRank(progress, curriculum)
  }
  val nextAction = remember(progress, curriculum) {
    ProgressEngine.nextLearningAction(progress, curriculum)
  }
  val todayXp = remember(progress, todayEpochDay) {
    ProgressEngine.todayXpEarned(progress, todayEpochDay)
  }
  val dailyFraction = remember(progress, todayEpochDay) {
    ProgressEngine.dailyGoalFraction(progress, todayEpochDay)
  }
  val dailyGoalHit = remember(progress, todayEpochDay) {
    ProgressEngine.isDailyGoalReached(progress, todayEpochDay)
  }
  val orderedUnits = remember(curriculum) {
    curriculum.orderedModules()
  }

  val activeChapterId = (nextAction as? NextLearningAction.OpenLesson)?.chapterId
  val activeMasteryModuleId = (nextAction as? NextLearningAction.OpenUnitMasteryCheck)?.moduleId

  Column(modifier = modifier.fillMaxSize()) {
    // 1. Compact Borderless Editorial Top Header
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .heightIn(min = 52.dp)
        .windowInsetsPadding(WindowInsets.displayCutout.only(WindowInsetsSides.Horizontal))
        .padding(horizontal = 20.dp, vertical = 4.dp),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
      ) {
        Text(
          text = curriculum.appName,
          style = MaterialTheme.typography.headlineSmall,
          fontWeight = FontWeight.Bold,
          color = MaterialTheme.colorScheme.onBackground,
        )
        Box(
          modifier = Modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clip(RoundedCornerShape(8.dp))
            .clickable(role = Role.Button, onClick = onOpenProgress)
            .semantics(mergeDescendants = true) {
              contentDescription = "Fluency level ${rankProgress.currentTier.cefrCode}, open progress"
            },
          contentAlignment = Alignment.Center,
        ) {
          Surface(
            shape = RoundedCornerShape(6.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, marain.cardBorder),
          ) {
            Text(
              text = rankProgress.currentTier.cefrCode,
              style = MaterialTheme.typography.labelSmall,
              color = MaterialTheme.colorScheme.primary,
              modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
            )
          }
        }
      }

      // Clean inline tabular stats: Streak, Practice XP, Mastered Units
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        HeaderInlineStat(
          icon = Icons.Rounded.LocalFireDepartment,
          value = "$effectiveStreak",
          tint = marain.streakAccent,
          label = "day streak",
        )
        HeaderInlineStat(
          icon = Icons.Rounded.Bolt,
          value = "${progress.totalXp}",
          tint = MaterialTheme.colorScheme.primary,
          label = "practice XP",
        )
        HeaderInlineStat(
          icon = Icons.Rounded.Verified,
          value = "${rankProgress.masteredUnitsCount}/${rankProgress.totalUnitsCount}",
          tint = marain.masteredGold,
          label = "units mastered",
        )
      }
    }
    HorizontalDivider(thickness = 1.dp, color = marain.hairlineDivider)

    // Scrollable Path Feed
    LazyColumn(
      modifier = Modifier
        .fillMaxSize()
        .windowInsetsPadding(WindowInsets.displayCutout.only(WindowInsetsSides.Horizontal)),
      contentPadding = PaddingValues(bottom = 28.dp),
    ) {
      // 2. Unmistakable Primary Hero Action Card — opens next lesson or mastery check DIRECTLY
      if (nextAction != null) {
        item(key = "primary_hero_action") {
          Box(
            modifier = Modifier
              .fillMaxWidth()
              .padding(horizontal = 20.dp)
              .padding(top = 16.dp, bottom = 6.dp),
          ) {
            PrimaryNextActionHeroCard(
              action = nextAction,
              rankProgress = rankProgress,
              onTriggerAction = {
                when (nextAction) {
                  is NextLearningAction.OpenLesson -> onOpenChapter(nextAction.chapterId)
                  is NextLearningAction.OpenUnitMasteryCheck -> onOpenMasteryCheck(nextAction.moduleId)
                  is NextLearningAction.AllMastered -> onOpenChapter(nextAction.reviewChapterId)
                }
              },
              onOpenProgress = onOpenProgress,
            )
          }
        }
      }

      // 3. Slim Borderless Daily Practice Strip (explicitly distinct from Fluency Mastery)
      item(key = "daily_goal_strip") {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 10.dp),
          verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text(
              text = if (dailyGoalHit) "Today's practice goal hit" else "Today's practice",
              style = MaterialTheme.typography.bodySmall,
              fontWeight = FontWeight.Medium,
              color = if (dailyGoalHit) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
              modifier = Modifier.weight(1f),
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
              text = "$todayXp / ${ProgressEngine.DAILY_GOAL_XP} Practice XP",
              style = MaterialTheme.typography.labelMedium,
              fontWeight = FontWeight.Bold,
              color = MaterialTheme.colorScheme.onBackground,
            )
          }
          EditorialProgressBar(
            progress = dailyFraction,
            fillColor = MaterialTheme.colorScheme.primary,
            height = 4.dp,
            trackColor = marain.hairlineDivider,
          )
        }
      }

      // 4. 7 Editorial Units + Stepping-Stone Paths + Unit Mastery Check Capstone Nodes
      orderedUnits.forEach { unit ->
        item(key = "unit_banner_${unit.id}") {
          val palette = editorialUnitPalette(unit.number, isDark = marain.isDark)
          val unitStatus = remember(progress, unit) {
            ProgressEngine.unitMasteryStatus(progress, unit)
          }
          Box(
            modifier = Modifier
              .fillMaxWidth()
              .padding(horizontal = 20.dp)
              .padding(top = 8.dp, bottom = 6.dp),
          ) {
            EditorialUnitBanner(
              unit = unit,
              unitStatus = unitStatus,
              palette = palette,
              onOpenGuidebook = { onOpenGuidebook(unit.id) },
            )
          }
        }

        item(key = "unit_path_${unit.id}") {
          val palette = editorialUnitPalette(unit.number, isDark = marain.isDark)
          val unitStatus = remember(progress, unit) {
            ProgressEngine.unitMasteryStatus(progress, unit)
          }
          val orderedChapters = remember(unit) {
            unit.chapters.sortedBy { it.number }
          }
          UnitCurvedPathSection(
            unit = unit,
            chapters = orderedChapters,
            unitStatus = unitStatus,
            palette = palette,
            progress = progress,
            activeChapterId = activeChapterId,
            isMasteryCheckActive = unit.id == activeMasteryModuleId,
            onOpenChapter = onOpenChapter,
            onOpenMasteryCheck = { onOpenMasteryCheck(unit.id) },
          )
        }
      }
    }
  }
}

@Composable
private fun PrimaryNextActionHeroCard(
  action: NextLearningAction,
  rankProgress: FluencyRankProgress,
  onTriggerAction: () -> Unit,
  onOpenProgress: () -> Unit,
) {
  val marain = LocalMarainColors.current
  val unitPalette = editorialUnitPalette(action.moduleNumber, isDark = marain.isDark)
  val isMasteryCheck = action is NextLearningAction.OpenUnitMasteryCheck

  val eyebrow = when (action) {
    is NextLearningAction.OpenLesson -> {
      if (action.isFirstLesson) "START HERE · UNIT 1" else "UP NEXT · UNIT ${action.moduleNumber}"
    }
    is NextLearningAction.OpenUnitMasteryCheck -> "MASTERY CHECK READY · UNIT ${action.moduleNumber}"
    is NextLearningAction.AllMastered -> "C2 FLUENCY COMPLETE"
  }

  Surface(
    shape = RoundedCornerShape(16.dp),
    color = MaterialTheme.colorScheme.surface,
    border = BorderStroke(1.5.dp, if (isMasteryCheck) unitPalette.accent else marain.cardBorder),
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .padding(18.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(
          text = eyebrow,
          style = MaterialTheme.typography.labelSmall,
          color = unitPalette.accent,
          modifier = Modifier.weight(1f),
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
          text = "${rankProgress.currentTier.cefrCode} · ${rankProgress.currentTier.title}",
          style = MaterialTheme.typography.labelSmall,
          color = marain.inkMuted,
        )
      }

      Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = rememberMarkdown(action.title),
          style = MaterialTheme.typography.headlineSmall,
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = action.subtitle,
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }

      TactileButton(
        onClick = onTriggerAction,
        fillColor = unitPalette.fill,
        lipColor = unitPalette.lip,
        contentColor = unitPalette.onFill,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Icon(
          imageVector = if (isMasteryCheck) Icons.Rounded.Verified else Icons.Rounded.PlayArrow,
          contentDescription = null,
          modifier = Modifier.size(20.dp),
        )
        Spacer(modifier = Modifier.width(6.dp))
        Text(
          text = action.ctaLabel,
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

      // Clear Mastery Milestone Criteria Strip (>= 48.dp touch target)
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .heightIn(min = 48.dp)
          .clip(RoundedCornerShape(8.dp))
          .clickable(role = Role.Button, onClick = onOpenProgress)
          .padding(horizontal = 4.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Icon(
          imageVector = Icons.Rounded.EmojiEvents,
          contentDescription = null,
          tint = marain.streakAccent,
          modifier = Modifier.size(16.dp),
        )
        Text(
          text = rankProgress.nextRequirementLabel,
          style = MaterialTheme.typography.bodySmall,
          fontWeight = FontWeight.Medium,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
          modifier = Modifier.weight(1f),
        )
      }
    }
  }
}

@Composable
private fun HeaderInlineStat(
  icon: ImageVector,
  value: String,
  tint: Color,
  label: String,
) {
  Row(
    modifier = Modifier.semantics(mergeDescendants = true) {
      contentDescription = "$value $label"
    },
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(3.dp),
  ) {
    Icon(
      imageVector = icon,
      contentDescription = null,
      tint = tint,
      modifier = Modifier.size(17.dp),
    )
    Text(
      text = value,
      style = MaterialTheme.typography.labelLarge,
      fontWeight = FontWeight.Bold,
      color = MaterialTheme.colorScheme.onBackground,
    )
  }
}

@Composable
private fun EditorialUnitBanner(
  unit: CurriculumModule,
  unitStatus: UnitMasteryStatus,
  palette: UnitEditorialPalette,
  onOpenGuidebook: () -> Unit,
) {
  val statusTag = when {
    unitStatus.isUnitMastered -> " · MASTERED"
    unitStatus.isMasteryCheckReady -> " · CHECK READY"
    unit.isPhoneOnly -> " · ~${unit.estimatedMinutes} MIN"
    else -> ""
  }

  Box(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(16.dp))
      .background(palette.lip)
      .padding(bottom = 4.dp),
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .clip(RoundedCornerShape(16.dp))
        .background(palette.fill)
        .padding(horizontal = 18.dp, vertical = 16.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Column(
        modifier = Modifier.weight(1f),
        verticalArrangement = Arrangement.spacedBy(3.dp),
      ) {
        Text(
          text = "UNIT ${unit.number} · ${unitStatus.masteredLessonsCount} OF ${unitStatus.totalLessonsCount}$statusTag",
          style = MaterialTheme.typography.labelSmall,
          color = palette.onFillMuted,
        )
        Text(
          text = rememberMarkdown(
            unit.title,
            codeColor = palette.onFill,
            codeBackground = Color.Black.copy(alpha = 0.22f),
          ),
          style = MaterialTheme.typography.headlineSmall,
          fontWeight = FontWeight.Bold,
          color = palette.onFill,
        )
        Text(
          text = rememberMarkdown(
            unit.subtitle,
            codeColor = palette.onFill,
            codeBackground = Color.Black.copy(alpha = 0.22f),
          ),
          style = MaterialTheme.typography.bodySmall,
          color = palette.onFillMuted,
          maxLines = 2,
          overflow = TextOverflow.Ellipsis,
        )
      }

      Box(
        modifier = Modifier
          .size(48.dp)
          .clip(CircleShape)
          .background(Color.White.copy(alpha = 0.16f))
          .clickable(role = Role.Button, onClick = onOpenGuidebook)
          .semantics {
            contentDescription = "Open Unit ${unit.number} Guidebook"
          },
        contentAlignment = Alignment.Center,
      ) {
        Icon(
          imageVector = Icons.AutoMirrored.Rounded.MenuBook,
          contentDescription = null,
          tint = palette.onFill,
          modifier = Modifier.size(20.dp),
        )
      }
    }
  }
}

@Composable
private fun UnitCurvedPathSection(
  unit: CurriculumModule,
  chapters: List<Chapter>,
  unitStatus: UnitMasteryStatus,
  palette: UnitEditorialPalette,
  progress: UserProgress,
  activeChapterId: String?,
  isMasteryCheckActive: Boolean,
  onOpenChapter: (String) -> Unit,
  onOpenMasteryCheck: () -> Unit,
) {
  val marain = LocalMarainColors.current
  val masteryCheck = unit.masteryCheck?.takeIf { it.questions.isNotEmpty() }
  val totalNodes = chapters.size + if (masteryCheck != null) 1 else 0
  val trailColor = marain.cardBorder

  val nodeCenters = remember(unit.id, totalNodes) { mutableStateMapOf<Int, Offset>() }
  var sectionCoords by remember(unit.id, totalNodes) { mutableStateOf<LayoutCoordinates?>(null) }
  val circleCoords = remember(unit.id, totalNodes) { arrayOfNulls<LayoutCoordinates>(totalNodes) }

  fun recomputeCenters() {
    val root = sectionCoords ?: return
    if (!root.isAttached) return
    for (i in 0 until totalNodes) {
      val child = circleCoords[i] ?: continue
      if (!child.isAttached) continue
      val center = root.localPositionOf(
        child,
        Offset(child.size.width / 2f, child.size.height / 2f),
      )
      val previous = nodeCenters[i]
      if (previous == null || (previous - center).getDistanceSquared() > 0.25f) {
        nodeCenters[i] = center
      }
    }
  }

  BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
    val nodeMaxWidth = minOf(220.dp, (maxWidth - 16.dp).coerceAtLeast(160.dp))
    val maxHorizontalOffset = minOf(56.dp, ((maxWidth - 220.dp) / 2).coerceAtLeast(0.dp))

    Column(
      modifier = Modifier
        .fillMaxWidth()
        .onGloballyPositioned { coords ->
          sectionCoords = coords
          recomputeCenters()
        }
        .drawWithCache {
          val dashPx = 4.dp.toPx()
          val stroke = Stroke(
            width = 3.dp.toPx(),
            cap = StrokeCap.Round,
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(dashPx, dashPx), 0f),
          )
          val segments = buildList {
            for (i in 0 until totalNodes - 1) {
              val p1 = nodeCenters[i] ?: continue
              val p2 = nodeCenters[i + 1] ?: continue
              val midY = (p1.y + p2.y) / 2f
              val path = Path().apply {
                moveTo(p1.x, p1.y)
                cubicTo(p1.x, midY, p2.x, midY, p2.x, p2.y)
              }
              val isSegmentDone = i < chapters.size &&
                ProgressEngine.isChapterMastered(progress, chapters[i])
              val strokeColor = if (isSegmentDone) palette.accent else trailColor
              add(path to strokeColor)
            }
          }
          onDrawBehind {
            segments.forEach { (path, color) ->
              drawPath(path = path, color = color, style = stroke)
            }
          }
        }
        .padding(top = 14.dp, bottom = 18.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
      // Lesson Stepping-Stone Nodes
      chapters.forEachIndexed { idx, chapter ->
        val offsetX = maxHorizontalOffset * PATH_OFFSET_FACTORS[idx % PATH_OFFSET_FACTORS.size]
        val isMastered = ProgressEngine.isChapterMastered(progress, chapter)
        val hasFailedAttempt = !isMastered && chapter.id in progress.attemptedQuizChapterIds
        val isReadOnly = !isMastered && !hasFailedAttempt && chapter.id in progress.completedChapterIds
        val isActive = chapter.id == activeChapterId
        val bestScore = progress.quizBestScores[chapter.id]

        TactilePathNode(
          chapter = chapter,
          palette = palette,
          isMastered = isMastered,
          hasFailedAttempt = hasFailedAttempt,
          isReadOnly = isReadOnly,
          isActive = isActive,
          bestScore = bestScore,
          onClick = { onOpenChapter(chapter.id) },
          onCirclePositioned = { coords ->
            circleCoords[idx] = coords
            recomputeCenters()
          },
          modifier = Modifier
            .widthIn(max = nodeMaxWidth)
            .offset(x = offsetX),
        )
      }

      // Unit Mastery Check Capstone Node
      if (masteryCheck != null) {
        val idx = chapters.size
        val offsetX = maxHorizontalOffset * PATH_OFFSET_FACTORS[idx % PATH_OFFSET_FACTORS.size]

        TactileMasteryCheckNode(
          unitNumber = unit.number,
          masteryCheck = masteryCheck,
          unitStatus = unitStatus,
          palette = palette,
          isActive = isMasteryCheckActive,
          onClick = onOpenMasteryCheck,
          onCirclePositioned = { coords ->
            circleCoords[idx] = coords
            recomputeCenters()
          },
          modifier = Modifier
            .widthIn(max = nodeMaxWidth)
            .offset(x = offsetX),
        )
      }
    }
  }
}

/**
 * Isolated infinite-animation halo rendered ONLY for the active node, scaling exclusively in the
 * graphicsLayer phase so zero recompositions happen per frame.
 */
@Composable
private fun PulsingHaloRing(
  size: Dp,
  color: Color,
  shape: Shape = CircleShape,
  maxScale: Float = 1.12f,
) {
  val infinite = rememberInfiniteTransition(label = "activeHalo")
  val haloScale = infinite.animateFloat(
    initialValue = 1.0f,
    targetValue = maxScale,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 1350, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "haloScale",
  )

  Box(
    modifier = Modifier
      .size(size)
      .graphicsLayer {
        val s = haloScale.value
        scaleX = s
        scaleY = s
      }
      .clip(shape)
      .border(width = 2.5.dp, color = color, shape = shape),
  )
}

@Composable
private fun TactilePathNode(
  chapter: Chapter,
  palette: UnitEditorialPalette,
  isMastered: Boolean,
  hasFailedAttempt: Boolean,
  isReadOnly: Boolean,
  isActive: Boolean,
  bestScore: Int?,
  onClick: () -> Unit,
  onCirclePositioned: (LayoutCoordinates) -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val interaction = remember { MutableInteractionSource() }
  val isPressed by interaction.collectIsPressedAsState()

  val lipDepth = if (isActive || isMastered) 6.dp else 4.dp
  val pressShift by animateDpAsState(
    targetValue = if (isPressed) lipDepth - 1.dp else 0.dp,
    animationSpec = tween(durationMillis = 70),
    label = "nodePress",
  )

  val faceColor = when {
    isMastered -> marain.masteredGold
    isActive || isReadOnly -> palette.fill
    hasFailedAttempt -> marain.wrongContainer
    else -> MaterialTheme.colorScheme.surface
  }
  val lipColor = when {
    isMastered -> marain.masteredGoldLip
    isActive || isReadOnly -> palette.lip
    hasFailedAttempt -> marain.wrongAccent
    else -> marain.neutralLip
  }

  val (caption, captionColor) = when {
    isMastered && bestScore != null -> "Mastered · $bestScore/${chapter.quiz.size}" to marain.streakAccent
    isMastered -> "Mastered" to marain.streakAccent
    hasFailedAttempt -> "Retry check (≥${ProgressEngine.LESSON_PASS_PERCENT}%)" to marain.wrongAccent
    isReadOnly -> "Read · Check ready" to palette.accent
    else -> "${chapter.readMinutes} min read" to marain.inkMuted
  }

  val statusSummary = when {
    isMastered -> "Mastered"
    hasFailedAttempt -> "Retry practice check"
    isActive && isReadOnly -> "Ready for practice check"
    isActive -> "Up next"
    isReadOnly -> "Read, practice check ready"
    else -> "${chapter.readMinutes} minute read"
  }

  Column(
    modifier = modifier
      .clip(RoundedCornerShape(14.dp))
      .clickable(
        interactionSource = interaction,
        indication = null,
        role = Role.Button,
        onClick = onClick,
      )
      .semantics(mergeDescendants = true) {
        contentDescription = "${chapter.title}, Lesson ${chapter.number}, $statusSummary"
      }
      .padding(horizontal = 4.dp, vertical = 2.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    if (isActive) {
      ActiveTooltipBadge(
        label = when {
          hasFailedAttempt -> "RETRY"
          isReadOnly -> "CHECK"
          else -> "START"
        },
        accentColor = palette.accent,
      )
      Spacer(modifier = Modifier.height(6.dp))
    }

    Box(
      modifier = Modifier
        .size(NODE_BUTTON_SIZE + 10.dp)
        .onGloballyPositioned(onCirclePositioned),
      contentAlignment = Alignment.Center,
    ) {
      if (isActive) {
        PulsingHaloRing(
          size = NODE_BUTTON_SIZE + 8.dp,
          color = palette.accent.copy(alpha = 0.45f),
          shape = CircleShape,
          maxScale = 1.12f,
        )
      }

      Box(
        modifier = Modifier.size(width = NODE_BUTTON_SIZE, height = NODE_BUTTON_SIZE + lipDepth),
      ) {
        Box(
          modifier = Modifier
            .size(NODE_BUTTON_SIZE)
            .align(Alignment.BottomCenter)
            .clip(CircleShape)
            .background(lipColor),
        )

        Surface(
          modifier = Modifier
            .size(NODE_BUTTON_SIZE)
            .offset { IntOffset(0, pressShift.roundToPx()) },
          shape = CircleShape,
          color = faceColor,
          border = when {
            hasFailedAttempt -> BorderStroke(2.dp, marain.wrongAccent)
            !isMastered && !isActive && !isReadOnly -> BorderStroke(2.dp, marain.cardBorder)
            else -> null
          },
        ) {
          Box(contentAlignment = Alignment.Center) {
            when {
              isMastered -> Icon(
                imageVector = Icons.Rounded.Star,
                contentDescription = null,
                tint = marain.onMasteredGold,
                modifier = Modifier.size(30.dp),
              )
              hasFailedAttempt -> Icon(
                imageVector = Icons.Rounded.Replay,
                contentDescription = null,
                tint = marain.wrongAccent,
                modifier = Modifier.size(28.dp),
              )
              isActive && isReadOnly -> Icon(
                imageVector = Icons.Rounded.Quiz,
                contentDescription = null,
                tint = palette.onFill,
                modifier = Modifier.size(27.dp),
              )
              isActive -> Icon(
                imageVector = Icons.Rounded.PlayArrow,
                contentDescription = null,
                tint = palette.onFill,
                modifier = Modifier.size(34.dp),
              )
              isReadOnly -> Icon(
                imageVector = Icons.Rounded.Check,
                contentDescription = null,
                tint = palette.onFill,
                modifier = Modifier.size(28.dp),
              )
              else -> Text(
                text = chapter.number.toString(),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }
          }
        }
      }
    }

    Spacer(modifier = Modifier.height(6.dp))

    Column(
      modifier = Modifier
        .clip(RoundedCornerShape(8.dp))
        .background(MaterialTheme.colorScheme.background.copy(alpha = 0.94f))
        .padding(horizontal = 8.dp, vertical = 3.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
      Text(
        text = rememberMarkdown(chapter.title),
        style = MaterialTheme.typography.titleSmall,
        fontWeight = if (isActive) FontWeight.Bold else FontWeight.SemiBold,
        color = if (isActive || isMastered) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.onSurface,
        textAlign = TextAlign.Center,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis,
      )

      Text(
        text = caption,
        style = MaterialTheme.typography.bodySmall,
        fontWeight = FontWeight.Medium,
        color = captionColor,
        textAlign = TextAlign.Center,
      )
    }
  }
}

@Composable
private fun TactileMasteryCheckNode(
  unitNumber: Int,
  masteryCheck: MasteryCheck,
  unitStatus: UnitMasteryStatus,
  palette: UnitEditorialPalette,
  isActive: Boolean,
  onClick: () -> Unit,
  onCirclePositioned: (LayoutCoordinates) -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val interaction = remember { MutableInteractionSource() }
  val isPressed by interaction.collectIsPressedAsState()

  val isPassed = unitStatus.isMasteryCheckPassed
  val isReady = unitStatus.isMasteryCheckReady || isActive
  val lipDepth = if (isPassed || isReady) 6.dp else 4.dp
  val pressShift by animateDpAsState(
    targetValue = if (isPressed) lipDepth - 1.dp else 0.dp,
    animationSpec = tween(durationMillis = 70),
    label = "masteryNodePress",
  )

  val faceColor = when {
    isPassed -> marain.masteredGold
    isReady -> palette.fill
    else -> MaterialTheme.colorScheme.surface
  }
  val lipColor = when {
    isPassed -> marain.masteredGoldLip
    isReady -> palette.lip
    else -> marain.neutralLip
  }

  val (caption, captionColor) = when {
    isPassed && unitStatus.masteryBestPercent != null -> {
      "Mastered · Best ${unitStatus.masteryBestPercent}%" to marain.streakAccent
    }
    isPassed -> "Unit Mastered" to marain.streakAccent
    isReady -> "${masteryCheck.questions.size} Qs · ≥${masteryCheck.passingScorePercent}% to master" to palette.accent
    else -> "${masteryCheck.questions.size} Qs · ≥${masteryCheck.passingScorePercent}% to pass" to marain.inkMuted
  }

  val statusSummary = when {
    isPassed -> "Mastered"
    isReady -> "Ready to take"
    else -> "${masteryCheck.questions.size} questions, ${masteryCheck.passingScorePercent} percent to pass"
  }

  Column(
    modifier = modifier
      .clip(RoundedCornerShape(14.dp))
      .clickable(
        interactionSource = interaction,
        indication = null,
        role = Role.Button,
        onClick = onClick,
      )
      .semantics(mergeDescendants = true) {
        contentDescription = "Unit $unitNumber Mastery Check, $statusSummary"
      }
      .padding(horizontal = 4.dp, vertical = 2.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    if (isReady && !isPassed) {
      ActiveTooltipBadge(
        label = "MASTERY CHECK",
        accentColor = palette.accent,
      )
      Spacer(modifier = Modifier.height(6.dp))
    }

    Box(
      modifier = Modifier
        .size(NODE_BUTTON_SIZE + 10.dp)
        .onGloballyPositioned(onCirclePositioned),
      contentAlignment = Alignment.Center,
    ) {
      if (isReady && !isPassed) {
        PulsingHaloRing(
          size = NODE_BUTTON_SIZE + 8.dp,
          color = palette.accent.copy(alpha = 0.50f),
          shape = RoundedCornerShape(24.dp),
          maxScale = 1.10f,
        )
      }

      Box(
        modifier = Modifier.size(width = NODE_BUTTON_SIZE, height = NODE_BUTTON_SIZE + lipDepth),
      ) {
        Box(
          modifier = Modifier
            .size(NODE_BUTTON_SIZE)
            .align(Alignment.BottomCenter)
            .clip(RoundedCornerShape(22.dp))
            .background(lipColor),
        )

        Surface(
          modifier = Modifier
            .size(NODE_BUTTON_SIZE)
            .offset { IntOffset(0, pressShift.roundToPx()) },
          shape = RoundedCornerShape(22.dp),
          color = faceColor,
          border = if (!isPassed && !isReady) {
            BorderStroke(2.dp, marain.cardBorder)
          } else {
            null
          },
        ) {
          Box(contentAlignment = Alignment.Center) {
            Icon(
              imageVector = if (isPassed) Icons.Rounded.Verified else Icons.Rounded.EmojiEvents,
              contentDescription = null,
              tint = when {
                isPassed -> marain.onMasteredGold
                isReady -> palette.onFill
                else -> MaterialTheme.colorScheme.onSurfaceVariant
              },
              modifier = Modifier.size(30.dp),
            )
          }
        }
      }
    }

    Spacer(modifier = Modifier.height(6.dp))

    Column(
      modifier = Modifier
        .clip(RoundedCornerShape(8.dp))
        .background(MaterialTheme.colorScheme.background.copy(alpha = 0.94f))
        .padding(horizontal = 8.dp, vertical = 3.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
      Text(
        text = "Unit $unitNumber Mastery Check",
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.Bold,
        color = if (isReady || isPassed) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.onSurface,
        textAlign = TextAlign.Center,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis,
      )

      Text(
        text = caption,
        style = MaterialTheme.typography.bodySmall,
        fontWeight = FontWeight.Medium,
        color = captionColor,
        textAlign = TextAlign.Center,
      )
    }
  }
}

@Composable
private fun ActiveTooltipBadge(
  label: String,
  accentColor: Color,
) {
  val marain = LocalMarainColors.current
  val surfaceColor = MaterialTheme.colorScheme.surface
  val borderColor = marain.cardBorder

  Column(horizontalAlignment = Alignment.CenterHorizontally) {
    Surface(
      shape = RoundedCornerShape(8.dp),
      color = surfaceColor,
      border = BorderStroke(1.5.dp, borderColor),
      shadowElevation = 2.dp,
    ) {
      Text(
        text = label,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.ExtraBold,
        color = accentColor,
        modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp),
      )
    }
    Box(
      modifier = Modifier
        .size(width = 12.dp, height = 6.dp)
        .drawWithCache {
          val triangle = Path().apply {
            moveTo(0f, 0f)
            lineTo(size.width, 0f)
            lineTo(size.width / 2f, size.height)
            close()
          }
          val strokePx = 1.5.dp.toPx()
          val tip = Offset(size.width / 2f, size.height)
          val topRight = Offset(size.width, 0f)
          onDrawBehind {
            drawPath(path = triangle, color = surfaceColor)
            drawLine(color = borderColor, start = Offset.Zero, end = tip, strokeWidth = strokePx)
            drawLine(color = borderColor, start = topRight, end = tip, strokeWidth = strokePx)
          }
        },
    )
  }
}
