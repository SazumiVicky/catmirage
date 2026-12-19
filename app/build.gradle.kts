import java.io.File

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.sazumi.catmirage"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sazumi.catmirage"
        minSdk = 26
        targetSdk = 35
        versionCode = 10
        versionName = "1.9.0"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    val sazumiKeystorePath = System.getenv("SAZUMI_KEYSTORE_PATH")
    val sazumiHasReleaseKey = !sazumiKeystorePath.isNullOrBlank() && File(sazumiKeystorePath).exists()

    signingConfigs {
        if (sazumiHasReleaseKey) {
            create("release") {
                storeFile = File(sazumiKeystorePath!!)
                storePassword = System.getenv("SAZUMI_KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("SAZUMI_KEY_ALIAS") ?: ""
                keyPassword = System.getenv("SAZUMI_KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = if (sazumiHasReleaseKey) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
