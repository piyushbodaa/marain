import org.gradle.api.GradleException
import java.io.FileInputStream
import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.compose.compiler)
  alias(libs.plugins.kotlin.serialization)
}

val keystorePropertiesFile = rootProject.file("keystore.properties")
val keystoreProperties = Properties().apply {
  if (keystorePropertiesFile.exists()) {
    FileInputStream(keystorePropertiesFile).use { load(it) }
  }
}
val releaseStoreFilePath = keystoreProperties.getProperty("storeFile")?.trim().orEmpty()
val releaseStorePassword = keystoreProperties.getProperty("storePassword")?.trim().orEmpty()
val releaseKeyAlias = keystoreProperties.getProperty("keyAlias")?.trim().orEmpty()
val releaseKeyPassword = keystoreProperties.getProperty("keyPassword")?.trim().orEmpty()
val releaseStoreFile = if (releaseStoreFilePath.isNotEmpty()) rootProject.file(releaseStoreFilePath) else null
val hasCompleteReleaseSigning =
  keystorePropertiesFile.exists() &&
    releaseStoreFile != null &&
    releaseStoreFile.isFile &&
    releaseStorePassword.isNotEmpty() &&
    releaseKeyAlias.isNotEmpty() &&
    releaseKeyPassword.isNotEmpty()
val allowUnsignedRelease = (findProperty("allowUnsignedRelease") as? String)?.toBoolean() == true

gradle.taskGraph.whenReady {
  val releasePackagingTasks = setOf("bundleRelease", "assembleRelease", "packageRelease", "signReleaseBundle")
  val isReleasePackagingRequested = allTasks.any { task ->
    task.project == project && task.name in releasePackagingTasks
  }
  if (isReleasePackagingRequested && !hasCompleteReleaseSigning && !allowUnsignedRelease) {
    val reasons = buildList {
      if (!keystorePropertiesFile.exists()) add("keystore.properties not found at ${keystorePropertiesFile.path}")
      if (releaseStoreFilePath.isEmpty()) add("missing storeFile")
      else if (releaseStoreFile == null || !releaseStoreFile.isFile) add("keystore file not found at ${releaseStoreFile?.path}")
      if (releaseStorePassword.isEmpty()) add("missing storePassword")
      if (releaseKeyAlias.isEmpty()) add("missing keyAlias")
      if (releaseKeyPassword.isEmpty()) add("missing keyPassword")
    }
    throw GradleException(
      "Release signing configuration is incomplete (${reasons.joinToString("; ")}). " +
        "Configure apps/android/keystore.properties or pass -PallowUnsignedRelease=true for unsigned local builds.",
    )
  }
}

android {
  namespace = "app.marain.learn"
  compileSdk = 36

  defaultConfig {
    applicationId = "app.marain.learn"
    minSdk = 26
    targetSdk = 36
    versionCode = 6
    versionName = "1.2.2"
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
  }

  signingConfigs {
    create("release") {
      if (hasCompleteReleaseSigning) {
        storeFile = releaseStoreFile
        storePassword = releaseStorePassword
        keyAlias = releaseKeyAlias
        keyPassword = releaseKeyPassword
        enableV1Signing = false
        enableV2Signing = true
      }
    }
  }

  buildTypes {
    release {
      isMinifyEnabled = true
      isShrinkResources = true
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
      if (hasCompleteReleaseSigning) {
        signingConfig = signingConfigs.getByName("release")
      }
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  buildFeatures {
    compose = true
    aidl = false
    buildConfig = false
    shaders = false
  }

  sourceSets {
    getByName("main") {
      assets.directories.add("../../../packages/curriculum/public")
    }
    getByName("test") {
      resources.directories.add("src/main/assets")
    }
  }

  testOptions {
    unitTests {
      isReturnDefaultValues = false
    }
  }

  packaging {
    resources {
      excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
  }
}

kotlin {
  compilerOptions {
    jvmTarget.set(JvmTarget.JVM_17)
  }
}

dependencies {
  val composeBom = platform(libs.androidx.compose.bom)
  implementation(composeBom)
  androidTestImplementation(composeBom)

  // Core Android dependencies
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.lifecycle.runtime.ktx)
  implementation(libs.androidx.activity.compose)

  // Arch Components
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.androidx.lifecycle.viewmodel.compose)

  // Compose & Material 3
  implementation(libs.androidx.compose.ui)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.compose.material3)
  implementation(libs.androidx.compose.material.icons.extended)

  // JSON Serialization
  implementation(libs.kotlinx.serialization.json)

  // Tooling
  debugImplementation(libs.androidx.compose.ui.tooling)

  // Local JVM unit tests
  testImplementation(libs.junit)

  // Instrumented tests
  androidTestImplementation(libs.androidx.compose.ui.test.junit4)
  debugImplementation(libs.androidx.compose.ui.test.manifest)
  androidTestImplementation(libs.androidx.test.core)
  androidTestImplementation(libs.androidx.test.ext.junit)
  androidTestImplementation(libs.androidx.test.runner)
  androidTestImplementation(libs.androidx.test.espresso.core)
}
