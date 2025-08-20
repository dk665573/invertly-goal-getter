# Mobile App Icon Setup Guide

## Overview
This mobile app requires icons to be added to the native iOS and Android projects after running `npx cap sync`.

## Icon Requirements

### iOS Icons
After running `npx cap sync`, add icons to:
```
ios/App/App/Assets.xcassets/AppIcon.appiconset/
```

Required iOS icon sizes:
- 20x20 (iPhone notification)
- 29x29 (iPhone settings)
- 40x40 (iPhone spotlight)
- 58x58 (iPhone settings @2x)
- 60x60 (iPhone app)
- 80x80 (iPhone spotlight @2x)
- 87x87 (iPhone settings @3x)
- 120x120 (iPhone app @2x)
- 180x180 (iPhone app @3x)
- 1024x1024 (App Store)

### Android Icons
After running `npx cap sync`, add icons to:
```
android/app/src/main/res/
```

Required Android icon directories:
- `mipmap-mdpi/` (48x48)
- `mipmap-hdpi/` (72x72)
- `mipmap-xhdpi/` (96x96)
- `mipmap-xxhdpi/` (144x144)
- `mipmap-xxxhdpi/` (192x192)

Each directory should contain:
- `ic_launcher.png` (regular icon)
- `ic_launcher_foreground.png` (adaptive icon foreground)
- `ic_launcher_background.png` (adaptive icon background)

## Setup Process

1. **Generate Icons**: Use an icon generator tool to create all required sizes from your master icon (1024x1024 recommended)

2. **Sync Project**: Run `npx cap sync` to ensure native projects are up to date

3. **Add iOS Icons**: 
   - Open `ios/App/App/Assets.xcassets/AppIcon.appiconset/` in Xcode
   - Drag and drop the appropriate icon sizes

4. **Add Android Icons**:
   - Copy icon files to the appropriate `android/app/src/main/res/mipmap-*/` directories
   - Ensure files are named correctly (`ic_launcher.png`, etc.)

5. **Build and Test**: Build the app from the native IDE to verify icons appear correctly

## Current App Configuration
- App ID: `com.invertly.goaltracker`
- App Name: `Inverso`
- Primary Color: `#3B82F6`

## Notes
- Icons are handled entirely by the native projects, not the web bundle
- The web manifest.json has been cleaned up since this is mobile-only
- Make sure icons follow platform-specific design guidelines (iOS Human Interface Guidelines, Android Material Design)