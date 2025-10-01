import { nativePurchaseService } from './nativePurchaseService';
import { isNativePlatform, getPlatform } from './platformDetection';
import { supabase } from '@/integrations/supabase/client';

export interface ComprehensiveDiagnostics {
  timestamp: string;
  platform: {
    isNative: boolean;
    platform: string;
    userAgent: string;
    capacitorAvailable: boolean;
    capacitorVersion?: string;
  };
  plugin: {
    present: boolean;
    storeAvailable: boolean;
    cdvPurchaseAvailable: boolean;
    storeProperties: string[];
    initializationTime?: number;
  };
  network: {
    online: boolean;
    connectionType?: string;
    effectiveType?: string;
    validatorReachable: boolean;
    supabaseReachable: boolean;
  };
  authentication: {
    hasSession: boolean;
    sessionValid: boolean;
    userAuthenticated: boolean;
    tokenExpiry?: string;
  };
  products: {
    loadAttempted: boolean;
    loadSuccessful: boolean;
    monthlyValid: boolean;
    annualValid: boolean;
    loadErrors: string[];
    productDetails: any[];
  };
  environment: {
    bundleId: string;
    serverUrl: string;
    hostname: string;
    isTestFlight: boolean;
    isDevelopment: boolean;
  };
  recommendations: string[];
  criticalIssues: string[];
}

class IAPDiagnosticsService {
  private lastDiagnostics: ComprehensiveDiagnostics | null = null;
  private diagnosticsCache: { [key: string]: any } = {};

  async runComprehensiveDiagnostics(): Promise<ComprehensiveDiagnostics> {
    console.log('🔍 Running comprehensive IAP diagnostics...');
    const startTime = Date.now();

    const diagnostics: ComprehensiveDiagnostics = {
      timestamp: new Date().toISOString(),
      platform: await this.checkPlatform(),
      plugin: await this.checkPlugin(),
      network: await this.checkNetwork(),
      authentication: await this.checkAuthentication(),
      products: await this.checkProducts(),
      environment: await this.checkEnvironment(),
      recommendations: [],
      criticalIssues: []
    };

    // Generate recommendations and critical issues
    this.analyzeResults(diagnostics);

    this.lastDiagnostics = diagnostics;
    const duration = Date.now() - startTime;
    console.log(`✅ Comprehensive diagnostics completed in ${duration}ms`);

    return diagnostics;
  }

  private async checkPlatform() {
    const capacitor = (window as any).Capacitor;
    return {
      isNative: isNativePlatform(),
      platform: getPlatform(),
      userAgent: navigator.userAgent,
      capacitorAvailable: !!capacitor,
      capacitorVersion: capacitor?.version
    };
  }

  private async checkPlugin() {
    const store = (window as any).store;
    const cdvPurchase = (window as any).CdvPurchase;
    
    let initializationTime: number | undefined;
    const initStart = Date.now();
    
    try {
      if (isNativePlatform()) {
        await nativePurchaseService.initialize();
        initializationTime = Date.now() - initStart;
      }
    } catch (error) {
      console.warn('Plugin initialization failed during diagnostics:', error);
    }

    return {
      present: !!(store || cdvPurchase),
      storeAvailable: !!(cdvPurchase?.store || store),
      cdvPurchaseAvailable: !!cdvPurchase,
      storeProperties: (cdvPurchase?.store || store) ? Object.getOwnPropertyNames((cdvPurchase?.store || store)) : [],
      initializationTime
    };
  }

  private async checkNetwork() {
    const online = navigator.onLine;
    const connection = (navigator as any).connection;
    
    let validatorReachable = false;
    let supabaseReachable = false;

    if (online) {
      // Test Supabase connectivity
      try {
        const { error } = await supabase.from('profiles').select('id').limit(1);
        supabaseReachable = !error;
      } catch (error) {
        supabaseReachable = false;
      }

      // Test validator endpoint (if we had one)
      // In this case, we use the Supabase edge function
      try {
        const { error } = await supabase.functions.invoke('check-subscription');
        validatorReachable = !error || error.message !== 'Failed to fetch';
      } catch (error) {
        validatorReachable = false;
      }
    }

    return {
      online,
      connectionType: connection?.type,
      effectiveType: connection?.effectiveType,
      validatorReachable,
      supabaseReachable
    };
  }

  private async checkAuthentication() {
    const { data: { session }, error } = await supabase.auth.getSession();
    
    const hasSession = !!session;
    const sessionValid = !!session && !error;
    const userAuthenticated = !!session?.user;
    
    let tokenExpiry: string | undefined;
    if (session?.expires_at) {
      tokenExpiry = new Date(session.expires_at * 1000).toISOString();
    }

    return {
      hasSession,
      sessionValid,
      userAuthenticated,
      tokenExpiry
    };
  }

  private async checkProducts() {
    let loadAttempted = false;
    let loadSuccessful = false;
    let monthlyValid = false;
    let annualValid = false;
    const loadErrors: string[] = [];
    let productDetails: any[] = [];

    try {
      loadAttempted = true;
      const products = await nativePurchaseService.getProducts();
      loadSuccessful = products.length > 0;
      productDetails = products;
      
      monthlyValid = products.some(p => p.identifier === 'pro_monthly');
      annualValid = products.some(p => p.identifier === 'pro_annual');
      
    } catch (error) {
      loadErrors.push(error instanceof Error ? error.message : String(error));
    }

    // If native platform, also check store products directly
    if (isNativePlatform()) {
      try {
        const storeObj = (window as any).CdvPurchase?.store || (window as any).store;
        if (storeObj && typeof storeObj.get === 'function') {
          const monthlyProduct = storeObj.get('pro_monthly');
          const annualProduct = storeObj.get('pro_annual');
          
          if (monthlyProduct) {
            monthlyValid = monthlyProduct.valid === true;
            productDetails.push({
              id: 'pro_monthly',
              valid: monthlyProduct.valid,
              state: monthlyProduct.state,
              price: monthlyProduct.price,
              error: monthlyProduct.error
            });
          }
          
          if (annualProduct) {
            annualValid = annualProduct.valid === true;
            productDetails.push({
              id: 'pro_annual',
              valid: annualProduct.valid,
              state: annualProduct.state,
              price: annualProduct.price,
              error: annualProduct.error
            });
          }
        }
      } catch (error) {
        loadErrors.push(`Store product check failed: ${error}`);
      }
    }

    return {
      loadAttempted,
      loadSuccessful,
      monthlyValid,
      annualValid,
      loadErrors,
      productDetails
    };
  }

  private async checkEnvironment() {
    const serverUrl = (window as any).Capacitor?.getServerUrl?.() || 'unknown';
    const hostname = window.location.hostname;
    const isTestFlight = hostname.includes('localhost') || hostname.includes('127.0.0.1') || serverUrl.includes('localhost');
    const isDevelopment = process.env.NODE_ENV === 'development';

    return {
      bundleId: 'com.invertly.goaltracker',
      serverUrl,
      hostname,
      isTestFlight,
      isDevelopment
    };
  }

  private analyzeResults(diagnostics: ComprehensiveDiagnostics) {
    const { recommendations, criticalIssues } = diagnostics;

    // Critical Issues
    if (!diagnostics.platform.isNative && diagnostics.platform.platform !== 'web') {
      criticalIssues.push('Platform detection inconsistent - may cause IAP failures');
    }

    if (diagnostics.platform.isNative && !diagnostics.plugin.present) {
      criticalIssues.push('IAP plugin missing - run "npx cap sync ios" and rebuild');
    }

    if (!diagnostics.network.online) {
      criticalIssues.push('No internet connection - IAP requires network access');
    }

    if (diagnostics.network.online && !diagnostics.network.supabaseReachable) {
      criticalIssues.push('Cannot reach Supabase - check network or service status');
    }

    if (!diagnostics.authentication.userAuthenticated) {
      criticalIssues.push('User not authenticated - sign in required for purchases');
    }

    if (diagnostics.platform.isNative && (!diagnostics.products.monthlyValid || !diagnostics.products.annualValid)) {
      criticalIssues.push('Products not available - check App Store Connect configuration');
    }

    // Recommendations
    if (diagnostics.plugin.initializationTime && diagnostics.plugin.initializationTime > 10000) {
      recommendations.push('Plugin initialization slow - check device performance or network');
    }

    if (diagnostics.authentication.tokenExpiry) {
      const expireTime = new Date(diagnostics.authentication.tokenExpiry).getTime();
      const now = Date.now();
      const timeUntilExpiry = expireTime - now;
      
      if (timeUntilExpiry < 300000) { // 5 minutes
        recommendations.push('Authentication token expiring soon - refresh recommended');
      }
    }

    if (diagnostics.network.online && !diagnostics.network.validatorReachable) {
      recommendations.push('Validator endpoint unreachable - purchases may fail verification');
    }

    if (diagnostics.products.loadErrors.length > 0) {
      recommendations.push(`Product loading issues: ${diagnostics.products.loadErrors.join(', ')}`);
    }

    if (diagnostics.environment.isTestFlight) {
      recommendations.push('Running in TestFlight - ensure latest build includes IAP plugin');
    }

    // Success indicators
    if (criticalIssues.length === 0) {
      recommendations.push('All critical systems operational - IAP should work correctly');
    }
  }

  getLastDiagnostics(): ComprehensiveDiagnostics | null {
    return this.lastDiagnostics;
  }

  async quickHealthCheck(): Promise<{ healthy: boolean; issues: string[] }> {
    const issues: string[] = [];

    // Quick checks without full diagnostics
    if (isNativePlatform() && !(window as any).store && !(window as any).CdvPurchase) {
      issues.push('IAP plugin not available');
    }

    if (!navigator.onLine) {
      issues.push('No internet connection');
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      issues.push('User not authenticated');
    }

    return {
      healthy: issues.length === 0,
      issues
    };
  }

  async generateDiagnosticsReport(): Promise<string> {
    const diagnostics = await this.runComprehensiveDiagnostics();
    
    return `# IAP Diagnostics Report
Generated: ${diagnostics.timestamp}

## Platform Information
- Native Platform: ${diagnostics.platform.isNative ? 'Yes' : 'No'}
- Platform: ${diagnostics.platform.platform}
- Capacitor Available: ${diagnostics.platform.capacitorAvailable ? 'Yes' : 'No'}

## Plugin Status
- Plugin Present: ${diagnostics.plugin.present ? '✅' : '❌'}
- Store Available: ${diagnostics.plugin.storeAvailable ? '✅' : '❌'}
- Initialization Time: ${diagnostics.plugin.initializationTime || 'N/A'}ms

## Network Status
- Online: ${diagnostics.network.online ? '✅' : '❌'}
- Supabase Reachable: ${diagnostics.network.supabaseReachable ? '✅' : '❌'}
- Validator Reachable: ${diagnostics.network.validatorReachable ? '✅' : '❌'}

## Authentication
- User Authenticated: ${diagnostics.authentication.userAuthenticated ? '✅' : '❌'}
- Session Valid: ${diagnostics.authentication.sessionValid ? '✅' : '❌'}
- Token Expiry: ${diagnostics.authentication.tokenExpiry || 'Unknown'}

## Products
- Monthly Valid: ${diagnostics.products.monthlyValid ? '✅' : '❌'}
- Annual Valid: ${diagnostics.products.annualValid ? '✅' : '❌'}
- Load Errors: ${diagnostics.products.loadErrors.join(', ') || 'None'}

## Environment
- Bundle ID: ${diagnostics.environment.bundleId}
- Server URL: ${diagnostics.environment.serverUrl}
- TestFlight: ${diagnostics.environment.isTestFlight ? 'Yes' : 'No'}

## Critical Issues (${diagnostics.criticalIssues.length})
${diagnostics.criticalIssues.map(issue => `❌ ${issue}`).join('\n') || 'None'}

## Recommendations (${diagnostics.recommendations.length})
${diagnostics.recommendations.map(rec => `💡 ${rec}`).join('\n') || 'None'}

## Product Details
${JSON.stringify(diagnostics.products.productDetails, null, 2)}
`;
  }
}

export const iapDiagnosticsService = new IAPDiagnosticsService();