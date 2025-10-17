# RevenueCat Integration Checklist

## ✅ Setup Steps

### 1. **RevenueCat Dashboard Configuration**
- [ ] Create account at https://app.revenuecat.com
- [ ] Add your app (iOS/Android)
- [ ] Set Bundle ID / Package Name
- [ ] Connect to App Store Connect / Google Play Console
- [ ] Create 'pro' entitlement
- [ ] Add products (e.g., `pro_monthly`, `pro_annual`)
- [ ] Create offerings and packages
- [ ] Copy API key from Settings → API Keys

### 2. **Environment Variables**
- [ ] Add platform-specific RevenueCat API keys in `SubscriptionContext.tsx`:
  - Line 139: `RC_IOS_API_KEY` (starts with `appl_`)
  - Line 140: `RC_ANDROID_API_KEY` (starts with `goog_`)
- [ ] Get keys from Settings → API Keys in RevenueCat dashboard

### 3. **App Store Connect / Google Play Console**
- [ ] Create in-app purchase products with matching IDs
- [ ] Products must be "Ready for Sale" (even for testing)
- [ ] Add sandbox testers (iOS) or test users (Android)
- [ ] Sign out of real App Store account before testing

### 4. **Webhook Configuration**
- [ ] In RevenueCat dashboard, go to Integrations → Webhooks
- [ ] Add webhook URL: `https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/revenuecat-webhook`
- [ ] Select all event types to receive
- [ ] Save and test the webhook

### 5. **Database Setup** ✅ (Already configured)
- [x] `native_purchases` table exists
- [x] `revenuecat_webhook_events` table exists
- [x] `iap_logs` table exists
- [x] RLS policies configured
- [x] Webhook handler edge function deployed

### 6. **Code Integration** ✅ (Already configured)
- [x] `revenueCatService.ts` implemented
- [x] `SubscriptionContext` integrated
- [x] `RevenueCatPaywall` component created
- [x] `iapLogger` logging system active
- [x] Error boundaries in place
- [x] Offline support implemented

## 🧪 Testing Checklist

### On Simulator/Emulator
- [ ] App builds successfully
- [ ] RevenueCat initializes without errors
- [ ] Navigate to `/iap-testing` page
- [ ] Run diagnostic checks
- [ ] Check console for "[RevenueCat]" logs

### On Real Device (TestFlight/Internal Testing)
- [ ] Sign out of real App Store/Play Store account
- [ ] Sign in with sandbox tester account (if iOS)
- [ ] Open paywall modal
- [ ] Verify products load correctly
- [ ] Attempt purchase (should show sandbox environment)
- [ ] Complete purchase flow
- [ ] Verify entitlement activates
- [ ] Check Supabase `native_purchases` table for new record
- [ ] Verify webhook fired in RevenueCat dashboard
- [ ] Test "Restore Purchases" button
- [ ] Test app restart (subscription should persist)

## 🔍 Debugging

### Check Console Logs
Look for these emoji-prefixed logs:
- `🚀` - Initialization
- `📦` - Product loading
- `💳` - Purchase attempts
- `✅` - Success operations
- `❌` - Errors
- `⚠️` - Warnings

### Common Issues

**"No products available"**
- Verify products exist in RevenueCat dashboard
- Check offering configuration
- Ensure products are in "Ready for Sale" status
- Verify API key is correct

**"Invalid API key"**
- Check environment variable is set correctly
- Verify you're using the right key (iOS vs Android)
- API key should start with `appl_` (iOS) or `goog_` (Android)

**"Purchase failed"**
- Check sandbox tester is configured
- Verify signed out of real App Store account
- Check console logs for specific error code
- Look in RevenueCat dashboard Events tab

**Webhook not firing**
- Verify webhook URL is correct
- Check Supabase edge function logs
- Test webhook in RevenueCat dashboard
- Ensure edge function is deployed

### Debug Tools
- Navigate to `/iap-testing` for diagnostic panel
- Check Supabase table editor for `native_purchases`
- View `iap_logs` table for event history
- Review RevenueCat dashboard Events tab
- Check edge function logs in Supabase

## 📱 Production Deployment

- [ ] Update API key in production environment
- [ ] Test with production products (not sandbox)
- [ ] Verify webhook is accessible from RevenueCat servers
- [ ] Monitor first real purchases
- [ ] Set up alerts for webhook failures
- [ ] Configure analytics tracking
- [ ] Add support documentation for users

## 🎯 Success Criteria

When everything is working correctly:
1. Paywall displays products with correct prices
2. Purchase completes successfully
3. Entitlement activates immediately
4. Webhook fires and creates `native_purchases` record
5. Subscription status shows in app UI
6. Restore purchases works correctly
7. Status persists across app restarts
8. Premium features unlock automatically

## 📚 Resources

- RevenueCat Dashboard: https://app.revenuecat.com
- RevenueCat Docs: https://docs.revenuecat.com
- Testing Guide: https://docs.revenuecat.com/docs/sandbox
- Supabase Dashboard: https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya
- Edge Function Logs: https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya/functions/revenuecat-webhook/logs
