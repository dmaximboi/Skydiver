plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.launcher.mono"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.launcher.mono"
        minSdk = 26
        targetSdk = 36
        versionCode = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionName = "1.0.0"
    }

    val keystorePath = System.getenv("SKYDIVE_KEYSTORE_PATH")
    val keystorePassword = System.getenv("SKYDIVE_KEYSTORE_PASSWORD")
    val keyAliasName = System.getenv("SKYDIVE_KEY_ALIAS")
    val keyPasswordValue = System.getenv("SKYDIVE_KEY_PASSWORD")
    val hasReleaseSigning = !keystorePath.isNullOrBlank() &&
        !keystorePassword.isNullOrBlank() &&
        !keyAliasName.isNullOrBlank() &&
        !keyPasswordValue.isNullOrBlank()

    buildFeatures {
        buildConfig = true
    }

    flavorDimensions += "access"
    productFlavors {
        create("safe") {
            dimension = "access"
            buildConfigField("boolean", "FULL_ACCESS", "false")
            buildConfigField("boolean", "PLAY", "false")
        }
        create("full") {
            dimension = "access"
            buildConfigField("boolean", "FULL_ACCESS", "true")
            buildConfigField("boolean", "PLAY", "false")
        }
        // The Google Play bundle.
        create("play") {
            dimension = "access"
            buildConfigField("boolean", "FULL_ACCESS", "false")
            buildConfigField("boolean", "PLAY", "true")
        }
    }

    sourceSets {
        getByName("safe") { java.srcDir("src/apk/java") }
        getByName("full") { java.srcDir("src/apk/java") }
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = file(keystorePath!!)
                storePassword = keystorePassword
                keyAlias = keyAliasName
                keyPassword = keyPasswordValue
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
