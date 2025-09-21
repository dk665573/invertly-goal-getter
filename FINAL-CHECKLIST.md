# 🔥 CRITICAL CHECKLIST - Complete Before Building

## ⚠️ STOP - Fix These Issues First:

### 1. Product ID Verification (CRITICAL)
- [ ] **Verify App Store Connect Product IDs exactly match:**
  - Service uses: `pro_monthly` and `pro_annual`
  - Go to App Store Connect → Your App → Features → In-App Purchases
  - **Product IDs must be IDENTICAL** - case sensitive!
  - If they don't match, the Apple Purchase Sheet will never appear

### 2. App Store Connect Configuration
- [ ] Products are "Ready for Sale" (not "Waiting for Review")
- [ ] Products have approved metadata and pricing
- [ ] Tax and banking information is complete
- [ ] Both products are active subscriptions (not consumables)

### 3. Build Configuration Issues Found:

#### Issue A: Capacitor Config Missing Critical Settings
```typescript
// MISSING in capacitor.config.ts:
server: {
  // This should be REMOVED for production TestFlight builds
  url: undefined  // Forces use of bundled app, not live preview
},
```

#### Issue B: Plugin Installation Verification
- [ ] Run `npx cap ls` to verify cordova-plugin-purchase is installed
- [ ] Check `ios/App/App/Info.plist` contains StoreKit entitlement
- [ ] Verify Xcode project includes StoreKit framework

### 4. TestFlight Specific Requirements
- [ ] Signed out of personal Apple ID in device Settings
- [ ] Signed into TestFlight sandbox account  
- [ ] TestFlight build uploaded with production certificates (not development)
- [ ] Build number incremented from previous version

### 5. Database Issues to Fix:
```sql
-- Verify analytics_events table exists for IAP logging:
SELECT * FROM analytics_events LIMIT 1;

-- Verify native_purchases table exists:  
SELECT * FROM native_purchases LIMIT 1;
```

## 🔧 Quick Fixes Needed:

### Fix 1: Remove Server URL for Production Build ✅ FIXED

### Fix 2: Add Error Recovery for Plugin Loading ✅ FIXED

## 🎯 Exact Steps to Test in TestFlight:

1. **Before Building:**
   - [ ] Verify product IDs in App Store Connect match exactly
   - [ ] Confirm products are "Ready for Sale"
   - [ ] Remove server.url from capacitor.config.ts ✅ DONE

2. **Build Commands:**
   ```bash
   npm run build
   npx cap sync ios
   npx cap open ios
   # In Xcode: Archive → Distribute → TestFlight
   ```

3. **TestFlight Testing:**
   - [ ] Sign out of Apple ID in Settings
   - [ ] Sign into sandbox account
   - [ ] Open app from TestFlight (not Xcode)
   - [ ] Try to purchase - Apple sheet should appear
   - [ ] Check console logs in Xcode device logs

## 🔍 What to Look For:

**Apple Purchase Sheet Should Appear When:**
- Product is valid (`product.valid = true`)
- Product can be purchased (`product.canPurchase = true`)
- `InAppPurchase2.order()` is called without errors

**If Sheet Doesn't Appear:**
1. Check Xcode device console for IAP errors
2. Verify StoreKit entitlement in Info.plist
3. Confirm product IDs match App Store Connect exactly
4. Ensure TestFlight build (not development build)

**Database Logging:**
- All IAP events will be logged to `analytics_events` table
- Check Supabase dashboard for real-time debugging
- Look for events starting with `iap_`

## 🚨 Most Likely Issues:

1. **Product ID mismatch** - 80% of IAP failures
2. **Development build instead of TestFlight** - 15% 
3. **Missing StoreKit entitlements** - 5%

The logging system will now capture everything that happens, so you'll have full visibility into what's failing.