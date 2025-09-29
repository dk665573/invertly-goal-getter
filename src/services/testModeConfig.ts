

interface TestModeConfig {
  isTestMode: boolean;
  platform: 'ios' | 'android' | 'web';
  paymentProvider: 'native';
}

export const getTestModeConfig = (): TestModeConfig => {
  
  const mode = (import.meta as any).env?.MODE ?? process.env.NODE_ENV ?? 'production';
  const isDevelopment = mode === 'development';
  const isLocalhost = window.location.hostname === 'localhost';
  const isLovablePreview = window.location.hostname.includes('lovable.app') || 
                          window.location.hostname.includes('lovable.dev') ||
                          window.location.hostname.includes('netlify.app');
  
  
  const urlParams = new URLSearchParams(window.location.search);
  const forceTestMode = urlParams.get('testMode') === 'true';
  
  // Detect if we're running in a native app (Capacitor)
  const isNativeApp = !!(window as any).Capacitor;
  
  // For native apps: Default to PRODUCTION (real store) unless explicitly in test mode
  // Test mode is only enabled for native apps when:
  // 1. Development build (NODE_ENV === 'development')
  // 2. Explicitly forced with ?testMode=true
  // 3. Preview environment (Lovable preview)
  const forceProductionInNative = isNativeApp && !isDevelopment && !forceTestMode && !isLovablePreview;
  
  console.log('🔍 Native App Store Mode Analysis:', {
    isDevelopment,
    isLocalhost, 
    isLovablePreview,
    forceTestMode,
    isNativeApp,
    forceProductionInNative,
    protocol: window.location.protocol,
    search: window.location.search,
    href: window.location.href,
    nodeEnv: process.env.NODE_ENV
  });
  
  // Test mode logic:
  // - Web apps: test mode in development/localhost/preview
  // - Native apps: PRODUCTION by default, test mode only when explicitly needed
  const shouldEnableTestMode = isNativeApp 
    ? !forceProductionInNative // Native: production unless development/forced test
    : (isDevelopment || isLocalhost || isLovablePreview || forceTestMode); // Web: test mode in dev environments
  
  
  const isPreviewEnvironment = isLovablePreview && !isDevelopment && !isLocalhost;
  
  console.log('🧪 Final Test Mode Decision:', {
    isDevelopment,
    isLocalhost, 
    isLovablePreview,
    forceTestMode,
    isNativeApp,
    forceProductionInNative,
    isPreviewEnvironment,
    hostname: window.location.hostname,
    shouldEnableTestMode,
    finalPlatform: isNativeApp ? ((window as any).Capacitor?.getPlatform?.() || 'ios') : 'web',
    storeMode: shouldEnableTestMode ? 'MOCK_STORE' : 'REAL_STORE',
    capacitorInfo: (window as any).Capacitor ? {
      platform: (window as any).Capacitor.getPlatform?.(),
      isNative: (window as any).Capacitor.isNativePlatform?.()
    } : 'Not available'
  });
  
  return {
    isTestMode: shouldEnableTestMode,
    platform: isNativeApp ? ((window as any).Capacitor?.getPlatform?.() || 'ios') : 'web',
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