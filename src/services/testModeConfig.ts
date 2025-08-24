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
  // More precise test mode detection
  const isDevelopment = process.env.NODE_ENV === 'development';
  const isLocalhost = window.location.hostname === 'localhost';
  const isLovablePreview = window.location.hostname.includes('lovable.app') || 
                          window.location.hostname.includes('lovable.dev') ||
                          window.location.hostname.includes('netlify.app');
  
  // Allow manual test mode override via URL param for debugging
  const urlParams = new URLSearchParams(window.location.search);
  const forceTestMode = urlParams.get('testMode') === 'true';
  
  // Test mode: development environment OR explicitly enabled
  const shouldEnableTestMode = isDevelopment || isLocalhost || forceTestMode;
  
  // For preview environments, show subscriptions but don't enable full test mode
  const isPreviewEnvironment = isLovablePreview && !isDevelopment && !isLocalhost;
  
  console.log('🧪 Test Mode Detection:', {
    isDevelopment,
    isLocalhost, 
    isLovablePreview,
    forceTestMode,
    isPreviewEnvironment,
    hostname: window.location.hostname,
    shouldEnableTestMode
  });
  
  return {
    isTestMode: shouldEnableTestMode,
    platform: shouldEnableTestMode || isPreviewEnvironment ? 'web' : 'ios',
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