package app.marain.learn

import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.marain.learn.data.ReadingTheme
import app.marain.learn.ui.CurriculumUiState
import app.marain.learn.ui.MarainApp
import app.marain.learn.ui.MarainViewModel
import app.marain.learn.ui.components.TactileButton
import app.marain.learn.ui.theme.MarainTheme

class MainActivity : ComponentActivity() {
  private val viewModel: MarainViewModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    enableEdgeToEdge()
    setContent {
      val curriculumState by viewModel.curriculumState.collectAsStateWithLifecycle()
      val progress by viewModel.progress.collectAsStateWithLifecycle()
      val todayEpochDay by viewModel.todayEpochDay.collectAsStateWithLifecycle()
      val isDark = progress.readingTheme == ReadingTheme.DARK

      DisposableEffect(isDark) {
        enableEdgeToEdge(
          statusBarStyle = if (isDark) {
            SystemBarStyle.dark(AndroidColor.TRANSPARENT)
          } else {
            SystemBarStyle.light(
              AndroidColor.TRANSPARENT,
              AndroidColor.TRANSPARENT,
            )
          },
          navigationBarStyle = if (isDark) {
            SystemBarStyle.dark(AndroidColor.TRANSPARENT)
          } else {
            SystemBarStyle.light(
              AndroidColor.TRANSPARENT,
              AndroidColor.argb(0x1F, 0x14, 0x14, 0x13),
            )
          },
        )
        onDispose {}
      }

      MarainTheme(
        readingTheme = progress.readingTheme,
        fontScale = progress.fontScale,
      ) {
        Surface(
          modifier = Modifier.fillMaxSize(),
          color = MaterialTheme.colorScheme.background,
        ) {
          when (val state = curriculumState) {
            CurriculumUiState.Loading -> {
              CurriculumLoadingView()
            }

            is CurriculumUiState.Error -> {
              CurriculumErrorView(
                message = state.message,
                onRetry = viewModel::retryLoadCurriculum,
              )
            }

            is CurriculumUiState.Ready -> {
              MarainApp(
                curriculum = state.curriculum,
                progress = progress,
                todayEpochDay = todayEpochDay,
                onCompleteOnboarding = viewModel::onCompleteOnboarding,
                onChapterOpened = viewModel::onChapterOpened,
                onMarkChapterRead = viewModel::onMarkChapterRead,
                onQuizCompleted = viewModel::onQuizCompleted,
                onMasteryCheckCompleted = viewModel::onMasteryCheckCompleted,
                onMarkPhraseMastered = viewModel::onMarkPhraseMastered,
                onToggleBookmark = viewModel::onToggleBookmark,
                onSelectReadingTheme = viewModel::onSelectReadingTheme,
                onSelectFontScale = viewModel::onSelectFontScale,
              )
            }
          }
        }
      }
    }
  }

  override fun onResume() {
    super.onResume()
    viewModel.refreshTodayEpochDay()
  }
}

@Composable
private fun CurriculumLoadingView() {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .windowInsetsPadding(WindowInsets.safeDrawing),
    contentAlignment = Alignment.Center,
  ) {
    CircularProgressIndicator(
      color = MaterialTheme.colorScheme.primary,
    )
  }
}

@Composable
private fun CurriculumErrorView(
  message: String,
  onRetry: () -> Unit,
) {
  Column(
    modifier = Modifier
      .fillMaxSize()
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(horizontal = 24.dp, vertical = 32.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.Center,
  ) {
    Text(
      text = "Unable to load curriculum",
      style = MaterialTheme.typography.headlineSmall,
      color = MaterialTheme.colorScheme.onBackground,
      textAlign = TextAlign.Center,
    )
    Spacer(modifier = Modifier.height(10.dp))
    Text(
      text = message,
      style = MaterialTheme.typography.bodyMedium,
      color = MaterialTheme.colorScheme.onSurfaceVariant,
      textAlign = TextAlign.Center,
    )
    Spacer(modifier = Modifier.height(24.dp))
    TactileButton(
      onClick = onRetry,
      modifier = Modifier.fillMaxWidth(),
    ) {
      Text(
        text = "Try Again",
        style = MaterialTheme.typography.labelLarge,
        fontWeight = FontWeight.Bold,
      )
    }
  }
}
