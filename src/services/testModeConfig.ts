/**
 * Test Mode Configuration for Native In-App Purchases
 * 
 * MOBILE (Native Purchases):
 * - Test mode allows testing subscription UI on web
 * - Native purchases work on iOS/Android with native platform APIs
 * - Mock purchases in development for testing
 */

interface TestModeConfig {
  isTestMode: boolean;
  platform: 'ios' | 'android' | 'web';
  paymentProvider: 'native';
}

export const getTestModeConfig = (): TestModeConfig => {
  const isDevelopment = process.env.NODE_ENV === 'development' || 
                       window.location.hostname === 'localhost' ||
                       window.location.hostname.includes('lovableproject.com');
  
  return {
    isTestMode: isDevelopment,
    platform: isDevelopment ? 'web' : 'ios', // Allow web testing in development
    paymentProvider: 'native'
  };
};

export const getTestModeInstructions = () => {
  const instructions = {
    title: "Native Purchases Test Mode",
    steps: [
      "1. Mock purchases work in web browser for UI testing",
      "2. Real purchases require native iOS/Android app",
      "3. Configure product IDs in App Store Connect / Google Play Console", 
      "4. Test with TestFlight (iOS) or Internal Testing (Android)"
    ]
  };
  
  return instructions;
};

export const logTestModeStatus = () => {
  const config = getTestModeConfig();
  const instructions = getTestModeInstructions();
  
  console.info('Platform:', config.platform);
  console.info('Payment Provider:', config.paymentProvider);
  console.info('Test Mode:', config.isTestMode ? '✅ ENABLED' : '❌ DISABLED');
  console.info('Instructions:', instructions);
};