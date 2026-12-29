# FocusMate

Smart Digital Wellbeing, App Control & Battery Guard application for Android — built with **React Native**, **Expo SDK 58**, **TypeScript**, and a local **Kotlin native Android module** (`modules/focus-mate-native`).

FocusMate operates **100% locally** with zero ads, zero tracking SDKs, zero cloud servers, and zero paid subscriptions.

## Documentation

- [Deployment & APK Build Guide](./docs/DEPLOYMENT.md)
- [Android Permissions & Setup Guide](./docs/PERMISSIONS.md)
- [Privacy Policy](./docs/PRIVACY.md)

## Quick Start

```powershell
npm install
npm run typecheck
npm run export:android
```

Build an installable Android APK (free, no Android Studio required):

```powershell
npm run build:apk
```

## Project Structure

```text
FocusMate/
├── app.json                        # Expo config, permissions, plugins
├── eas.json                        # EAS Build profiles (dev / preview / prod APK & AAB)
├── package.json                    # Dependencies & build/check scripts
├── tsconfig.json                   # Strict TypeScript config with @/* alias
├── .easignore                      # Excludes dev/doc artifacts from cloud builds
├── .gitignore                      # Ignores generated native folders, keys, APKs
├── assets/
│   ├── expo.icon/                  # iOS layered app icon config
│   └── images/                     # App icons, adaptive icons, splash & favicon
├── docs/
│   ├── DEPLOYMENT.md               # EAS cloud build & sideload release guide
│   ├── PERMISSIONS.md              # Usage Access, Accessibility & OEM tips
│   └── PRIVACY.md                  # Local-only privacy policy
├── modules/
│   └── focus-mate-native/          # Local Expo Kotlin native Android module
│       ├── package.json
│       ├── expo-module.config.json
│       ├── src/index.ts            # Optional native module TS definitions
│       └── android/
│           ├── build.gradle
│           └── src/main/
│               ├── AndroidManifest.xml
│               ├── res/
│               │   ├── values/strings.xml
│               │   └── xml/focusmate_accessibility_config.xml
│               └── java/com/focusmate/android/
│                   ├── BatteryAlertHelper.kt
│                   ├── BatteryMonitorService.kt
│                   ├── BlockingActivity.kt
│                   ├── BootCompletedReceiver.kt
│                   ├── FocusMateAccessibilityService.kt
│                   ├── FocusMateModule.kt
│                   ├── FocusMatePrefs.kt
│                   └── UsageStatsHelper.kt
└── src/
    ├── app/                        # Expo Router routes only
    │   ├── _layout.tsx
    │   ├── permissions.tsx         # Guided Android permissions modal
    │   └── (tabs)/
    │       ├── _layout.tsx         # 5-tab bottom navigation bar
    │       ├── index.tsx           # Home Dashboard
    │       ├── limits.tsx          # Individual App Limits
    │       ├── battery.tsx         # Smart Battery Alerts
    │       ├── reports.tsx         # Usage Reports & History
    │       └── settings.tsx        # Settings & Privacy
    ├── components/
    │   ├── index.ts
    │   ├── charts/                 # ProgressRing, BatteryGauge, WeeklyBarChart
    │   ├── common/                 # Card, AppIcon, SectionHeader, StatusPill, PermissionBanner
    │   └── modals/                 # LimitEditorModal, ThresholdModal, ConfirmModal
    ├── constants/                  # Dark & Light theme palettes
    ├── context/                    # AppContext global state & native sync
    ├── hooks/                      # useApp hook
    ├── native/                     # Safe Kotlin bridge + expo-battery fallback
    ├── services/                   # database.ts (SQLite), storage.ts, notifications.ts
    ├── types/                      # Shared TypeScript interfaces
    └── utils/                      # Duration, date & avatar formatters
```
