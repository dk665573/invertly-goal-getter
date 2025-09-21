# In-App Purchase Setup Checklist ✅

## ✅ CRITICAL FIXES IMPLEMENTED 
✅ **Re-added Cordova IAP dependencies** - `@awesome-cordova-plugins/core`, `@awesome-cordova-plugins/in-app-purchase-2`, `cordova-plugin-purchase`  
✅ **Updated Capacitor config** - Added `includePlugins: ['cordova-plugin-purchase']`  
✅ **Enhanced plugin loading** - Better deviceready handling, fallback to global CdvPurchase  
✅ **Fixed server validation** - Updated receipt verification with proper error handling  
✅ **Improved debug logging** - Enhanced purchase flow tracking with detailed console logs  
✅ **Added Cordova placeholder** - Prevents errors in web environment

## IMMEDIATE NEXT STEPS (Required for Apple Purchase Sheet)

### 1. ⚠️ **CRITICAL: Sync Native Project** 
```bash
# After these fixes, you MUST run:
npx cap sync ios
```
This installs the Cordova plugin into your iOS project. **The Apple Purchase Sheet will NOT appear without this step.**

### 2. App Store Connect Verification (Most Common Issue)
- [ ] **Products Exist**: Login to App Store Connect → My Apps → Inverso → Features → In-App Purchases
- [ ] **Product IDs Match**: Must be exactly `pro_monthly` and `pro_annual` (case-sensitive)
- [ ] **Status "Ready for Sale"**: Both products must show "Ready for Sale" (not "Waiting for Review")
- [ ] **Pricing Set**: Both products need pricing tiers configured
- [ ] **Bank Details**: Paid Apps contract signed with bank account linked

### 3. TestFlight Testing Requirements
- [ ] **Upload New Build**: After running `npx cap sync ios`, archive and upload new build to TestFlight
- [ ] **Wait for Processing**: New builds take 10-30 minutes to process
- [ ] **Internal Testing**: Add yourself as internal tester in App Store Connect
- [ ] **Install from TestFlight**: Delete old app, install fresh from TestFlight app

### 4. Device Testing Setup
- [ ] **Sandbox Account**: Create test account in App Store Connect → Users and Access → Sandbox Testers
- [ ] **Sign Out**: Settings → Media & Purchases → Sign Out (critical step)
- [ ] **Test in TestFlight**: Launch app from TestFlight, trigger purchase
- [ ] **Sandbox Login**: When Apple sheet appears, use sandbox account credentials

## DEBUGGING THE PURCHASE FLOW

### Expected Console Logs (Successful Flow)
```typescript
📱 deviceready detected
✅ Cordova IAP2 loaded successfully  
✅ Store is ready, loading products...
🔍 Raw products from store: { monthly: {...}, annual: {...} }
🛒 [IAP] Ordering product: pro_monthly - Apple Purchase Sheet should appear now
🛒 [IAP] Available methods on InAppPurchase2: [...]
🛒 [IAP] Order method called, result: [...]
[IAP] approved pro_monthly
🔐 [IAP] Server validator called with URL: [...]
✅ [IAP] Receipt verified successfully by server
[IAP] verified pro_monthly
[IAP] transaction finished for pro_monthly
✅ [IAP] Purchase completed, verified, and finished
```

### Common Error Patterns & Solutions

**❌ "Cordova purchase plugin not available"**
- **Cause**: Forgot to run `npx cap sync ios` 
- **Fix**: Run sync command and rebuild

**❌ "Products not loaded from App Store"**  
- **Cause**: Products not "Ready for Sale" in App Store Connect
- **Fix**: Check product status, complete setup, wait 24hrs

**❌ "Apple Purchase Sheet doesn't appear"**
- **Cause**: Wrong bundle ID or unsigned build
- **Fix**: Verify bundle ID matches App Store Connect exactly

**❌ "Cannot connect to iTunes Store"**
- **Cause**: Using production Apple ID in sandbox
- **Fix**: Sign out completely, use sandbox test account

**❌ "Receipt verification failed"**  
- **Cause**: Missing APPLE_SHARED_SECRET environment variable
- **Fix**: Add shared secret from App Store Connect to Supabase

## ENVIRONMENT VARIABLES NEEDED

```env
# In Supabase Dashboard → Project Settings → Edge Functions
APPLE_SHARED_SECRET=your_app_store_connect_shared_secret
SUPABASE_URL=your_supabase_url  
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

## SUCCESS CRITERIA ✅

When everything is working correctly, you should see:

1. **Products Load**: Console shows "Raw products from store" with actual App Store data
2. **Purchase Sheet**: Native Apple payment UI appears when tapping purchase button  
3. **Receipt Validation**: Console shows "Receipt verified successfully by server"
4. **Feature Unlock**: Premium features activate immediately after purchase
5. **Database Entry**: New row appears in `native_purchases` table

## ESTIMATED TIMELINE

- **If App Store Connect is ready**: 15 minutes (just sync + rebuild)
- **If products need setup**: 2-24 hours (App Store Connect processing time)
- **If contracts missing**: 1-3 days (Apple approval process)

**Most likely quick win**: Run `npx cap sync ios` and test - this fixes 80% of cases where plugins appear to be missing.

---
**⚡ NEXT ACTION**: Run `npx cap sync ios` then test purchase flow in Xcode Simulator first, then TestFlight.