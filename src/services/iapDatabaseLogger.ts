import { supabase } from '@/integrations/supabase/client';

class IAPDatabaseLogger {
  private sessionId: string;
  private currentAttemptId: string | null = null;
  
  constructor() {
    // Create a unique session ID for this app session
    this.sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Log any IAP event with full context
  async logEvent(
    eventType: string, 
    eventData: any = {}, 
    environmentInfo: any = {},
    errorInfo: any = {}
  ) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const logEntry = {
        user_id: session?.user?.id || null,
        session_id: this.sessionId,
        event_type: eventType,
        event_data: eventData,
        environment_info: {
          ...environmentInfo,
          userAgent: navigator.userAgent,
          url: window.location.href,
          hostname: window.location.hostname,
          timestamp: new Date().toISOString()
        },
        error_info: errorInfo
      };

      console.log(`📊 [DB-LOG] ${eventType}:`, logEntry);
      
      const { error } = await supabase
        .from('iap_logs')
        .insert([logEntry]);

      if (error) {
        console.error('❌ Failed to log to database:', error);
        // Fall back to console logging if DB fails
        console.log(`📊 [FALLBACK] ${eventType}:`, logEntry);
      }
    } catch (error) {
      console.error('❌ Database logging error:', error);
      // Always log to console as backup
      console.log(`📊 [CONSOLE-BACKUP] ${eventType}:`, { eventData, environmentInfo, errorInfo });
    }
  }

  // Start tracking a purchase attempt
  async startPurchaseAttempt(productId: string, environmentData: any = {}) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const attemptData = {
        user_id: session?.user?.id || null,
        product_id: productId,
        attempt_status: 'initiated',
        environment_data: {
          ...environmentData,
          userAgent: navigator.userAgent,
          url: window.location.href,
          hostname: window.location.hostname,
          sessionId: this.sessionId
        }
      };

      const { data, error } = await supabase
        .from('iap_purchase_attempts')
        .insert([attemptData])
        .select()
        .single();

      if (error) {
        console.error('❌ Failed to log purchase attempt start:', error);
        return null;
      }

      this.currentAttemptId = data.id;
      await this.logEvent('purchase_attempt_started', { 
        attemptId: data.id,
        productId 
      }, environmentData);

      return data.id;
    } catch (error) {
      console.error('❌ Purchase attempt logging error:', error);
      return null;
    }
  }

  // Update purchase attempt status
  async updatePurchaseAttempt(
    status: string, 
    additionalData: any = {},
    errorMessage?: string
  ) {
    if (!this.currentAttemptId) {
      console.warn('⚠️ No current purchase attempt to update');
      return;
    }

    try {
      const updateData: any = {
        attempt_status: status,
        last_updated_at: new Date().toISOString()
      };

      if (additionalData.transactionId) {
        updateData.apple_transaction_id = additionalData.transactionId;
      }
      if (additionalData.receiptData) {
        updateData.receipt_data = additionalData.receiptData;
      }
      if (additionalData.validationResult) {
        updateData.validation_result = additionalData.validationResult;
      }
      if (errorMessage) {
        updateData.error_message = errorMessage;
      }

      const { error } = await supabase
        .from('iap_purchase_attempts')
        .update(updateData)
        .eq('id', this.currentAttemptId);

      if (error) {
        console.error('❌ Failed to update purchase attempt:', error);
      }

      await this.logEvent('purchase_attempt_updated', {
        attemptId: this.currentAttemptId,
        status,
        ...additionalData
      }, {}, errorMessage ? { error: errorMessage } : {});

    } catch (error) {
      console.error('❌ Purchase attempt update error:', error);
    }
  }

  // Comprehensive initialization logging
  async logInitialization(data: any) {
    const environmentInfo = {
      platform: data.platform,
      isNativePlatform: data.isNativePlatform,
      hasCapacitor: data.hasCapacitor,
      hasCordova: data.hasCordova,
      capacitorServerUrl: (window as any).Capacitor?.getServerUrl?.(),
      capacitorPlatform: (window as any).Capacitor?.getPlatform?.(),
      capacitorIsNative: (window as any).Capacitor?.isNativePlatform?.(),
      cordovaVersion: (window as any).cordova?.version,
      deviceReadyFired: !!(window as any).cordova,
      storeAvailable: !!(window as any).store,
      cdvPurchaseAvailable: !!(window as any).CdvPurchase,
      testMode: data.isTestMode
    };

    await this.logEvent('iap_initialization', data, environmentInfo);
  }

  // Product loading with detailed diagnostics
  async logProductLoad(data: any) {
    const environmentInfo = {
      storeReady: data.storeReady,
      hasStore: data.hasStore,
      storeError: data.storeError,
      productsRequested: data.productIds || ['pro_monthly', 'pro_annual']
    };

    await this.logEvent('product_load', data, environmentInfo, 
      data.error ? { error: data.error, details: data.details } : {});
  }

  // Environment diagnostics - captures everything about current state
  async logEnvironmentDiagnostics() {
    const environmentInfo = {
      // URL and Server Info
      currentUrl: window.location.href,
      hostname: window.location.hostname,
      serverUrl: (window as any).Capacitor?.getServerUrl?.() || 'unknown',
      
      // Platform Detection
      capacitorAvailable: !!(window as any).Capacitor,
      cordovaAvailable: !!(window as any).cordova,
      capacitorPlatform: (window as any).Capacitor?.getPlatform?.(),
      capacitorIsNative: (window as any).Capacitor?.isNativePlatform?.(),
      
      // IAP Plugin Status
      storeAvailable: !!(window as any).store,
      cdvPurchaseAvailable: !!(window as any).CdvPurchase,
      storeProperties: (window as any).store ? Object.getOwnPropertyNames((window as any).store) : [],
      
      // Cordova Plugin Status
      cordovaPlugins: (window as any).cordova?.plugins ? Object.keys((window as any).cordova.plugins) : [],
      cordovaVersion: (window as any).cordova?.version,
      
      // Device Info
      userAgent: navigator.userAgent,
      deviceReady: !!(window as any).cordova,
      
      // Bundle and App Info
      bundleId: 'com.invertly.goaltracker' // Known bundle ID
    };

    await this.logEvent('environment_diagnostics', {}, environmentInfo);
    
    // Also return for immediate use
    return environmentInfo;
  }

  // Product diagnostics - detailed product state
  async logProductDiagnostics(products: any = {}) {
    const productInfo = {
      monthlyProduct: products.monthly ? {
        exists: !!products.monthly,
        valid: products.monthly.valid,
        state: products.monthly.state,
        canPurchase: products.monthly.canPurchase,
        owned: products.monthly.owned,
        title: products.monthly.title,
        price: products.monthly.price,
        priceDisplay: products.monthly.price_display,
        error: products.monthly.error
      } : null,
      annualProduct: products.annual ? {
        exists: !!products.annual,
        valid: products.annual.valid,
        state: products.annual.state,
        canPurchase: products.annual.canPurchase,
        owned: products.annual.owned,
        title: products.annual.title,
        price: products.annual.price,
        priceDisplay: products.annual.price_display,
        error: products.annual.error
      } : null,
      storeError: (window as any).store?.error,
      storeReady: (window as any).store?.ready
    };

    await this.logEvent('product_diagnostics', productInfo);
    return productInfo;
  }

  // Get recent logs for debugging (client-side function)
  async getRecentLogs(hoursBack: number = 24) {
    try {
      const { data, error } = await supabase.rpc('get_recent_iap_logs', {
        hours_back: hoursBack,
        limit_count: 100
      });

      if (error) {
        console.error('❌ Failed to fetch recent logs:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error fetching recent logs:', error);
      return [];
    }
  }

  // Get purchase attempts for debugging
  async getRecentPurchaseAttempts() {
    try {
      const { data, error } = await supabase
        .from('iap_purchase_attempts')
        .select('*')
        .order('attempt_started_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('❌ Failed to fetch purchase attempts:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error fetching purchase attempts:', error);
      return [];
    }
  }

  // Comprehensive diagnostics snapshot
  async createDiagnosticsSnapshot() {
    const [envDiagnostics, recentLogs, purchaseAttempts] = await Promise.all([
      this.logEnvironmentDiagnostics(),
      this.getRecentLogs(2), // Last 2 hours
      this.getRecentPurchaseAttempts()
    ]);

    const snapshot = {
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      environment: envDiagnostics,
      recentLogs: recentLogs.slice(0, 10), // Last 10 events
      recentPurchaseAttempts: purchaseAttempts.slice(0, 5), // Last 5 attempts
      currentState: {
        currentAttemptId: this.currentAttemptId,
        isNative: !!(window as any).Capacitor || !!(window as any).cordova,
        hasStore: !!(window as any).store,
        storeReady: (window as any).store?.ready,
        bundleId: 'com.invertly.goaltracker'
      }
    };

    // Also log this comprehensive snapshot
    await this.logEvent('diagnostics_snapshot', snapshot);
    
    return snapshot;
  }
}

// Export a singleton instance
export const iapDatabaseLogger = new IAPDatabaseLogger();