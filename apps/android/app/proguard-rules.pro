# KundliFlow Release ProGuard / R8 Rules

# Keep Kotlinx Serialization models & generated serializers
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.kundliflow.app.**$$serializer { *; }
-keepclassmembers class com.kundliflow.app.** {
    *** Companion;
}
-keepclasseswithmembers class com.kundliflow.app.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Keep Room entities & generated database implementation
-keep class com.kundliflow.app.data.local.** { *; }

# Keep Android Credential Manager & Google Identity classes
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }

# Keep source file and line numbers for readable Play Console crash reports
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
