
# Mobile App Deployment Guide for Invertly

## Prerequisites
- **For iOS**: Mac computer with Xcode installed (latest version)
- **For Android**: Android Studio installed
- **Both**: Apple Developer Account ($99/year) and/or Google Play Console Account ($25 one-time)

## Step 1: Export and Setup
1. Click "Export to GitHub" in Lovable
2. Clone your repository:
```bash
git clone [your-github-repo-url]
cd invertly-goal-getter
npm install
```

## Step 2: Build and Add Platforms
```bash
# Build the web assets
npm run build

# Add platforms (run individually based on your target)
npx cap add ios     # For iOS
npx cap add android # For Android

# Sync with native projects
npx cap sync
```

## Step 3: iOS Deployment

### Development Testing
```bash
npx cap open ios
```

In Xcode:
1. **Bundle Identifier**: Change to `com.yourname.invertly` (must be unique)
2. **Signing & Capabilities**: Select your Apple Developer Team
3. **Deployment Info**: Minimum iOS 13.0
4. **App Icons**: Add icons in Assets.xcassets
5. Connect iPhone → Select device → Click Run ▶️

### App Store Release
1. **Create App in App Store Connect**:
   - Name: Invertly
   - Bundle ID: com.yourname.invertly
   - Category: Productivity
   - Description: "Transform ways to fail into habits using Charlie Munger's inversion method. Build personalized daily habits for success."

2. **Build for Release**:
   - In Xcode: Product → Archive
   - Distribute App → App Store Connect
   - Upload and submit for review

## Step 4: Android Deployment

### Development Testing
```bash
npx cap open android
```

In Android Studio:
1. **Build → Generate Signed Bundle/APK** for release
2. **Connect Android device** with USB debugging enabled
3. **Click Run** to test on device

### Google Play Store Release
1. **Create App in Google Play Console**:
   - App name: Invertly
   - Package name: com.invertly.goaltracker
   - Category: Productivity

2. **Upload AAB**:
   - Build → Generate Signed Bundle/APK → Android App Bundle
   - Upload to Play Console
   - Complete store listing and submit

## Step 5: App Store Optimization

### App Store Listing
- **Title**: Invertly - Goal Achievement
- **Subtitle**: Transform Failure into Success
- **Keywords**: habits, productivity, goals, success, inversion, charlie munger
- **Description**: 
  "Discover the power of inversion thinking with Invertly. Based on Charlie Munger's mental model, our app helps you identify what could go wrong with your goals, then transforms those potential failures into positive daily habits.

  Features:
  • Inversion-based goal setting
  • Personalized habit generation
  • Daily habit tracking with notifications
  • Progress analytics and insights
  • Beautiful, intuitive interface

  Turn your biggest risks into your greatest strengths with Invertly."

### Screenshots Needed
- Goal input screen
- Failure identification screen
- Habit generation screen
- Habit tracking dashboard
- Progress analytics

## Step 6: Monetization Setup (Optional)

### Freemium Model
- Free: 3 habits max
- Premium: Unlimited habits + analytics ($4.99/month)

### Implementation
- Already configured with Stripe integration
- Subscription management via Supabase

## Troubleshooting

### Common iOS Issues
- **Code Signing**: Ensure Apple Developer Account is active
- **Device Not Found**: Check USB connection and trust computer
- **Build Errors**: Clean build folder (Product → Clean Build Folder)

### Common Android Issues
- **Gradle Sync**: File → Sync Project with Gradle Files
- **USB Debugging**: Enable Developer Options on Android device
- **Build Tools**: Ensure latest Android SDK is installed

## Testing Checklist
- [ ] App launches without crashes
- [ ] All navigation works correctly
- [ ] Notifications are delivered
- [ ] Data persists between sessions
- [ ] Authentication flow works
- [ ] Subscription features work (if applicable)
- [ ] App works offline where expected

## Post-Launch
1. Monitor crash reports (Xcode/Play Console)
2. Respond to user reviews
3. Regular updates for bug fixes
4. Feature updates based on user feedback
5. ASO (App Store Optimization) improvements

## Support Resources
- Apple Developer Documentation
- Android Developer Documentation
- Capacitor Documentation
- Your app's support email/website

## Version Management
- Update version in `package.json`
- Run `npx cap sync` after version updates
- Update version codes in native projects before release builds
