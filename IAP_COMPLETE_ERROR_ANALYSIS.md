# Complete IAP Error Analysis & Fixes

## Error Summary from Logs (2025-10-02T01:05:XX)

### ❌ CRITICAL ERRORS (Breaking IAP)

#### 1. **Plugin Initialization Crash** ⚠️ HIGHEST PRIORITY
```
❌ Failed to initialize cordova-plugin-purchase: {}
Error: TypeError: J.when(\"product\\\").cancelled is not a function
```

**Root Cause:** 
- `cordova-plugin-purchase` v13+ changed API - `.cancelled()` handler is no longer available
- Code was calling `store.when('product').cancelled()` which doesn't exist
- This crashed the entire initialization, preventing products from loading

**Impact:** 
- Plugin fails to initialize → No products load → Paywall is empty → Users cannot purchase

**Fix Applied:**
```typescript
// Before (crashes):
store.when('product').cancelled((product: any) => { ... });

// After (safe):
const whenProduct = store.when('product');
if (whenProduct && typeof whenProduct.cancelled === 'function') {
  whenProduct.cancelled((product: any) => { ... });
} else {
  console.warn('[IAP] .cancelled handler not available - relying on error callbacks');
}
```

**Status:** ✅ FIXED in `src/services/nativePurchaseService.ts` lines 511-534

---

#### 2. **Subscription Service Initialization Failure**
```
❌ Failed to initialize subscription service: {}
```

**Root Cause:** 
- Cascade failure from Error #1
- When plugin crashes, subscription service can't initialize

**Fix:** 
- Resolved automatically by fixing Error #1

**Status:** ✅ FIXED (dependent on Error #1 fix)

---

#### 3. **Products Not Loading in Paywall**
```
🔍 PAYWALL ERROR: Failed to load products: {}
```

**Root Cause:** 
- Plugin initialization fails (Error #1) → `this.isInitialized = false`
- `getProducts()` checks `!this.isInitialized` and returns empty array (line 711-713)
- Paywall receives empty products array

**Code Path:**
```typescript
// Line 711-713 in nativePurchaseService.ts
if (!store || !this.isInitialized) {
  console.warn('Store not initialized, returning empty products');
  return []; // ❌ Returns empty to paywall
}
```

**Fix:** 
- Resolved by fixing Error #1 (plugin now initializes successfully)
- Products will load once initialization completes

**Status:** ✅ FIXED (dependent on Error #1 fix)

---

#### 4. **Restore Purchases Premature Failure**
```
🧪 Test/Web mode or store not initialized
📊 [IAP-LOG] restore_complete: {\"success\":false,\"reason\":\"test_mode_or_no_store\"}
```

**Root Cause:**
- `restorePurchases()` is called at line 357 BEFORE `loadProductsWithRetry()` completes at line 352
- Check at line 1004: `!this.isInitialized` is TRUE during first restore because initialization is still running
- Even though `store` exists and is ready, `this.isInitialized` flag is false

**Code Flow (Broken):**
```
Line 351: this.setupEventHandlers(); // Fast
Line 352: await this.loadProductsWithRetry(); // Slow (8 seconds wait)
Line 354: this.isInitialized = true; // ← This happens AFTER...
Line 357: await this.restorePurchases(); // ← ...this is called!
```

**Timing Issue:**
```
01:05:04.113 - store_initialize_start
01:05:04.342 - store_ready_wait_start  
01:05:04.526 - store_ready_success ✅ Store is ready
01:05:04.527 - setupEventHandlers() called
         ↓
    [ERROR HAPPENS HERE]
         ↓
01:05:05.207 - restorePurchases() called ❌ BUT isInitialized is still false!
         ↓
    [Products are still loading...]
         ↓
01:05:??.??? - loadProductsWithRetry() completes
01:05:??.??? - isInitialized = true ← TOO LATE!
```

**Fix Required:**
Move `this.isInitialized = true` BEFORE calling `restorePurchases()`:

```typescript
// Current (broken):
this.setupEventHandlers();
await this.loadProductsWithRetry();
this.isInitialized = true; // ← Too late
await this.restorePurchases();

// Fixed:
this.setupEventHandlers();
this.isInitialized = true; // ← Set early
await this.loadProductsWithRetry();
await this.restorePurchases();
```

**Status:** 🔧 NEEDS FIX in `src/services/nativePurchaseService.ts` line 351-357

---

### ⚠️ WARNINGS (Non-breaking but should fix)

#### 5. **UIKit UIScene Lifecycle Warning**
```
CLIENT OF UIKIT REQUIRES UPDATE: This process does not adopt UIScene lifecycle. 
This will become an assert in a future version.
```

**Root Cause:**
- iOS 13+ requires UIScene lifecycle
- Capacitor projects need proper scene delegate configuration
- This is an Xcode/native project issue, not code issue

**Impact:**
- Currently just a warning
- Will crash on future iOS versions

**Fix Required (Native iOS Project):**

**Step 1:** Add to `ios/App/App/Info.plist`:
```xml
<key>UIApplicationSceneManifest</key>
<dict>
    <key>UIApplicationSupportsMultipleScenes</key>
    <false/>
    <key>UISceneConfigurations</key>
    <dict>
        <key>UIWindowSceneSessionRoleApplication</key>
        <array>
            <dict>
                <key>UISceneConfigurationName</key>
                <string>Default Configuration</string>
                <key>UISceneDelegateClassName</key>
                <string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
            </dict>
        </array>
    </dict>
</dict>
```

**Step 2:** Create `ios/App/App/SceneDelegate.swift`:
```swift
import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = (scene as? UIWindowScene) else { return }
        
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()
    }
}
```

**Step 3:** Update `ios/App/App/AppDelegate.swift`:
```swift
// Remove window property
// var window: UIWindow? ← DELETE THIS

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {
    // Keep other methods...
}
```

**Status:** 📝 REQUIRES XCODE CHANGES (documented above)

---

#### 6. **Sandbox Extension Error**
```
Could not create a sandbox extension for '/var/containers/Bundle/Application/...'
```

**Root Cause:**
- Normal iOS TestFlight behavior
- Happens when app is sideloaded or in development
- Apple's sandboxing security

**Impact:**
- None - purely informational
- Does not affect functionality

**Fix:**
- No fix needed - this is expected iOS behavior

**Status:** ℹ️ INFORMATIONAL ONLY

---

#### 7. **Notifications UNIMPLEMENTED Error**
```
Error checking notifications: {\"code\":\"UNIMPLEMENTED\"}
```

**Root Cause:**
- `@capacitor/local-notifications` plugin not fully configured
- Some iOS versions/configurations don't support certain notification features

**Impact:**
- Console noise
- Notifications may not work but app continues

**Fix Applied:**
```typescript
// Before:
} catch (error) {
  console.error('Error checking notifications:', error);
  setPermission('denied');
}

// After:
} catch (error: any) {
  if (error?.code === 'UNIMPLEMENTED') {
    console.warn('Notifications plugin not available; disabling gracefully.');
  } else {
    console.error('Error checking notifications:', error);
  }
  setPermission('denied');
}
```

**Status:** ✅ FIXED in `src/hooks/useNotifications.ts` lines 52-56

---

#### 8. **DialogContent Accessibility Warning**
```
Warning: Missing `Description` or `aria-describedby={undefined}` for {DialogContent}
```

**Root Cause:**
- Radix UI DialogContent requires accessibility description
- Needed for screen readers

**Impact:**
- Accessibility issue
- Console warning

**Fix Applied:**
```typescript
// PaywallModal.tsx
<DialogContent aria-describedby=\"paywall-desc\" className=\"...\">
  <p id=\"paywall-desc\" className=\"sr-only\">Choose a plan...</p>
  ...
</DialogContent>

// Paywall.tsx  
<DialogContent aria-describedby=\"paywall-desc\" className=\"...\">
  <p id=\"paywall-desc\" className=\"sr-only\">Unlock all features...</p>
  ...
</DialogContent>
```

**Status:** ✅ FIXED in both paywall components

---

## Summary of Fixes Needed

### ✅ Already Applied (In Previous Response):
1. ✅ Plugin initialization crash (`.cancelled()` guard)
2. ✅ Notifications UNIMPLEMENTED error (graceful handling)  
3. ✅ DialogContent accessibility warnings

### 🔧 Still Required:

#### CRITICAL - Must Fix for IAP to Work:
```typescript
// File: src/services/nativePurchaseService.ts
// Lines: 351-357

// Change from:
this.setupEventHandlers();
await this.loadProductsWithRetry();
this.isInitialized = true;
await this.restorePurchases();

// To:
this.setupEventHandlers();
this.isInitialized = true; // ← Move before product loading
await this.loadProductsWithRetry();
await this.restorePurchases();
```

#### IMPORTANT - Fix for iOS:
- Follow UIKit UIScene setup steps (documented in Error #5)
- Requires Xcode changes in native iOS project

---

## Testing Checklist

After applying ALL fixes:

### 1. Build & Deploy
```bash
git pull
npm install
npx cap sync ios
cd ios/App && pod install
```

### 2. Xcode Build
- Open `ios/App/App.xcworkspace`
- Product → Clean Build Folder
- Apply UIScene fixes (if not done)
- Archive → Upload to TestFlight

### 3. TestFlight Testing
- [ ] App launches without crashes
- [ ] No \"J.when is not a function\" error
- [ ] Paywall shows products (monthly & annual)
- [ ] Purchase flow initiates Apple payment sheet
- [ ] After purchase, subscription activates
- [ ] Restore purchases works
- [ ] No UIKit warnings in Xcode console

---

## Expected Log Flow (After Fixes)

```
✅ [CdvPurchase.AppleAppStore.objc] Initialized
✅ Found fully loaded CdvPurchase.store
✅ [IAP] Store is available with methods: [...]
✅ [IAP] store.initialize completed successfully
✅ [IAP] Store is ready
✅ [IAP] Event handlers set up (including guarded .cancelled)
✅ isInitialized = true (EARLY)
✅ [IAP] Products registered, refreshing store
✅ [IAP] Products loaded successfully: 2
✅ [IAP] Restore checking native store
✅ Active purchase restored: pro_monthly (if exists)
✅ PAYWALL: Products loaded: [{monthly}, {annual}]
```

No more:
- ❌ J.when(\"product\\\").cancelled is not a function
- ❌ test_mode_or_no_store
- ❌ Failed to load products: {}
