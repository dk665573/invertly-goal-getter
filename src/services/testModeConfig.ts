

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
  
  // For native apps, localhost is always true (capacitor://localhost)
  // So we need different detection for production vs development
  const isProductionNative = isNativeApp && (
    // Production indicators: not development mode and no forced test mode
    !isDevelopment && !forceTestMode &&
    // Additional production checks
    (window.location.protocol === 'capacitor:' && 
     !window.location.search.includes('testflight') &&
     !window.location.search.includes('debug'))
  );
  
  console.log('🔍 Test Mode Analysis:', {
    isDevelopment,
    isLocalhost, 
    isLovablePreview,
    forceTestMode,
    isNativeApp,
    isProductionNative,
    protocol: window.location.protocol,
    search: window.location.search,
    href: window.location.href
  });
  
  // Test mode should be enabled for:
  // 1. Web environments (development, localhost, forced)  
  // 2. Native development builds (TestFlight, debug builds)
  // DISABLED for production native apps to allow real App Store communication
  const shouldEnableTestMode = !isNativeApp 
    ? (isDevelopment || isLocalhost || forceTestMode)
    : !isProductionNative; // Only disable test mode in production native apps
  
  
  const isPreviewEnvironment = isLovablePreview && !isDevelopment && !isLocalhost;
  
  console.log('🧪 Test Mode Detection:', {
    isDevelopment,
    isLocalhost, 
    isLovablePreview,
    forceTestMode,
    isNativeApp,
    isProductionNative,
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