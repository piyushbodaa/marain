package app.marain.learn.data.model

import kotlinx.serialization.Serializable
import kotlin.math.ceil
import kotlin.math.roundToInt

@Serializable
data class Curriculum(
  val version: String,
  val appName: String,
  val tagline: String,
  val modules: List<CurriculumModule>,
  val glossary: List<GlossaryTerm>,
  val labs: List<LabInfo>,
) {
  // Delegated `by lazy` properties have no backing field and are automatically excluded from
  // kotlinx.serialization while providing O(1) / allocation-free lookups after first access.
  private val orderedModulesCached: List<CurriculumModule> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    modules.sortedBy { it.number }
  }

  private val allChaptersOrderedCached: List<Chapter> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    orderedModulesCached.flatMap { mod -> mod.chapters.sortedBy { it.number } }
  }

  private val modulesById: Map<String, CurriculumModule> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    modules.associateBy { it.id }
  }

  private val chaptersById: Map<String, Chapter> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    buildMap {
      modules.forEach { module ->
        module.chapters.forEach { chapter -> put(chapter.id, chapter) }
      }
    }
  }

  private val moduleForChapterId: Map<String, CurriculumModule> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    buildMap {
      modules.forEach { module ->
        module.chapters.forEach { chapter -> put(chapter.id, module) }
      }
    }
  }

  private val glossaryById: Map<String, GlossaryTerm> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    glossary.associateBy { it.id }
  }

  private val labsById: Map<String, LabInfo> by lazy(LazyThreadSafetyMode.PUBLICATION) {
    labs.associateBy { it.id }
  }

  val totalChapters: Int
    get() = allChaptersOrderedCached.size

  fun orderedModules(): List<CurriculumModule> = orderedModulesCached

  fun findModule(moduleId: String): CurriculumModule? = modulesById[moduleId]

  fun findChapter(chapterId: String): Chapter? = chaptersById[chapterId]

  fun findModuleForChapter(chapterId: String): CurriculumModule? = moduleForChapterId[chapterId]

  fun findGlossaryTerm(termId: String): GlossaryTerm? = glossaryById[termId]

  fun findLab(labId: String?): LabInfo? = if (labId == null) null else labsById[labId]

  fun allChaptersOrdered(): List<Chapter> = allChaptersOrderedCached
}

@Serializable
data class MasteryCheck(
  val id: String,
  val title: String,
  val subtitle: String = "",
  val passThreshold: Double = 0.75,
  val xpReward: Int = 40,
  val estimatedMinutes: Int = 2,
  val questions: List<QuizQuestion> = emptyList(),
) {
  val passingScorePercent: Int
    get() = (passThreshold.coerceIn(0.0, 1.0) * 100.0).roundToInt()

  val minCorrectToPass: Int
    get() = if (questions.isEmpty()) {
      0
    } else {
      ceil(questions.size * passThreshold.coerceIn(0.0, 1.0) - 1e-9).toInt().coerceIn(1, questions.size)
    }
}

@Serializable
data class CurriculumModule(
  val id: String,
  val number: Int,
  val title: String,
  val subtitle: String,
  val icon: String,
  val accentHex: String,
  val estimatedMinutes: Int,
  val recommendedLabId: String? = null,
  val chapters: List<Chapter>,
  val masteryCheck: MasteryCheck? = null,
) {
  val isPhoneOnly: Boolean
    get() = recommendedLabId == null && chapters.all { it.relatedLabId == null }
}

@Serializable
data class Visual(
  val id: String,
  val source: String,
  val reference: String? = null,
  val caption: String,
  val alt: String,
  val seconds: Int? = null,
)

@Serializable
data class Chapter(
  val id: String,
  val moduleId: String,
  val number: Int,
  val title: String,
  val readMinutes: Int,
  val xpReward: Int,
  val summary: String,
  val analogy: Analogy,
  val sections: List<ChapterSection>,
  val keyTakeaways: List<String>,
  val glossaryTermIds: List<String>,
  val relatedLabId: String? = null,
  val quiz: List<QuizQuestion>,
  val visual: Visual? = null,
)

@Serializable
data class Analogy(
  val title: String,
  val body: String,
)

@Serializable
data class ChapterSection(
  val heading: String,
  val body: String,
  val callout: Callout? = null,
  val visual: Visual? = null,
)

@Serializable
data class Callout(
  val type: String,
  val title: String,
  val body: String,
)

@Serializable
data class QuizQuestion(
  val id: String,
  val type: String,
  val question: String,
  val options: List<String>,
  val correctIndex: Int,
  val explanation: String,
  val visual: Visual? = null,
)

@Serializable
data class GlossaryTerm(
  val id: String,
  val term: String,
  val shortDef: String,
  val analogy: String,
  val category: String,
  val example: String,
  val visual: Visual? = null,
)

@Serializable
data class LabInfo(
  val id: String,
  val title: String,
  val subtitle: String,
  val difficulty: String,
  val estimatedMinutes: Int,
  val xpReward: Int,
  val moduleId: String,
  val description: String,
  val desktopOnly: Boolean = false,
)
