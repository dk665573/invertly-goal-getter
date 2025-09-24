# 🚨 CRITICAL MISSING STEP FOR TESTFLIGHT IAP

## The Problem
iPhone TestFlight logs show:
- ✅ 9 initialization logs from iPhone
- ❌ `cordovaExists: false`, `storeExists: false` 
- ❌ Zero purchase attempt logs
- ❌ Plugin not actually available on device

## Root Cause
**The cordova-plugin-purchase is NOT installed in the iOS project** despite being declared in `capacitor.config.ts`.

## Required Fix (MUST DO BEFORE TESTFLIGHT WORKS)

### 1. Sync Native Project 
```bash
npx cap sync ios
```
This installs the cordova-plugin-purchase into the iOS project.

### 2. Verify Plugin Installation
After sync, check `ios/App/App/cordova_plugins.js` should contain:
```javascript
cordova.define('cordova/plugin_list', function(require, exports, module) {
  module.exports = [
    {
      "id": "cordova-plugin-purchase",
      // ... plugin definition
    }
  ];
});
```

### 3. Clean Build Required
In Xcode:
- Product → Clean Build Folder
- Rebuild project

### 4. Upload New Build to TestFlight
The current TestFlight build does **NOT** contain the plugin.

## Why Logging Appeared to Work
- Basic initialization logging works (web/JS level)
- But native plugin detection fails silently
- Database logging can't capture errors that happen before plugin loads

## Verification After Fix
Once properly synced and built:
- iPhone logs should show `storeExists: true`
- Should see `native_not_available` OR successful store initialization
- Purchase attempts should reach database

## Current Status: INCOMPLETE ❌
**No TestFlight testing can succeed until iOS sync is completed.**