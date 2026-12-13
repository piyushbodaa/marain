package app.marain.learn.ui.components

import android.graphics.BitmapFactory
import android.widget.MediaController
import android.widget.VideoView
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.marain.learn.data.model.Visual
import java.io.File
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun VisualExample(example: Visual?, review: Boolean = false) {
  if (example == null) return
  val context = LocalContext.current
  var open by remember(example) { mutableStateOf(false) }
  var playing by remember(example) { mutableStateOf(false) }
  val poster by produceState<ImageBitmap?>(null, example, open || !review) {
    if (review && !open) return@produceState
    value = try {
      withContext(Dispatchers.IO) {
        context.assets.open("media/${example.id}.webp").use {
          BitmapFactory.decodeStream(it)?.asImageBitmap()
        }
      }
    } catch (_: IOException) {
      null
    }
  }
  val frame = Modifier.fillMaxWidth().aspectRatio(2f)

  if (review) {
    TextButton(onClick = { open = true }) { Text("See a visual example") }
  } else {
    Column(Modifier.fillMaxWidth()) {
      val image = poster
      if (image == null) {
        Spacer(frame)
      } else {
        Image(
          bitmap = image,
          contentDescription = example.alt,
          modifier = frame.clip(RoundedCornerShape(12.dp))
            .clickable(onClickLabel = "Enlarge image") { open = true },
        )
      }
      Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
          Text(
            text = example.caption,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          CaptureSource(example)
        }
        TextButton(onClick = {
          playing = example.seconds != null
          open = true
        }) {
          if (example.seconds != null) {
            Icon(Icons.Rounded.PlayArrow, contentDescription = null)
            Text("Play · ${example.seconds}s")
          } else {
            Icon(Icons.Rounded.ZoomIn, contentDescription = "Enlarge image")
          }
        }
      }
    }
  }

  if (open) {
    val dismiss = {
      open = false
      playing = false
    }
    Dialog(onDismissRequest = dismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
      Surface(modifier = Modifier.fillMaxWidth(.97f), shape = RoundedCornerShape(16.dp)) {
        Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
          if (playing) {
            Walkthrough(example, frame) { playing = false }
          } else {
            poster?.let { Image(bitmap = it, contentDescription = null, modifier = frame) }
          }
          Column(Modifier.padding(16.dp)) {
            Text(example.alt, style = MaterialTheme.typography.bodyMedium)
            CaptureSource(example)
          }
          Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            TextButton(onClick = dismiss) { Text("Close") }
            if (example.seconds != null && !playing) {
              TextButton(onClick = { playing = true }) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                Text("Play demo · ${example.seconds}s")
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun CaptureSource(example: Visual) {
  val handler = LocalUriHandler.current
  val reference = example.reference?.takeIf { it.startsWith("https://") }
  Text(
    text = if (reference == null) example.source else "${example.source} ↗",
    style = MaterialTheme.typography.labelMedium,
    color = MaterialTheme.colorScheme.primary,
    textDecoration = if (reference != null) TextDecoration.Underline else null,
    modifier = if (reference == null) Modifier else Modifier.clickable {
      // Offline devices may have no browser installed.
      try { handler.openUri(reference) } catch (_: IllegalArgumentException) { }
    }.padding(vertical = 6.dp),
  )
}

@Composable
private fun Walkthrough(example: Visual, modifier: Modifier, onFinish: () -> Unit) {
  val context = LocalContext.current
  // VideoView needs a seekable path. Stage just the selected clip in private cache.
  val video by produceState<File?>(null, example) {
    var temp: File? = null
    try {
      value = withContext(Dispatchers.IO) {
        val file = File.createTempFile("demo-", ".mp4", context.cacheDir)
        temp = file
        context.assets.open("media/${example.id}.mp4").use { input ->
          file.outputStream().use { output -> input.copyTo(output) }
        }
        file
      }
      awaitDispose { }
    } catch (_: IOException) {
      onFinish()
    } finally {
      temp?.delete()
    }
  }
  video?.let { file ->
    AndroidView(
      modifier = modifier,
      factory = { ctx ->
        VideoView(ctx).apply {
          setMediaController(MediaController(ctx))
          setOnCompletionListener { onFinish() }
          setOnErrorListener { _, _, _ ->
            onFinish()
            true
          }
          setVideoPath(file.absolutePath)
          start()
        }
      },
      onRelease = { it.stopPlayback() },
    )
  }
}
