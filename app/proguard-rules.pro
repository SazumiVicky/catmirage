-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepclassmembers class com.sazumi.catmirage.bridge.** {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.sazumi.catmirage.model.** { *; }
-dontwarn com.google.mlkit.**
