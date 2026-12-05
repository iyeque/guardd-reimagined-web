plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

group = "dg.enforcement"
version = "1.0.0"

android {
    namespace = "dg.enforcement"
    compileSdk = 34
    targetSdk = 34

    defaultConfig {
        minSdk = 24
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

dependencies {
    implementation(project(":expo-modules-core"))
}