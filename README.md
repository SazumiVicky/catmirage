# CatMirage (`com.sazumi.catmirage`)

> [!WARNING]
> **Early Development: Not Ready for Use**
>
> This application is still under active early development and is **not yet ready for general or reliable use**. Many features remain experimental and imperfect, including custom/unique font matching, pixel-exact text and layout reflow, background restoration, and compatibility with Android OS screen-sharing / `FLAG_SECURE` restrictions. Expect visual inaccuracies, bugs, and breaking changes across releases.

Non-root Android **Live Freeze Canvas + Dual Accessibility/OCR Inspector** built on an edge-to-edge obsidian spatial HUD with single-layer liquid-glass sheets, offline Roboto typography, offline Phosphor Icons, and automated GitHub Actions cloud APK builds.

## Architecture

- **Dual Capture Pipeline**
  - **MediaProjection Stream** (`CatMirageProjectionService`): Android 8–15 foreground service (`mediaProjection|specialUse`) capturing exact full-screen physical resolution via `ImageReader` (`RGBA_8888`).
  - **Accessibility Screenshot Fallback** (`CatMirageAccessibilityService`): Zero-dialog `AccessibilityService.takeScreenshot` on Android 11+ (API 30+) paired with live interactive window hierarchy harvesting.
- **Dual Accessibility + ML Kit OCR Fusion (`DualInspectorFusionEngine`)**
  - Fuses live Accessibility view-tree bounds with on-device ML Kit Text Recognition (`DUAL`, `A11Y`, `OCR`, and lasso `MANUAL` nodes).
  - Auto-classifies `CURRENCY`, `NUMBER`, `PERCENT`, `TIME`, and `TEXT` nodes.
  - **Pixel Style Sampler (`PixelStyleSampler`)**: Extracts perimeter background color, vertical gradient endpoints, foreground ink color, estimated font size, weight (`300`/`400`/`500`/`700`), and alignment directly from frozen pixels.
- **Spatial Liquid-Glass UI & Real-Time Inpainting (`assets/sazumi_app/`)**
  - Served offline through `WebViewAssetLoader` (`https://appassets.androidplatform.net/assets/...`) with zero-copy in-memory frozen PNG streaming (`/sazumi_capture/frozen.png`).
  - Directional perimeter-strip seamless inpainting, gradient/solid/feather patch modes, micro-grain matching, 1px nudge precision, live eyedropper, smart currency/percentage steppers (`tabular-nums`), Hold-to-Peek, Pure Mirage Presentation Mode, Fullscreen System Lock Overlay, Lossless PNG Gallery Export, and Android Share Sheet.

## Cloud Build (GitHub Actions)

Push this repository to GitHub and open the **Actions** tab (`CatMirage Cloud Build`):

1. Every push to `main`/`master` or manual trigger via **Run workflow** compiles both `CatMirage-debug.apk` and R8-minified `CatMirage-release.apk` and uploads them as downloadable artifacts.
2. Pushing a version tag (`git tag v1.0.0 && git push --tags`) automatically creates a GitHub Release with both APKs attached.
3. Optional release signing secrets (falls back to debug signing when omitted):
   - `SAZUMI_KEYSTORE_BASE64`
   - `SAZUMI_KEYSTORE_PASSWORD`
   - `SAZUMI_KEY_ALIAS`
   - `SAZUMI_KEY_PASSWORD`

## Desktop Browser Preview

Open `app/src/main/assets/sazumi_app/index.html` through any static local HTTP server to preview both Hub Mode and Freeze Canvas Mode (`?mode=canvas`) with the built-in desktop fallback bridge.
