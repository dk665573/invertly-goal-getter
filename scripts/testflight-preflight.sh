#!/bin/bash
# TestFlight Pre-Flight Checklist
# Run this before building and uploading to TestFlight

set -e

echo "🚀 TestFlight Pre-Flight Checklist"
echo "=================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

ERRORS=0

# 1. Verify RevenueCat SDK installed
echo -n "Checking RevenueCat SDK... "
if npm list @revenuecat/purchases-capacitor >/dev/null 2>&1; then
  echo -e "${GREEN}✅${NC} RevenueCat SDK installed"
else
  echo -e "${RED}❌${NC} RevenueCat SDK NOT installed"
  echo "   Run: npm install @revenuecat/purchases-capacitor"
  ERRORS=$((ERRORS + 1))
fi

# 2. Verify Capacitor iOS installed
echo -n "Checking Capacitor iOS... "
if [ -d "ios/App" ]; then
  echo -e "${GREEN}✅${NC} Capacitor iOS project exists"
else
  echo -e "${RED}❌${NC} Capacitor iOS project NOT found"
  echo "   Run: npx cap add ios"
  ERRORS=$((ERRORS + 1))
fi

# 3. Verify RevenueCat pod synced
echo -n "Checking RevenueCat pod sync... "
if [ -d "ios/App/Pods/PurchasesHybridCommon" ] || [ -d "ios/App/Pods/RevenueCat" ]; then
  echo -e "${GREEN}✅${NC} RevenueCat pods synced"
else
  echo -e "${YELLOW}⚠️${NC}  RevenueCat pods NOT synced"
  echo "   Run: npx cap sync ios"
  ERRORS=$((ERRORS + 1))
fi

# 4. Verify API keys configured
echo -n "Checking API keys... "
if grep -q "appl_" src/contexts/SubscriptionContext.tsx 2>/dev/null; then
  echo -e "${GREEN}✅${NC} iOS API key configured"
else
  echo -e "${RED}❌${NC} iOS API key missing or invalid"
  echo "   Update RC_IOS_API_KEY in src/contexts/SubscriptionContext.tsx"
  ERRORS=$((ERRORS + 1))
fi

# 5. Verify no legacy Cordova code
echo -n "Checking for legacy code... "
if grep -r "cordova-plugin-purchase" src/ 2>/dev/null; then
  echo -e "${RED}❌${NC} Legacy cordova-plugin-purchase references found"
  echo "   Remove all cordova-plugin-purchase references"
  ERRORS=$((ERRORS + 1))
elif grep -r "CdvPurchase" src/ 2>/dev/null; then
  echo -e "${RED}❌${NC} Legacy CdvPurchase references found"
  echo "   Remove all CdvPurchase references"
  ERRORS=$((ERRORS + 1))
else
  echo -e "${GREEN}✅${NC} No legacy Cordova code"
fi

# 6. Verify build info updated
echo -n "Checking build info timestamp... "
if grep -q "2025-10-26" src/config/buildInfo.ts 2>/dev/null; then
  BUILD_DATE=$(grep "BUILD_TIMESTAMP" src/config/buildInfo.ts | cut -d'"' -f2)
  echo -e "${GREEN}✅${NC} Build timestamp: $BUILD_DATE"
else
  echo -e "${YELLOW}⚠️${NC}  Build timestamp may be outdated"
  echo "   Consider updating BUILD_TIMESTAMP in src/config/buildInfo.ts"
fi

# 7. Verify no Cordova native bridges
echo -n "Checking iOS Podfile... "
if grep -q "CapacitorCordova" ios/App/Podfile 2>/dev/null; then
  echo -e "${RED}❌${NC} CapacitorCordova still in Podfile"
  echo "   Remove CapacitorCordova from ios/App/Podfile"
  ERRORS=$((ERRORS + 1))
else
  echo -e "${GREEN}✅${NC} No Cordova bridge in Podfile"
fi

echo -n "Checking Android build.gradle... "
if grep -q "capacitor-cordova-android-plugins" android/app/build.gradle 2>/dev/null; then
  echo -e "${RED}❌${NC} cordova-android-plugins still in build.gradle"
  echo "   Remove capacitor-cordova-android-plugins from android/app/build.gradle"
  ERRORS=$((ERRORS + 1))
else
  echo -e "${GREEN}✅${NC} No Cordova bridge in build.gradle"
fi

# 8. Verify bundle ID
echo -n "Checking bundle ID... "
if grep -q "com.invertly.goaltracker" capacitor.config.ts 2>/dev/null; then
  echo -e "${GREEN}✅${NC} Bundle ID: com.invertly.goaltracker"
else
  echo -e "${YELLOW}⚠️${NC}  Bundle ID may be incorrect"
fi

echo ""
echo "=================================="
if [ $ERRORS -eq 0 ]; then
  echo -e "${GREEN}✅ All pre-flight checks passed!${NC}"
  echo ""
  echo "Next steps:"
  echo "1. npm run build"
  echo "2. npx cap sync ios"
  echo "3. npx cap open ios"
  echo "4. In Xcode: Product → Clean Build Folder"
  echo "5. In Xcode: Product → Archive"
  echo "6. Distribute to TestFlight"
  exit 0
else
  echo -e "${RED}❌ $ERRORS check(s) failed${NC}"
  echo ""
  echo "Please fix the issues above before uploading to TestFlight"
  exit 1
fi
