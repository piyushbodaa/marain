package app.marain.learn.ui.components

import android.graphics.BitmapFactory
import android.media.AudioManager
import android.util.LruCache
import android.widget.MediaController
import android.widget.VideoView
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.defaultMinSize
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.marain.learn.data.model.Visual
import java.io.File
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext

private object VisualPosterCache {
  private const val MAX_CACHE_BYTES = 16 * 1024 * 1024

  private val cache = object : LruCache<String, ImageBitmap>(MAX_CACHE_BYTES) {
    override fun sizeOf(key: String, value: ImageBitmap): Int =
      (value.width * value.height * 4).coerceAtLeast(1)
  }

  fun get(key: String): ImageBitmap? = cache.get(key)

  fun put(key: String, bitmap: ImageBitmap) {
    cache.put(key, bitmap)
  }
}

@Composable
fun VisualExample(example: Visual?, review: Boolean = false) {
  if (example == null) return
  val context = LocalContext.current
  var open by rememberSaveable(example.id) { mutableStateOf(false) }
  var playing by rememberSaveable(example.id) { mutableStateOf(false) }
  val needsPoster = !review || open
  val targetKey = if (open) "${example.id}:full" else "${example.id}:thumb"
  val initialPoster = if (needsPoster) {
    VisualPosterCache.get("${example.id}:full") ?: VisualPosterCache.get("${example.id}:thumb")
  } else {
    null
  }
  val poster by produceState(initialValue = initialPoster, example.id, needsPoster, open) {
    if (!needsPoster) return@produceState
    val existing = VisualPosterCache.get("${example.id}:full")
      ?: if (!open) VisualPosterCache.get("${example.id}:thumb") else null
    if (existing != null) {
      value = existing
      return@produceState
    }
    value = try {
      withContext(Dispatchers.IO) {
        val options = BitmapFactory.Options().apply {
          inSampleSize = if (open) 1 else 2
        }
        context.assets.open("media/${example.id}.webp").use {
          BitmapFactory.decodeStream(it, null, options)?.asImageBitmap()
        }
      }?.also { decoded ->
        VisualPosterCache.put(targetKey, decoded)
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
  if (reference == null) {
    Text(
      text = example.source,
      style = MaterialTheme.typography.labelMedium,
      color = MaterialTheme.colorScheme.primary,
      modifier = Modifier.padding(vertical = 4.dp),
    )
  } else {
    Box(
      contentAlignment = Alignment.CenterStart,
      modifier = Modifier
        .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
        .clickable(role = Role.Button, onClickLabel = "Open source reference") {
          // Offline devices may have no browser installed.
          try { handler.openUri(reference) } catch (_: IllegalArgumentException) { }
        },
    ) {
      Text(
        text = "${example.source} ↗",
        style = MaterialTheme.typography.labelMedium,
        color = MaterialTheme.colorScheme.primary,
        textDecoration = TextDecoration.Underline,
      )
    }
  }
}

@Composable
private fun Walkthrough(example: Visual, modifier: Modifier, onFinish: () -> Unit) {
  val context = LocalContext.current
  // VideoView needs a seekable path. Stage just the selected clip in private cache.
  val video by produceState<File?>(null, example.id) {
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
      val toDelete = temp
      if (toDelete != null) {
        withContext(NonCancellable + Dispatchers.IO) {
          toDelete.delete()
        }
      }
    }
  }
  video?.let { file ->
    AndroidView(
      modifier = modifier,
      factory = { ctx ->
        VideoView(ctx).apply {
          // Silent walkthrough clips should not pause background audio or podcasts.
          setAudioFocusRequest(AudioManager.AUDIOFOCUS_NONE)
          setMediaController(MediaController(ctx))
          setOnPreparedListener { mediaPlayer ->
            mediaPlayer.setVolume(0f, 0f)
          }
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
