import { isNativePlatform, getPlatform } from './platformDetection';

/**
 * Test Mode Configuration for Payments
 * 
 * WEB (Stripe):
 * - Test mode is controlled by API keys (pk_test_* and sk_test_*)
 * - Use Stripe Test Cards: 4242424242424242, 4000000000003220
 * 
 * MOBILE (RevenueCat):
 * - iOS: Uses Sandbox environment automatically with development builds
 * - Android: Uses Google Play Console testing tracks
 * - RevenueCat API keys have separate sandbox/production configurations
 */

export interface TestModeConfig {
  isTestMode: boolean;
  platform: 'web' | 'ios' | 'android';
  paymentProvider: 'stripe' | 'revenuecat';
}

export const getTestModeConfig = (): TestModeConfig => {
  const platform = isNativePlatform() 
    ? getPlatform()
    : 'web';

  // In development, assume test mode
  const isDevelopment = process.env.NODE_ENV === 'development' || 
                       window.location.hostname === 'localhost' ||
                       window.location.hostname.includes('lovableproject.com');

  return {
    isTestMode: isDevelopment,
    platform,
    paymentProvider: platform === 'web' ? 'stripe' : 'revenuecat'
  };
};

export const getTestModeInstructions = () => {
  const config = getTestModeConfig();
  
  const instructions = {
    web: {
      title: "Stripe Test Mode",
      steps: [
        "1. Use test API keys (sk_test_* and pk_test_*) in edge function secrets",
        "2. Test cards: 4242424242424242 (success), 4000000000000002 (decline)",
        "3. Use any future expiry date and any 3-digit CVC",
        "4. Switch to live keys (sk_live_* and pk_live_*) for production"
      ]
    },
    ios: {
      title: "iOS App Store Sandbox",
      steps: [
        "1. Sandbox environment is automatic in development builds",
        "2. Create sandbox test accounts in App Store Connect",
        "3. Configure RevenueCat with sandbox API key",
        "4. Test purchases will show 'Environment: Sandbox' in purchase dialogs",
        "5. Switch to production RevenueCat API key for live app"
      ]
    },
    android: {
      title: "Google Play Console Testing",
      steps: [
        "1. Upload app to Google Play Console (Internal Testing track)",
        "2. Add test accounts to your Google Play Console",
        "3. Configure RevenueCat with sandbox API key",
        "4. Use Google Play's license testing features",
        "5. Promote to production track when ready"
      ]
    }
  };

  return instructions[config.platform];
};

// Helper function to log current test mode status
export const logTestModeStatus = () => {
  const config = getTestModeConfig();
  const instructions = getTestModeInstructions();
  
  console.group('💳 Payment Test Mode Configuration');
  console.log('Platform:', config.platform);
  console.log('Payment Provider:', config.paymentProvider);
  console.log('Test Mode:', config.isTestMode ? '✅ ENABLED' : '❌ DISABLED');
  console.log('Instructions:', instructions);
  console.groupEnd();
  
  return config;
};