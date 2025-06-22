
# iOS App Store Deployment Guide for Invertly

## Prerequisites
- Mac computer (physical or cloud-based like MacinCloud)
- Apple Developer Account ($99/year)
- Xcode installed (latest version recommended)

## Step 1: Export to GitHub
1. Click "Export to GitHub" button in Lovable
2. Clone the repository to your Mac:
```bash
git clone [your-github-repo-url]
cd invertly-goal-getter
```

## Step 2: Setup on Mac
```bash
# Install dependencies
npm install

# Build the web assets
npm run build

# Add iOS platform
npx cap add ios

# Sync with native iOS project
npx cap sync ios

# Open in Xcode
npx cap open ios
```

## Step 3: Configure in Xcode
1. **Bundle Identifier**: Change to something like `com.yourname.invertly` (must be unique)
2. **Signing & Capabilities**: 
   - Select your Apple Developer Team
   - Enable automatic signing
3. **Deployment Info**: Set minimum iOS version to 13.0
4. **App Icons**: Add your app icons in the Assets catalog
5. **Display Name**: Set to "Invertly"

## Step 4: Test on Device
1. Connect your iPhone via USB
2. Select your device in Xcode
3. Click the Play button to build and run
4. Trust the developer certificate on your phone (Settings > General > VPN & Device Management)

## Step 5: App Store Connect (for official release)
1. Create new app in App Store Connect
2. Fill in app metadata:
   - **Name**: Invertly
   - **Category**: Productivity
   - **Description**: Transform ways to fail into habits using Charlie Munger's inversion method. Build personalized daily habits for success.
   - **Keywords**: habits, productivity, goals, success, inversion, charlie munger
   - **Privacy Policy URL**: [Your URL]
   - **Support URL**: [Your URL]

## Step 6: Build and Submit (for App Store)
1. In Xcode, select "Any iOS Device"
2. Product → Archive
3. Distribute App → App Store Connect
4. Upload to App Store Connect
5. Submit for Review

## App Marketing Info
- **Tagline**: "Invert to Win - Build Success Through Anti-Failure Habits"
- **Target Audience**: Productivity enthusiasts, goal setters, self-improvement community
- **Key Features**: 
  - Charlie Munger's inversion method
  - Personalized habit generation
  - Daily habit tracking
  - Progress analytics
  - Smart notifications

## Monetization Ideas
- **Freemium**: Free basic habits, premium for unlimited + analytics
- **Subscription Tiers**:
  - Basic: $2.99/month - Unlimited habits + notifications
  - Pro: $4.99/month - Analytics + themes + export
  - Premium: $9.99/month - AI coaching + advanced features

## Development Testing
For development/testing on your phone without App Store:
1. Follow steps 1-3 above
2. Connect iPhone to Mac
3. Select your device in Xcode
4. Click Run (▶️) button
5. App installs directly on your phone for testing

## Troubleshooting
- **Code Signing Issues**: Ensure you're logged into Xcode with your Apple ID
- **Device Not Recognized**: Check USB connection and trust computer on iPhone
- **Build Failures**: Try cleaning build folder (Product → Clean Build Folder)
- **Provisioning Profile**: Let Xcode manage automatically for development

## Next Steps After Setup
1. Test all app features on your device
2. Gather feedback from beta testers
3. Optimize performance and fix bugs
4. Prepare App Store screenshots and metadata
5. Submit for App Store review
