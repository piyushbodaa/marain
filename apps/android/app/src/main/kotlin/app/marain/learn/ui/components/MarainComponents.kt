package app.marain.learn.ui.components

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import app.marain.learn.data.FontScaleOption
import app.marain.learn.data.ReadingTheme
import app.marain.learn.data.model.GlossaryTerm
import app.marain.learn.ui.theme.LocalMarainColors

fun categoryDisplayLabel(category: String): String = when (category.lowercase().trim()) {
  "all" -> "All"
  "foundations" -> "Foundations"
  "tokens" -> "Tokens"
  "money" -> "Money"
  "agents" -> "Agents"
  "cli" -> "CLI"
  "building" -> "Building"
  else -> category.replaceFirstChar { it.uppercase() }
}

/**
 * Chunky Duolingo-style tactile 3D button with a darker solid bottom lip that physically
 * depresses when pressed without squashing or clipping scaled text.
 */
@Composable
fun TactileButton(
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  enabled: Boolean = true,
  fillColor: Color = MaterialTheme.colorScheme.primary,
  lipColor: Color = LocalMarainColors.current.primaryLip,
  contentColor: Color = MaterialTheme.colorScheme.onPrimary,
  borderColor: Color? = null,
  height: Dp = 52.dp,
  lipDepth: Dp = 4.dp,
  cornerRadius: Dp = 14.dp,
  content: @Composable RowScope.() -> Unit,
) {
  val marain = LocalMarainColors.current
  val interactionSource = remember { MutableInteractionSource() }
  val isPressed by interactionSource.collectIsPressedAsState()
  val effectiveFill = if (enabled) fillColor else MaterialTheme.colorScheme.surfaceVariant
  val effectiveLip = if (enabled) lipColor else marain.neutralLip
  val effectiveBorder = if (enabled) {
    borderColor?.let { BorderStroke(1.5.dp, it) }
  } else {
    BorderStroke(1.dp, marain.cardBorder)
  }
  val topOffset by animateDpAsState(
    targetValue = if (isPressed && enabled) lipDepth - 1.dp else 0.dp,
    animationSpec = tween(durationMillis = 70),
    label = "tactileBtnOffset",
  )

  Box(
    modifier = modifier
      .height(IntrinsicSize.Min)
      .clickable(
        interactionSource = interactionSource,
        indication = null,
        enabled = enabled,
        role = Role.Button,
        onClick = onClick,
      ),
  ) {
    // Solid darker bottom lip matched dynamically to the raised face height
    Box(
      modifier = Modifier
        .fillMaxWidth()
        .fillMaxHeight()
        .padding(top = lipDepth)
        .clip(RoundedCornerShape(cornerRadius))
        .background(effectiveLip),
    )

    // Raised top button face that shifts downward cleanly on press
    Surface(
      modifier = Modifier
        .fillMaxWidth()
        .padding(bottom = lipDepth)
        .offset { IntOffset(0, topOffset.roundToPx()) }
        .defaultMinSize(minHeight = height),
      shape = RoundedCornerShape(cornerRadius),
      color = effectiveFill,
      contentColor = if (enabled) contentColor else MaterialTheme.colorScheme.onSurfaceVariant,
      border = effectiveBorder,
    ) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 16.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
        content = content,
      )
    }
  }
}

/**
 * Shared tactile option card used by both lesson Practice Checks and Unit Mastery Checks.
 */
@Composable
fun TactileOptionCard(
  letter: String,
  optionText: String,
  isChosen: Boolean,
  isCorrectOption: Boolean,
  hasChecked: Boolean,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  val interaction = remember { MutableInteractionSource() }
  val isPressed by interaction.collectIsPressedAsState()

  val borderColor = when {
    hasChecked && isCorrectOption -> marain.correctAccent
    hasChecked && isChosen && !isCorrectOption -> marain.wrongAccent
    isChosen -> MaterialTheme.colorScheme.primary
    else -> marain.cardBorder
  }
  val lipColor = when {
    hasChecked && isCorrectOption -> marain.correctAccent
    hasChecked && isChosen && !isCorrectOption -> marain.wrongAccent
    isChosen -> MaterialTheme.colorScheme.primary
    else -> marain.neutralLip
  }
  val faceColor = when {
    hasChecked && isCorrectOption -> marain.correctContainer
    hasChecked && isChosen && !isCorrectOption -> marain.wrongContainer
    isChosen -> MaterialTheme.colorScheme.primaryContainer
    else -> MaterialTheme.colorScheme.surface
  }

  val isFlattened = isChosen || isPressed || (hasChecked && isCorrectOption)
  val lipDepth by animateDpAsState(
    targetValue = if (isFlattened) 1.dp else 4.dp,
    animationSpec = tween(durationMillis = 80),
    label = "optionLip",
  )

  Box(
    modifier = modifier
      .fillMaxWidth()
      .padding(top = 4.dp - lipDepth)
      .clip(RoundedCornerShape(14.dp))
      .background(lipColor)
      .padding(bottom = lipDepth)
      .selectable(
        selected = isChosen,
        enabled = !hasChecked,
        role = Role.RadioButton,
        interactionSource = interaction,
        indication = null,
        onClick = onClick,
      ),
  ) {
    Surface(
      modifier = Modifier.fillMaxWidth(),
      shape = RoundedCornerShape(14.dp),
      color = faceColor,
      border = BorderStroke(
        width = if (isChosen || (hasChecked && isCorrectOption)) 1.8.dp else 1.5.dp,
        color = borderColor,
      ),
    ) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 15.dp, vertical = 15.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(13.dp),
      ) {
        Surface(
          modifier = Modifier.defaultMinSize(minWidth = 28.dp, minHeight = 28.dp),
          shape = RoundedCornerShape(7.dp),
          color = when {
            hasChecked && isCorrectOption -> marain.correctAccent
            hasChecked && isChosen && !isCorrectOption -> marain.wrongAccent
            isChosen -> MaterialTheme.colorScheme.primary
            else -> Color.Transparent
          },
          border = if (!isChosen && !(hasChecked && isCorrectOption)) {
            BorderStroke(1.dp, marain.cardBorder)
          } else {
            null
          },
        ) {
          Box(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
            contentAlignment = Alignment.Center,
          ) {
            Text(
              text = letter,
              style = MaterialTheme.typography.labelMedium,
              fontWeight = FontWeight.Bold,
              color = when {
                hasChecked && isCorrectOption -> marain.onCorrectAccent
                hasChecked && isChosen && !isCorrectOption -> marain.onWrongAccent
                isChosen -> MaterialTheme.colorScheme.onPrimary
                else -> MaterialTheme.colorScheme.onSurfaceVariant
              },
            )
          }
        }

        Text(
          text = rememberMarkdown(optionText),
          style = MaterialTheme.typography.bodyLarge,
          color = MaterialTheme.colorScheme.onSurface,
          modifier = Modifier.weight(1f),
        )

        if (hasChecked && isCorrectOption) {
          Icon(
            imageVector = Icons.Rounded.CheckCircle,
            contentDescription = "Correct",
            tint = marain.correctAccent,
            modifier = Modifier.size(20.dp),
          )
        } else if (hasChecked && isChosen && !isCorrectOption) {
          Icon(
            imageVector = Icons.Rounded.Cancel,
            contentDescription = "Incorrect",
            tint = marain.wrongAccent,
            modifier = Modifier.size(20.dp),
          )
        }
      }
    }
  }
}

/**
 * Shared 3-column result metric cell used by quiz and mastery check summary screens.
 */
@Composable
fun ResultMetricCell(
  value: String,
  label: String,
  valueColor: Color,
  modifier: Modifier = Modifier,
) {
  val marain = LocalMarainColors.current
  Column(
    modifier = modifier.padding(horizontal = 6.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.spacedBy(3.dp),
  ) {
    Text(
      text = value,
      style = MaterialTheme.typography.titleLarge,
      fontWeight = FontWeight.ExtraBold,
      color = valueColor,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
    Text(
      text = label,
      style = MaterialTheme.typography.labelSmall,
      color = marain.inkMuted,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
  }
}

@Composable
fun EditorialProgressBar(
  progress: Float,
  fillColor: Color,
  modifier: Modifier = Modifier,
  height: Dp = 5.dp,
  trackColor: Color = MaterialTheme.colorScheme.surfaceVariant,
) {
  val animated by animateFloatAsState(
    targetValue = progress.coerceIn(0f, 1f),
    animationSpec = tween(durationMillis = 420),
    label = "progressBar",
  )
  Box(
    modifier = modifier
      .fillMaxWidth()
      .height(height)
      .clip(RoundedCornerShape(999.dp))
      .background(trackColor),
  ) {
    if (animated > 0f) {
      Box(
        modifier = Modifier
          .fillMaxWidth(animated)
          .height(height)
          .clip(RoundedCornerShape(999.dp))
          .background(fillColor),
      )
    }
  }
}

@Composable
fun ReadingAppearanceControls(
  selectedTheme: ReadingTheme,
  selectedFontScale: FontScaleOption,
  onSelectTheme: (ReadingTheme) -> Unit,
  onSelectFontScale: (FontScaleOption) -> Unit,
  modifier: Modifier = Modifier,
  showPreviewText: Boolean = true,
) {
  val marain = LocalMarainColors.current
  Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(16.dp)) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Text(
        text = "THEME",
        style = MaterialTheme.typography.labelSmall,
        color = marain.inkMuted,
      )
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        ReadingTheme.entries.forEach { theme ->
          val isSelected = theme == selectedTheme
          val swatchBg = when (theme) {
            ReadingTheme.LIGHT -> Color(0xFFFAF9F5)
            ReadingTheme.SEPIA -> Color(0xFFF4ECD8)
            ReadingTheme.DARK -> Color(0xFF101214)
          }
          val swatchInk = when (theme) {
            ReadingTheme.LIGHT -> Color(0xFF141413)
            ReadingTheme.SEPIA -> Color(0xFF2B2218)
            ReadingTheme.DARK -> Color(0xFFF2F0EA)
          }
          Surface(
            modifier = Modifier
              .weight(1f)
              .clip(RoundedCornerShape(12.dp))
              .selectable(
                selected = isSelected,
                role = Role.RadioButton,
                onClick = { onSelectTheme(theme) },
              ),
            shape = RoundedCornerShape(12.dp),
            color = swatchBg,
            border = BorderStroke(
              width = if (isSelected) 2.dp else 1.dp,
              color = if (isSelected) MaterialTheme.colorScheme.primary else marain.cardBorder,
            ),
          ) {
            Column(
              modifier = Modifier
                .defaultMinSize(minHeight = 48.dp)
                .padding(vertical = 12.dp, horizontal = 8.dp),
              horizontalAlignment = Alignment.CenterHorizontally,
              verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
              Box(
                modifier = Modifier
                  .defaultMinSize(minWidth = 22.dp, minHeight = 22.dp)
                  .clip(CircleShape)
                  .background(
                    if (isSelected) MaterialTheme.colorScheme.primary else swatchInk.copy(alpha = 0.12f),
                  )
                  .padding(horizontal = 4.dp, vertical = 2.dp),
                contentAlignment = Alignment.Center,
              ) {
                if (isSelected) {
                  Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimary,
                    modifier = Modifier.size(14.dp),
                  )
                } else {
                  Text(
                    text = "Aa",
                    style = MaterialTheme.typography.labelSmall,
                    color = swatchInk,
                  )
                }
              }
              Text(
                text = theme.label,
                style = MaterialTheme.typography.labelMedium,
                color = swatchInk,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
              )
            }
          }
        }
      }
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Text(
        text = "TEXT SIZE",
        style = MaterialTheme.typography.labelSmall,
        color = marain.inkMuted,
      )
      Surface(
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(1.dp, marain.cardBorder),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .selectableGroup()
            .padding(4.dp),
          horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          FontScaleOption.entries.forEach { option ->
            val isSelected = option == selectedFontScale
            Surface(
              modifier = Modifier
                .weight(1f)
                .heightIn(min = 48.dp)
                .clip(RoundedCornerShape(9.dp))
                .selectable(
                  selected = isSelected,
                  role = Role.RadioButton,
                  onClick = { onSelectFontScale(option) },
                ),
              shape = RoundedCornerShape(9.dp),
              color = if (isSelected) MaterialTheme.colorScheme.surface else Color.Transparent,
              border = if (isSelected) BorderStroke(1.dp, marain.cardBorder) else null,
            ) {
              Box(
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center,
              ) {
                Text(
                  text = "${option.shortLabel} · ${option.label}",
                  style = MaterialTheme.typography.labelMedium,
                  fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                  color = if (isSelected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                )
              }
            }
          }
        }
      }
    }

    if (showPreviewText) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(IntrinsicSize.Min)
          .clip(RoundedCornerShape(10.dp))
          .background(marain.analogyContainer),
      ) {
        Box(
          modifier = Modifier
            .width(3.dp)
            .fillMaxHeight()
            .background(MaterialTheme.colorScheme.primary),
        )
        Column(
          modifier = Modifier
            .weight(1f)
            .padding(horizontal = 14.dp, vertical = 12.dp),
          verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
          Text(
            text = "READING PREVIEW",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
          )
          Text(
            text = "Think of an AI model like a super-fast autocomplete that has read billions of books and predicts the next helpful word.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
          )
        }
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GlossaryTermBottomSheet(
  term: GlossaryTerm,
  onDismiss: () -> Unit,
) {
  val marain = LocalMarainColors.current
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  ModalBottomSheet(
    onDismissRequest = onDismiss,
    sheetState = sheetState,
    containerColor = MaterialTheme.colorScheme.surface,
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .verticalScroll(rememberScrollState())
        .padding(horizontal = 22.dp)
        .padding(bottom = 32.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      Text(
        text = "${categoryDisplayLabel(term.category).uppercase()} · PHRASEBOOK",
        style = MaterialTheme.typography.labelSmall,
        color = MaterialTheme.colorScheme.primary,
      )

      Text(
        text = term.term,
        style = MaterialTheme.typography.headlineMedium,
        color = MaterialTheme.colorScheme.onSurface,
      )

      Text(
        text = rememberMarkdown(term.shortDef),
        style = MaterialTheme.typography.bodyLarge,
        color = MaterialTheme.colorScheme.onSurface,
      )

      VisualExample(term.visual)

      // Editorial left-bar Everyday Analogy
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(IntrinsicSize.Min)
          .clip(RoundedCornerShape(10.dp))
          .background(marain.analogyContainer),
      ) {
        Box(
          modifier = Modifier
            .width(3.dp)
            .fillMaxHeight()
            .background(marain.analogyAccent),
        )
        Column(
          modifier = Modifier
            .weight(1f)
            .padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
          Text(
            text = "EVERYDAY ANALOGY",
            style = MaterialTheme.typography.labelSmall,
            color = marain.analogyAccent,
          )
          Text(
            text = rememberMarkdown(term.analogy),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
          )
        }
      }

      if (term.example.isNotBlank()) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .clip(RoundedCornerShape(10.dp))
            .background(marain.exampleContainer),
        ) {
          Box(
            modifier = Modifier
              .width(3.dp)
              .fillMaxHeight()
              .background(marain.exampleAccent),
          )
          Column(
            modifier = Modifier
              .weight(1f)
              .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
          ) {
            Text(
              text = "REAL EXAMPLE",
              style = MaterialTheme.typography.labelSmall,
              color = marain.exampleAccent,
            )
            Text(
              text = rememberMarkdown(term.example),
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurface,
            )
          }
        }
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReadingAppearanceBottomSheet(
  selectedTheme: ReadingTheme,
  selectedFontScale: FontScaleOption,
  onSelectTheme: (ReadingTheme) -> Unit,
  onSelectFontScale: (FontScaleOption) -> Unit,
  onDismiss: () -> Unit,
) {
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  ModalBottomSheet(
    onDismissRequest = onDismiss,
    sheetState = sheetState,
    containerColor = MaterialTheme.colorScheme.surface,
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .verticalScroll(rememberScrollState())
        .padding(horizontal = 22.dp)
        .padding(bottom = 32.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      Text(
        text = "Reading Appearance",
        style = MaterialTheme.typography.titleLarge,
        color = MaterialTheme.colorScheme.onSurface,
      )
      HorizontalDivider(color = LocalMarainColors.current.hairlineDivider)
      ReadingAppearanceControls(
        selectedTheme = selectedTheme,
        selectedFontScale = selectedFontScale,
        onSelectTheme = onSelectTheme,
        onSelectFontScale = onSelectFontScale,
        showPreviewText = true,
      )
    }
  }
}
