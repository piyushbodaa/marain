package app.marain.learn

import android.content.SharedPreferences
import app.marain.learn.data.FontScaleOption
import app.marain.learn.data.ProgressEngine
import app.marain.learn.data.ProgressRepository
import app.marain.learn.data.ReadingTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ProgressRepositoryTest {

  private class InMemorySharedPreferences : SharedPreferences {
    val store = linkedMapOf<String, Any?>()
    var commitOrApplyCount: Int = 0
      private set

    override fun getAll(): MutableMap<String, *> = store.toMutableMap()

    override fun getString(key: String?, defValue: String?): String? =
      (store[key] as? String) ?: defValue

    @Suppress("UNCHECKED_CAST")
    override fun getStringSet(key: String?, defValues: MutableSet<String>?): MutableSet<String>? =
      (store[key] as? Set<String>)?.toMutableSet() ?: defValues

    override fun getInt(key: String?, defValue: Int): Int =
      (store[key] as? Int) ?: defValue

    override fun getLong(key: String?, defValue: Long): Long =
      (store[key] as? Long) ?: defValue

    override fun getFloat(key: String?, defValue: Float): Float =
      (store[key] as? Float) ?: defValue

    override fun getBoolean(key: String?, defValue: Boolean): Boolean =
      (store[key] as? Boolean) ?: defValue

    override fun contains(key: String?): Boolean = store.containsKey(key)

    override fun edit(): SharedPreferences.Editor = object : SharedPreferences.Editor {
      private val pending = linkedMapOf<String, Any?>()
      private val removals = linkedSetOf<String>()
      private var clearAll = false

      override fun putString(key: String?, value: String?): SharedPreferences.Editor = apply {
        if (key != null) {
          removals.remove(key)
          pending[key] = value
        }
      }

      override fun putStringSet(key: String?, values: MutableSet<String>?): SharedPreferences.Editor = apply {
        if (key != null) {
          removals.remove(key)
          pending[key] = values?.toSet()
        }
      }

      override fun putInt(key: String?, value: Int): SharedPreferences.Editor = apply {
        if (key != null) {
          removals.remove(key)
          pending[key] = value
        }
      }

      override fun putLong(key: String?, value: Long): SharedPreferences.Editor = apply {
        if (key != null) {
          removals.remove(key)
          pending[key] = value
        }
      }

      override fun putFloat(key: String?, value: Float): SharedPreferences.Editor = apply {
        if (key != null) {
          removals.remove(key)
          pending[key] = value
        }
      }

      override fun putBoolean(key: String?, value: Boolean): SharedPreferences.Editor = apply {
        if (key != null) {
          removals.remove(key)
          pending[key] = value
        }
      }

      override fun remove(key: String?): SharedPreferences.Editor = apply {
        if (key != null) {
          pending.remove(key)
          removals.add(key)
        }
      }

      override fun clear(): SharedPreferences.Editor = apply {
        clearAll = true
        pending.clear()
        removals.clear()
      }

      override fun commit(): Boolean {
        applyChanges()
        return true
      }

      override fun apply() {
        applyChanges()
      }

      private fun applyChanges() {
        commitOrApplyCount += 1
        if (clearAll) store.clear()
        removals.forEach { store.remove(it) }
        pending.forEach { (k, v) ->
          if (v == null) store.remove(k) else store[k] = v
        }
      }
    }

    override fun registerOnSharedPreferenceChangeListener(
      listener: SharedPreferences.OnSharedPreferenceChangeListener?,
    ) = Unit

    override fun unregisterOnSharedPreferenceChangeListener(
      listener: SharedPreferences.OnSharedPreferenceChangeListener?,
    ) = Unit
  }

  @Test
  fun persistenceRoundTrip_restoresAllUserProgressFields() {
    val prefs = InMemorySharedPreferences()
    var today = 20_500L
    val repo1 = ProgressRepository(prefs) { today }

    repo1.completeOnboarding()
    repo1.markChapterRead("ch-1-1")
    repo1.recordQuizResult("ch-1-1", correctCount = 3, totalQuestions = 3, chapterXpReward = 30, maxCombo = 3)
    repo1.markPhraseMastered("llm")
    repo1.toggleBookmark("ch-1-1")
    repo1.setReadingTheme(ReadingTheme.DARK)
    repo1.setFontScale(FontScaleOption.LARGE)

    val expected = repo1.progress.value
    assertTrue(expected.hasCompletedOnboarding)
    assertTrue(expected.bestDailyXpEarned >= expected.dailyXpEarned)

    // Re-instantiate repository from the same backing SharedPreferences
    val repo2 = ProgressRepository(prefs) { today }
    assertEquals(expected, repo2.progress.value)
    assertNotNull(prefs.getString(ProgressRepository.KEY_PROGRESS_JSON, null))
    assertNotNull(prefs.getString(ProgressRepository.KEY_PROGRESS_BACKUP_JSON, null))
  }

  @Test
  fun high15_corruptPrimaryJson_quarantinesPayloadAndRecoversFromBackup() {
    val prefs = InMemorySharedPreferences()
    val repo1 = ProgressRepository(prefs) { 20_500L }

    // Write state #1 and state #2 so backup holds a valid prior snapshot
    repo1.markChapterRead("ch-1-1")
    val firstSnapshot = repo1.progress.value
    repo1.markChapterRead("ch-1-2")

    // Simulate corruption of the primary JSON key
    val corruptPayload = "{not valid json!! truncated"
    prefs.store[ProgressRepository.KEY_PROGRESS_JSON] = corruptPayload

    // Re-open repository: must quarantine corrupt payload and recover valid backup instead of wiping progress!
    val recoveredRepo = ProgressRepository(prefs) { 20_500L }
    assertEquals(
      "Corrupt payload must be preserved in quarantine key",
      corruptPayload,
      prefs.getString(ProgressRepository.KEY_PROGRESS_CORRUPT_QUARANTINE, null),
    )
    assertEquals(
      "Must recover valid progress from backup instead of wiping to empty UserProgress()",
      firstSnapshot,
      recoveredRepo.progress.value,
    )
    assertTrue("ch-1-1" in recoveredRepo.progress.value.completedChapterIds)
    // Primary key should also be healed with valid JSON
    assertNotNull(prefs.getString(ProgressRepository.KEY_PROGRESS_JSON, null))
    assertFalse(prefs.getString(ProgressRepository.KEY_PROGRESS_JSON, "") == corruptPayload)
  }

  @Test
  fun high15_corruptPrimaryWithoutBackup_quarantinesPayloadAndFallsBackSafely() {
    val prefs = InMemorySharedPreferences()
    val corruptPayload = "{\"totalXp\": \"broken"
    prefs.store[ProgressRepository.KEY_PROGRESS_JSON] = corruptPayload

    val repo = ProgressRepository(prefs) { 20_500L }
    assertEquals(corruptPayload, prefs.getString(ProgressRepository.KEY_PROGRESS_CORRUPT_QUARANTINE, null))
    assertEquals(0, repo.progress.value.totalXp)
  }

  @Test
  fun coerceInputValues_recoversUnknownEnumValuesToDefaultsWithoutLosingProgress() {
    val prefs = InMemorySharedPreferences()
    prefs.store[ProgressRepository.KEY_PROGRESS_JSON] = """
      {
        "completedChapterIds": ["ch-1-1"],
        "totalXp": 120,
        "hasCompletedOnboarding": true,
        "readingTheme": "SOLARIZED_FUTURE",
        "fontScale": "GIANT_XXL",
        "unknownFutureField": 42
      }
    """.trimIndent()

    val repo = ProgressRepository(prefs) { 20_500L }
    val state = repo.progress.value
    assertEquals(setOf("ch-1-1"), state.completedChapterIds)
    assertEquals(120, state.totalXp)
    assertTrue(state.hasCompletedOnboarding)
    assertEquals(ReadingTheme.LIGHT, state.readingTheme)
    assertEquals(FontScaleOption.MEDIUM, state.fontScale)
  }

  @Test
  fun med17_noopMutations_skipRedundantSharedPreferencesWrites() {
    val prefs = InMemorySharedPreferences()
    val repo = ProgressRepository(prefs) { 20_500L }
    assertEquals(0, prefs.commitOrApplyCount)

    // Setting already-default values must perform 0 writes
    repo.setReadingTheme(ReadingTheme.LIGHT)
    repo.setFontScale(FontScaleOption.MEDIUM)
    repo.resetOnboarding()
    assertEquals(0, prefs.commitOrApplyCount)

    // Real mutation writes once
    repo.completeOnboarding()
    assertEquals(1, prefs.commitOrApplyCount)
    // Repeating completeOnboarding is a no-op -> still 1 write
    repo.completeOnboarding()
    assertEquals(1, prefs.commitOrApplyCount)

    // Opening the same chapter twice writes once
    repo.markChapterOpened("ch-1-1")
    assertEquals(2, prefs.commitOrApplyCount)
    repo.markChapterOpened("ch-1-1")
    assertEquals(2, prefs.commitOrApplyCount)

    // Reading the same chapter twice writes once
    repo.markChapterRead("ch-1-1")
    assertEquals(3, prefs.commitOrApplyCount)
    repo.markChapterRead("ch-1-1")
    assertEquals(3, prefs.commitOrApplyCount)

    // Mastering the same phrase twice writes once
    val firstPhrase = repo.markPhraseMastered("llm")
    assertTrue(firstPhrase.isNewlyMastered)
    assertEquals(ProgressEngine.FLASHCARD_MASTERY_XP, firstPhrase.xpEarned)
    assertEquals(4, prefs.commitOrApplyCount)

    val repeatPhrase = repo.markPhraseMastered("llm")
    assertFalse(repeatPhrase.isNewlyMastered)
    assertEquals(0, repeatPhrase.xpEarned)
    assertEquals(4, prefs.commitOrApplyCount)
  }
}
