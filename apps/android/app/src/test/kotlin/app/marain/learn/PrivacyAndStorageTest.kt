package app.marain.learn

import app.marain.learn.data.FontScaleOption
import app.marain.learn.data.PrivacyPolicyContent
import app.marain.learn.data.ProgressRepository
import app.marain.learn.data.ReadingTheme
import app.marain.learn.data.UserProgress
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

class PrivacyAndStorageTest {

  private val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
  }

  private fun locateAppDir(): File {
    val cwd = File(System.getProperty("user.dir") ?: ".").canonicalFile
    val candidates = listOf(
      cwd,
      File(cwd, "app"),
      File(cwd, "apps/android/app"),
    )
    return candidates.firstOrNull { File(it, "src/main/AndroidManifest.xml").isFile }
      ?: error("Could not locate apps/android/app directory from cwd=${cwd.path}")
  }

  private fun parseXml(file: File) = DocumentBuilderFactory.newInstance().apply {
    isNamespaceAware = true
    setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)
  }.newDocumentBuilder().parse(file)

  @Test
  fun storageContract_preservesV110UserProgressJsonBackwardsCompatibility() {
    assertEquals("marain_learn_prefs", ProgressRepository.PREFS_NAME)
    assertEquals("user_progress_json", ProgressRepository.KEY_PROGRESS_JSON)

    // Simulated persisted payload from Marain v1.1.0 (versionCode = 2)
    val v110Payload = """
      {
        "completedChapterIds": ["ch-1-1"],
        "completedQuizChapterIds": ["ch-1-1"],
        "quizBestScores": {"ch-1-1": 3},
        "quizTotalAnswered": 3,
        "quizTotalCorrect": 3,
        "totalXp": 50,
        "dailyXpEarned": 50,
        "dailyXpEpochDay": 20779,
        "currentStreakDays": 2,
        "longestStreakDays": 2,
        "lastActivityEpochDay": 20779,
        "bestQuizCombo": 3,
        "masteredPhraseIds": ["llm", "token"],
        "bookmarkedChapterIds": ["ch-1-1"],
        "lastOpenedChapterId": "ch-1-1",
        "hasCompletedOnboarding": true,
        "readingTheme": "SEPIA",
        "fontScale": "LARGE"
      }
    """.trimIndent()

    val restored = json.decodeFromString(UserProgress.serializer(), v110Payload)
    assertEquals(setOf("ch-1-1"), restored.completedChapterIds)
    assertEquals(setOf("ch-1-1"), restored.completedQuizChapterIds)
    assertEquals(50, restored.totalXp)
    assertEquals(2, restored.currentStreakDays)
    assertEquals(setOf("llm", "token"), restored.masteredPhraseIds)
    assertEquals(setOf("ch-1-1"), restored.bookmarkedChapterIds)
    assertTrue(restored.hasCompletedOnboarding)
    assertEquals(ReadingTheme.SEPIA, restored.readingTheme)
    assertEquals(FontScaleOption.LARGE, restored.fontScale)

    // New mastery & daily-best fields default safely when reading v1.1.0 persisted progress
    assertTrue(restored.quizBestPercents.isEmpty())
    assertTrue(restored.attemptedQuizChapterIds.isEmpty())
    assertTrue(restored.passedMasteryModuleIds.isEmpty())
    assertTrue(restored.masteryBestScores.isEmpty())
    assertTrue(restored.masteryBestPercents.isEmpty())
    assertTrue(restored.masteryAttemptCounts.isEmpty())
    assertEquals(0, restored.bestDailyXpEarned)
  }

  @Test
  fun storageContract_roundTripsMasteryCheckAndBestDailyXpFieldsCleanly() {
    val state = UserProgress(
      completedChapterIds = setOf("ch-1-1", "ch-1-2"),
      completedQuizChapterIds = setOf("ch-1-1", "ch-1-2"),
      quizBestScores = mapOf("ch-1-1" to 3, "ch-1-2" to 2),
      quizBestPercents = mapOf("ch-1-1" to 100, "ch-1-2" to 67),
      attemptedQuizChapterIds = setOf("ch-1-1", "ch-1-2", "ch-1-3"),
      passedMasteryModuleIds = setOf("mod-1-what-is-ai"),
      masteryBestScores = mapOf("mod-1-what-is-ai" to 4),
      masteryBestPercents = mapOf("mod-1-what-is-ai" to 100),
      masteryAttemptCounts = mapOf("mod-1-what-is-ai" to 2),
      bestDailyXpEarned = 75,
    )

    val encoded = json.encodeToString(UserProgress.serializer(), state)
    val decoded = json.decodeFromString(UserProgress.serializer(), encoded)
    assertEquals(state, decoded)
  }

  @Test
  fun privacyPolicyContent_disclosesOfflineLocalOnlyDisabledBackupsAndMatchesWebPolicy() {
    val combined = buildString {
      appendLine(PrivacyPolicyContent.TITLE)
      appendLine(PrivacyPolicyContent.SUMMARY)
      PrivacyPolicyContent.sections.forEach { s ->
        appendLine(s.heading)
        s.paragraphs.forEach { appendLine(it) }
        s.bullets.forEach { appendLine(it) }
      }
    }

    assertEquals("app.marain.learn", PrivacyPolicyContent.PACKAGE_ID)
    assertEquals(6, PrivacyPolicyContent.sections.size)
    assertTrue(combined.contains("100% offline", ignoreCase = true))
    assertTrue(combined.contains("marain_learn_prefs.xml"))
    assertTrue(combined.contains("cloud backup", ignoreCase = true))
    assertTrue(combined.contains("device-to-device", ignoreCase = true))
    assertTrue(combined.contains("android.permission.INTERNET"))
    assertEquals("https://marain.fun", PrivacyPolicyContent.WEBSITE_URL)
    assertEquals("https://marain.fun/privacy", PrivacyPolicyContent.WEB_URL)
    assertEquals("https://github.com/piyushbodaa/marain", PrivacyPolicyContent.SOURCE_CODE_URL)
    assertTrue(combined.contains("https://marain.fun/privacy"))
    assertFalse("Must not reference legacy privacy URL", combined.contains("piyushbodaa.com/marain"))
    assertFalse("Must not reference legacy brand", combined.contains("zero2ai", ignoreCase = true))

    // Section 4 & Section 6 parity with apps/marain-web/privacy.html (MED-36)
    val section4 = PrivacyPolicyContent.sections[3]
    assertTrue(
      "Section 4 must disclose 7 Unit Mastery Checks",
      section4.paragraphs.any { it.contains("7 Unit Mastery Checks") },
    )
    val section6 = PrivacyPolicyContent.sections[5]
    assertEquals("6. Open Source, Policy Updates & Contact", section6.heading)
    assertTrue(
      "Section 6 must disclose MIT License",
      section6.paragraphs.any { it.contains("MIT License") },
    )
    assertTrue(
      "Section 6 must include GitHub audit URL",
      section6.paragraphs.any { it.contains("https://github.com/piyushbodaa/marain") },
    )

    val appDir = locateAppDir()
    val webPrivacyFile = File(appDir, "../../marain-web/privacy.html").canonicalFile
    assertTrue("Expected web privacy policy at ${webPrivacyFile.path}", webPrivacyFile.isFile)
    val webHtml = webPrivacyFile.readText(Charsets.UTF_8)
    listOf(
      "app.marain.learn",
      "https://marain.fun/privacy",
      "marain_learn_prefs.xml",
      "allowBackup=\"false\"",
      "android.permission.INTERNET",
      "7 Unit Mastery Checks",
      "6. Open Source, Policy Updates",
      "MIT License",
      "https://github.com/piyushbodaa/marain",
    ).forEach { expectedClaim ->
      assertTrue(
        "Web privacy.html missing expected parity claim: $expectedClaim",
        webHtml.contains(expectedClaim),
      )
    }
  }

  @Test
  fun androidManifestAndBackupXml_enforceZeroPermissionsAndDisabledBackups() {
    val appDir = locateAppDir()
    val androidNs = "http://schemas.android.com/apk/res/android"
    val expectedExcludedDomains = setOf("root", "file", "database", "sharedpref", "external")

    // 1. AndroidManifest.xml: zero permissions + allowBackup="false" + backup rule attributes
    val manifestFile = File(appDir, "src/main/AndroidManifest.xml")
    assertTrue("AndroidManifest.xml not found at ${manifestFile.path}", manifestFile.isFile)
    val manifestDoc = parseXml(manifestFile)
    assertEquals(
      "Marain must declare ZERO <uses-permission> tags",
      0,
      manifestDoc.getElementsByTagName("uses-permission").length,
    )
    assertEquals(
      "Marain must declare ZERO <uses-permission-sdk-23> tags",
      0,
      manifestDoc.getElementsByTagName("uses-permission-sdk-23").length,
    )
    val appElement = manifestDoc.getElementsByTagName("application").item(0) as? Element
    assertNotNull("Expected <application> element in AndroidManifest.xml", appElement)
    appElement!!
    assertEquals("false", appElement.getAttributeNS(androidNs, "allowBackup"))
    assertEquals("@xml/backup_rules", appElement.getAttributeNS(androidNs, "fullBackupContent"))
    assertEquals("@xml/data_extraction_rules", appElement.getAttributeNS(androidNs, "dataExtractionRules"))

    // 2. res/xml/backup_rules.xml: excludes all 5 storage domains, includes nothing
    val backupRulesFile = File(appDir, "src/main/res/xml/backup_rules.xml")
    assertTrue("backup_rules.xml not found", backupRulesFile.isFile)
    val backupDoc = parseXml(backupRulesFile)
    assertEquals(0, backupDoc.getElementsByTagName("include").length)
    val backupExcluded = buildSet {
      val nodes = backupDoc.getElementsByTagName("exclude")
      for (i in 0 until nodes.length) {
        val el = nodes.item(i) as Element
        assertEquals(".", el.getAttribute("path"))
        add(el.getAttribute("domain"))
      }
    }
    assertEquals(expectedExcludedDomains, backupExcluded)

    // 3. res/xml/data_extraction_rules.xml: excludes all 5 domains in both cloud-backup and device-transfer
    val extractionFile = File(appDir, "src/main/res/xml/data_extraction_rules.xml")
    assertTrue("data_extraction_rules.xml not found", extractionFile.isFile)
    val extractionDoc = parseXml(extractionFile)
    assertEquals(0, extractionDoc.getElementsByTagName("include").length)

    val cloudBackup = extractionDoc.getElementsByTagName("cloud-backup").item(0) as? Element
    assertNotNull("Expected <cloud-backup> block", cloudBackup)
    assertEquals("true", cloudBackup!!.getAttribute("disableIfNoEncryptionCapabilities"))
    val cloudExcluded = buildSet {
      val nodes = cloudBackup.getElementsByTagName("exclude")
      for (i in 0 until nodes.length) {
        val el = nodes.item(i) as Element
        assertEquals(".", el.getAttribute("path"))
        add(el.getAttribute("domain"))
      }
    }
    assertEquals(expectedExcludedDomains, cloudExcluded)

    val deviceTransfer = extractionDoc.getElementsByTagName("device-transfer").item(0) as? Element
    assertNotNull("Expected <device-transfer> block", deviceTransfer)
    val d2dExcluded = buildSet {
      val nodes = deviceTransfer!!.getElementsByTagName("exclude")
      for (i in 0 until nodes.length) {
        val el = nodes.item(i) as Element
        assertEquals(".", el.getAttribute("path"))
        add(el.getAttribute("domain"))
      }
    }
    assertEquals(expectedExcludedDomains, d2dExcluded)
  }
}
