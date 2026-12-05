# Marain R8 / ProGuard keep rules
# kotlinx-serialization-core ships its own consumer ProGuard rules; keep only Marain's
# @Serializable data models, their Companion serializer factories, generated $$serializer
# classes, and reflective ViewModel constructors.

# Preserve annotations, generics, and Kotlin metadata required by serialization & Compose
-keepattributes *Annotation*, InnerClasses, Signature, EnclosingMethod
-keep class kotlin.Metadata { *; }

# Keep @Serializable curriculum models, Companion objects, and generated $$serializer classes
-keep,includedescriptorclasses @kotlinx.serialization.Serializable class app.marain.learn.data.model.** {
    *;
}
-keep,includedescriptorclasses class app.marain.learn.data.model.**$Companion {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class app.marain.learn.data.model.**$$serializer {
    *;
}

# Keep @Serializable persisted UserProgress model & preference enums
-keep,includedescriptorclasses @kotlinx.serialization.Serializable class app.marain.learn.data.UserProgress {
    *;
}
-keep,includedescriptorclasses class app.marain.learn.data.UserProgress$Companion {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class app.marain.learn.data.UserProgress$$serializer {
    *;
}
-keep,includedescriptorclasses @kotlinx.serialization.Serializable enum app.marain.learn.data.ReadingTheme {
    public static **[] values();
    public static ** valueOf(java.lang.String);
    *;
}
-keep,includedescriptorclasses class app.marain.learn.data.ReadingTheme$Companion {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses @kotlinx.serialization.Serializable enum app.marain.learn.data.FontScaleOption {
    public static **[] values();
    public static ** valueOf(java.lang.String);
    *;
}
-keep,includedescriptorclasses class app.marain.learn.data.FontScaleOption$Companion {
    kotlinx.serialization.KSerializer serializer(...);
}

# Keep AndroidX ViewModel constructors instantiated reflectively by viewModels()
-keepclassmembers class * extends androidx.lifecycle.AndroidViewModel {
    public <init>(android.app.Application);
}
-keepclassmembers class * extends androidx.lifecycle.ViewModel {
    public <init>(...);
}
