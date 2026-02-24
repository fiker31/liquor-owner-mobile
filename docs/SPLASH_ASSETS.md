# Splash And Brand Asset Locations

Use this map when you are ready to replace temporary branding with final assets.

## Splash Screen
- Config file: `mobile/app.json`
- Plugin key: `expo.plugins -> ["expo-splash-screen", {...}]`
- Current image path: `mobile/assets/images/splash-icon.png`
- Current light background: `#F5F7FB`
- Current dark background: `#0F172A`

## App Icon
- Config file: `mobile/app.json`
- Key: `expo.icon`
- Current path: `mobile/assets/images/icon.png`

## Android Adaptive Icons
- Config file: `mobile/app.json`
- Keys under `expo.android.adaptiveIcon`:
  - `foregroundImage`: `mobile/assets/images/android-icon-foreground.png`
  - `backgroundImage`: `mobile/assets/images/android-icon-background.png`
  - `monochromeImage`: `mobile/assets/images/android-icon-monochrome.png`

## In-App Startup Loader
- Component: `mobile/src/components/AppStartupLoadingScreen.tsx`
- Current icon source: centralized icon system (`src/ui/icons.tsx`, name `dashboard`)
- To use a custom logo later:
  1. Add your logo asset in `mobile/assets/images/`
  2. Import and render it in `AppStartupLoadingScreen.tsx`
