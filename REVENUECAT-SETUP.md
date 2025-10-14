# RevenueCat Setup Guide

## 🎉 Why RevenueCat?

RevenueCat is **significantly more reliable** than native IAP plugins because:
- ✅ Handles all receipt validation server-side
- ✅ Works seamlessly across iOS, Android, and web
- ✅ Provides real-time webhook notifications
- ✅ Manages subscription state automatically
- ✅ Much simpler integration than Cordova plugins

## 📋 Setup Steps

### 1. Create RevenueCat Account

1. Go to [app.revenuecat.com](https://app.revenuecat.com) and create an account
2. Create a new project for your app

### 2. Configure iOS App

1. In RevenueCat dashboard → **App Settings** → **Apple App Store**
2. Enter your **Bundle ID**: `app.lovable.420f29af785743c182302994f86646b7`
3. Add your **App Store Connect API Key**:
   - In App Store Connect → Users and Access → Keys
   - Generate new key with "App Manager" access
   - Download the `.p8` file
   - Upload to RevenueCat

### 3. Create Products & Entitlements

#### Create an Entitlement
1. RevenueCat Dashboard → **Entitlements**
2. Click "**+ New**"
3. Name it: `pro`
4. This represents access to premium features

#### Link App Store Products
1. Go to **Products** tab
2. Click "**+ New**"
3. For each product:
   - **Product ID**: Must match App Store Connect exactly
   - Examples: `pro_monthly`, `pro_annual`
   - **Store**: Apple App Store
   - **Entitlement**: Select `pro`

### 4. Get API Keys

1. Go to **API Keys** in RevenueCat dashboard
2. Copy your **Public SDK Key** (starts with `appl_` for iOS)
3. This key is safe to use in your app code

### 5. Add API Key to Your App

In your Capacitor app, initialize RevenueCat with your public key:

```typescript
import { revenueCatService } from '@/services/revenueCatService';
import { supabase } from '@/integrations/supabase/client';

// On app startup (after user authentication)
const { data: { user } } = await supabase.auth.getUser();

if (user) {
  await revenueCatService.initialize({
    apiKey: 'appl_YOUR_PUBLIC_KEY_HERE', // Replace with your actual key
    appUserId: user.id // Use Supabase user ID
  });
}
```

### 6. Configure Webhooks (Critical!)

1. RevenueCat Dashboard → **Integrations** → **Webhooks**
2. Click "**+ Add Webhook**"
3. **URL**: `https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/revenuecat-webhook`
4. **Authorization**: Leave blank (we use Supabase service role internally)
5. Enable events:
   - `INITIAL_PURCHASE`
   - `RENEWAL`
   - `CANCELLATION`
   - `EXPIRATION`
   - `PRODUCT_CHANGE`
   - `BILLING_ISSUE`
   - `UNCANCELLATION`

### 7. App Store Connect Setup

⚠️ **Important**: RevenueCat still requires products to be configured in App Store Connect!

1. Login to [App Store Connect](https://appstoreconnect.apple.com)
2. Go to **My Apps** → Select your app
3. Go to **Features** → **In-App Purchases**
4. Create products with IDs matching RevenueCat (e.g., `pro_monthly`, `pro_annual`)
5. Set pricing and availability
6. Make sure products are "**Ready for Sale**"

### 8. Testing

#### Sandbox Testing
1. App Store Connect → **Users and Access** → **Sandbox Testers**
2. Create a test account
3. **Important**: Sign out of App Store on device (Settings → Media & Purchases)
4. Install app from TestFlight
5. When purchasing, use sandbox account credentials

#### Check Logs
- RevenueCat Dashboard → **Customers** to see purchases in real-time
- Supabase → **Table Editor** → `revenuecat_webhook_events` for webhook activity
- Supabase → **Edge Functions** → `revenuecat-webhook` logs for processing

## 🚀 Using RevenueCat in Your App

### Show Paywall
```typescript
import RevenueCatPaywall from '@/components/RevenueCatPaywall';

<RevenueCatPaywall
  isOpen={showPaywall}
  onClose={() => setShowPaywall(false)}
  onSuccess={() => {
    // Purchase successful!
    refreshSubscriptionStatus();
  }}
/>
```

### Check Subscription Status
```typescript
import { revenueCatService } from '@/services/revenueCatService';

// Check if user has active subscription
const hasAccess = revenueCatService.hasActiveEntitlement('pro');

// Get customer info
const customerInfo = await revenueCatService.getCustomerInfo();
```

### Restore Purchases
```typescript
const result = await revenueCatService.restorePurchases();
if (result.success) {
  // Purchases restored!
}
```

## 🔧 Sync Commands

After setup, sync your Capacitor project:

```bash
# Sync RevenueCat plugin to native projects
npx cap sync ios
npx cap sync android

# Rebuild and test
npx cap run ios
```

## ✅ Success Criteria

When everything works correctly:

1. **Paywall Shows**: Native Apple payment sheet appears
2. **Purchase Completes**: Customer sees confirmation
3. **Webhook Fires**: Check `revenuecat_webhook_events` table
4. **Entitlement Active**: `hasActiveEntitlement('pro')` returns `true`
5. **Features Unlock**: Premium content becomes accessible

## 🐛 Troubleshooting

### "No offerings available"
- Check RevenueCat dashboard → Products → Make sure products are linked
- Verify App Store Connect products are "Ready for Sale"
- Wait up to 24 hours for App Store to sync

### "Purchase failed"
- Make sure bundle ID matches exactly
- Use sandbox test account (not production Apple ID)
- Sign out of App Store completely before testing
- Check RevenueCat dashboard for errors

### Webhook not firing
- Verify webhook URL is correct
- Check Supabase Edge Functions logs
- Make sure `revenuecat-webhook` function deployed successfully

## 📊 Monitoring

### RevenueCat Dashboard
- **Customers**: See active subscriptions
- **Charts**: Revenue and retention metrics
- **Events**: Real-time purchase activity

### Supabase Database
- `native_purchases`: Synced subscription data
- `revenuecat_webhook_events`: All webhook events

## 🎯 Next Steps

1. Add your RevenueCat public API key to the app initialization
2. Configure webhook in RevenueCat dashboard
3. Test with TestFlight sandbox account
4. Monitor webhook events in Supabase
5. Deploy to production!

---

**Need Help?**
- RevenueCat Docs: https://www.revenuecat.com/docs
- RevenueCat Support: https://www.revenuecat.com/support
- Capacitor Plugin: https://github.com/RevenueCat/purchases-capacitor
