/**
 * Test Mode Configuration for RevenueCat Payments
 * 
 * MOBILE (RevenueCat):
 * - Test mode is controlled by Sandbox environment
 * - Use RevenueCat API keys for testing
 * - Switch to production keys for live app
 */

interface TestModeConfig {
  isTestMode: boolean;
  platform: 'ios' | 'android';
  paymentProvider: 'revenuecat';
}

export const getTestModeConfig = (): TestModeConfig => {
  const isDevelopment = process.env.NODE_ENV === 'development' || 
                       window.location.hostname === 'localhost' ||
                       window.location.hostname.includes('lovableproject.com');
  
  return {
    isTestMode: isDevelopment,
    platform: 'ios', // Default to iOS for development
    paymentProvider: 'revenuecat'
  };
};

export const getTestModeInstructions = () => {
  const instructions = {
    title: "RevenueCat Test Mode",
    steps: [
      "1. Use RevenueCat Sandbox API keys for testing",
      "2. Create test products in RevenueCat dashboard",
      "3. Use iOS Simulator or Android Emulator for testing",
      "4. Switch to production keys for app store release"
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