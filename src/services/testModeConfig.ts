

interface TestModeConfig {
  isTestMode: boolean;
  platform: 'ios' | 'android' | 'web';
  paymentProvider: 'native';
}

export const getTestModeConfig = (): TestModeConfig => {
  
  const isDevelopment = process.env.NODE_ENV === 'development';
  const isLocalhost = window.location.hostname === 'localhost';
  const isLovablePreview = window.location.hostname.includes('lovable.app') || 
                          window.location.hostname.includes('lovable.dev') ||
                          window.location.hostname.includes('netlify.app');
  
  
  const urlParams = new URLSearchParams(window.location.search);
  const forceTestMode = urlParams.get('testMode') === 'true';
  
  // Detect if we're running in a native app (Capacitor)
  const isNativeApp = !!(window as any).Capacitor;
  
  // Test mode should be enabled for:
  // 1. Web environments (development, localhost, forced)
  // 2. Native apps in sandbox/testing environments (TestFlight, development builds)
  const shouldEnableTestMode = !isNativeApp 
    ? (isDevelopment || isLocalhost || forceTestMode)
    : true; // Enable test mode for native apps (TestFlight, development builds)
  
  
  const isPreviewEnvironment = isLovablePreview && !isDevelopment && !isLocalhost;
  
  console.log('🧪 Test Mode Detection:', {
    isDevelopment,
    isLocalhost, 
    isLovablePreview,
    forceTestMode,
    isNativeApp,
    isPreviewEnvironment,
    hostname: window.location.hostname,
    shouldEnableTestMode,
    finalPlatform: isNativeApp ? 'ios' : 'web',
    capacitorInfo: (window as any).Capacitor ? {
      platform: (window as any).Capacitor.getPlatform?.(),
      isNative: (window as any).Capacitor.isNativePlatform?.()
    } : 'Not available'
  });
  
  return {
    isTestMode: shouldEnableTestMode,
    platform: isNativeApp ? 'ios' : 'web',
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