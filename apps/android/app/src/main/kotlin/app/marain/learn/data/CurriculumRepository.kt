package app.marain.learn.data

import android.content.Context
import app.marain.learn.data.model.Curriculum
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.decodeFromStream
import java.io.InputStream

object CurriculumParser {
  private val json = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
  }

  fun parse(rawJson: String): Curriculum = json.decodeFromString(Curriculum.serializer(), rawJson)

  @OptIn(ExperimentalSerializationApi::class)
  fun parse(inputStream: InputStream): Curriculum =
    inputStream.use { stream ->
      json.decodeFromStream(Curriculum.serializer(), stream)
    }
}

class CurriculumRepository(private val context: Context) {
  @Volatile
  private var cached: Curriculum? = null

  fun loadCurriculum(): Curriculum {
    cached?.let { return it }
    return synchronized(this) {
      cached?.let { return@synchronized it }
      val parsed = context.assets.open(ASSET_FILE_NAME).use { stream ->
        CurriculumParser.parse(stream)
      }
      cached = parsed
      parsed
    }
  }

  fun loadCurriculumResult(): Result<Curriculum> = runCatching { loadCurriculum() }

  companion object {
    const val ASSET_FILE_NAME = "curriculum.json"
  }
}
