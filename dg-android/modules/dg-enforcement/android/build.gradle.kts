plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

group = "dg.enforcement"
version = "1.0.0"

android {
    namespace = "dg.enforcement"
    compileSdk = 34

    defaultConfig {
        minSdk = 24
        targetSdk = 34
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
    implementation(project(":expo-modules-core"))
}