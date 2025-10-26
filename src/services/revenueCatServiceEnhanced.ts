import { Purchases, LOG_LEVEL, PurchasesOfferings, CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { diagnosticLogger } from './diagnosticLogger';
import { iapLogger } from './iapLogger';
import { BUILD_INFO } from '@/config/buildInfo';

interface RevenueCatConfig {
  apiKey: string;
  appUserId?: string;
}

// Timeout wrapper utility
const withTimeout = <T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => 
      setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    )
  ]);
};

class RevenueCatServiceEnhanced {
  private isInitialized = false;
  private offerings: PurchasesOfferings | null = null;
  private customerInfo: CustomerInfo | null = null;

  async initialize(config: RevenueCatConfig) {
    const startTime = diagnosticLogger.logMethodStart('Purchases.initialize', {
      apiKey: config.apiKey?.substring(0, 10) + '...',
      appUserId: config.appUserId,
      platform: Capacitor.getPlatform(),
      buildInfo: BUILD_INFO
    });

    if (this.isInitialized) {
      console.log('[RevenueCat] ✅ Already initialized');
      await iapLogger.init({
        status: 'already_initialized',
        platform: Capacitor.getPlatform(),
        buildInfo: BUILD_INFO
      });
      diagnosticLogger.logMethodSuccess('Purchases.initialize', startTime, { alreadyInitialized: true });
      return;
    }

    // Pre-init checks
    await iapLogger.init({
      step: 'pre_init_checks',
      platform: Capacitor.getPlatform(),
      isNativePlatform: Capacitor.isNativePlatform(),
      apiKeyPresent: !!config.apiKey && !config.apiKey.includes('YOUR_'),
      apiKeyPrefix: config.apiKey?.substring(0, 10),
      buildInfo: BUILD_INFO
    });

    if (!Capacitor.isNativePlatform()) {
      console.log('[RevenueCat] 🌐 Not on native platform, skipping initialization');
      await iapLogger.init({
        status: 'skipped_not_native',
        platform: Capacitor.getPlatform()
      });
      diagnosticLogger.logMethodSuccess('Purchases.initialize', startTime, { skipped: 'not_native' });
      return;
    }

    try {
      console.log('[RevenueCat] 🚀 Initializing SDK...', {
        apiKey: config.apiKey?.substring(0, 10) + '...',
        appUserId: config.appUserId,
        platform: Capacitor.getPlatform()
      });

      if (!config.apiKey || config.apiKey.includes('YOUR_')) {
        const error = new Error('❌ Invalid RevenueCat API key. Please add your API key in SubscriptionContext.tsx');
        const classification = diagnosticLogger.classifyError(error);
        await iapLogger.purchaseError({
          error: error.message,
          classification,
          step: 'init_validation'
        });
        throw error;
      }

      // Step 1: Set log level
      const logLevelStart = diagnosticLogger.logMethodStart('Purchases.setLogLevel');
      await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
      diagnosticLogger.logMethodSuccess('Purchases.setLogLevel', logLevelStart);
      console.log('[RevenueCat] 📝 Log level set to DEBUG');
      await iapLogger.init({ step: 'log_level_set', logLevel: 'DEBUG' });

      // Step 2: Configure SDK
      const configureStart = diagnosticLogger.logMethodStart('Purchases.configure', {
        apiKey: config.apiKey?.substring(0, 10) + '...',
        appUserID: config.appUserId
      });
      await Purchases.configure({
        apiKey: config.apiKey,
        appUserID: config.appUserId,
      });
      diagnosticLogger.logMethodSuccess('Purchases.configure', configureStart);
      console.log('[RevenueCat] ⚙️ SDK configured');
      await iapLogger.init({ step: 'configure_success' });

      // Step 3: Get initial customer info
      const customerInfoStart = diagnosticLogger.logMethodStart('Purchases.getCustomerInfo');
      const info = await Purchases.getCustomerInfo();
      this.customerInfo = info.customerInfo;
      diagnosticLogger.logMethodSuccess('Purchases.getCustomerInfo', customerInfoStart, {
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {}).length
      });
      
      console.log('[RevenueCat] ✅ SDK initialized successfully');
      console.log('[RevenueCat] 📊 Initial customer info:', {
        originalAppUserId: this.customerInfo?.originalAppUserId,
        activeSubscriptions: Object.keys(this.customerInfo?.entitlements.active || {}).length,
        entitlements: Object.keys(this.customerInfo?.entitlements.active || {})
      });
      
      await iapLogger.init({
        step: 'init_complete',
        originalAppUserId: this.customerInfo?.originalAppUserId,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {}),
        entitlementCount: Object.keys(this.customerInfo?.entitlements.active || {}).length
      });

      this.isInitialized = true;

      // Sync with Supabase if we have active purchases
      if (this.customerInfo && Object.keys(this.customerInfo.entitlements.active).length > 0) {
        await this.syncWithSupabase(this.customerInfo);
      }

      diagnosticLogger.logMethodSuccess('Purchases.initialize', startTime, {
        initialized: true,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {}).length
      });
    } catch (error: any) {
      console.error('[RevenueCat] ❌ Initialization failed:', error);
      const classification = diagnosticLogger.classifyError(error);
      diagnosticLogger.logMethodError('Purchases.initialize', startTime, error);
      
      await iapLogger.purchaseError({
        error: error.message,
        classification,
        step: 'initialization',
        buildInfo: BUILD_INFO
      });
      
      throw error;
    }
  }

  async loadOfferings(): Promise<PurchasesOfferings | null> {
    const startTime = diagnosticLogger.logMethodStart('Purchases.getOfferings');

    try {
      if (!this.isInitialized) {
        const error = new Error('RevenueCat is not initialized. Please ensure it is initialized before loading offerings.');
        diagnosticLogger.logMethodError('Purchases.getOfferings', startTime, error);
        throw error;
      }

      console.log('[RevenueCat] 📦 Loading offerings...');
      try {
        await iapLogger.productLoad({ step: 'load_start' });
      } catch (e) {
        console.error('[RC-Enhanced] iapLogger.productLoad failed:', e);
      }
      
      // Wrap with 15-second timeout
      const result = await withTimeout(
        Purchases.getOfferings(),
        15000,
        'Loading offerings timed out after 15 seconds. Please check your RevenueCat dashboard configuration.'
      );
      
      const loadTime = Date.now() - startTime;
      console.log(`[RevenueCat] ⏱️ Offerings loaded in ${loadTime}ms`);
      
      this.offerings = result as any;
      
      if (!this.offerings?.current) {
        console.warn('[RevenueCat] ⚠️ No current offering available. Check RevenueCat dashboard configuration.');
        console.warn('[RevenueCat] 💡 Ensure you have:');
        console.warn('  1. Created an offering named "default" (or set a different current offering)');
        console.warn('  2. Added packages ($rc_monthly, $rc_annual) to the offering');
        console.warn('  3. Linked iOS products (pro_monthly, pro_annual) to the packages');
        
        try {
          await iapLogger.productLoad({
            step: 'load_complete',
            status: 'no_current_offering',
            duration: loadTime
          });
        } catch (e) {
          console.error('[RC-Enhanced] iapLogger.productLoad failed:', e);
        }
        
        diagnosticLogger.logMethodSuccess('Purchases.getOfferings', startTime, { noCurrentOffering: true });
        return null;
      }

      const packages = this.offerings.current.availablePackages || [];
      console.log('[RevenueCat] ✅ Offerings loaded:', {
        current: this.offerings.current.identifier,
        packages: packages.length,
        packageDetails: packages.map((p: any) => ({
          identifier: p.identifier,
          product: p.product?.identifier,
          price: p.product?.priceString
        }))
      });

      try {
        await iapLogger.productLoad({
          step: 'load_complete',
          status: 'success',
          duration: loadTime,
          offeringId: this.offerings.current.identifier,
          packageCount: packages.length
        });
      } catch (e) {
        console.error('[RC-Enhanced] iapLogger.productLoad failed:', e);
      }

      diagnosticLogger.logMethodSuccess('Purchases.getOfferings', startTime, {
        offeringId: this.offerings.current.identifier,
        packageCount: packages.length
      });

      return this.offerings;
    } catch (error: any) {
      console.error('[RevenueCat] ❌ Failed to load offerings:', error);
      const classification = diagnosticLogger.classifyError(error);
      diagnosticLogger.logMethodError('Purchases.getOfferings', startTime, error);
      
      await iapLogger.purchaseError({
        error: error.message,
        classification,
        step: 'load_offerings'
      });
      
      throw error;
    }
  }

  async getOfferings(): Promise<PurchasesOfferings | null> {
    if (!this.isInitialized) {
      console.error('[RevenueCat] ❌ Cannot get offerings: SDK not initialized');
      throw new Error('RevenueCat is not initialized');
    }
    
    if (!this.offerings) {
      return await this.loadOfferings();
    }
    return this.offerings;
  }

  getInitializationStatus(): boolean {
    return this.isInitialized;
  }

  async purchasePackage(packageToPurchase: any): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: any }> {
    const startTime = diagnosticLogger.logMethodStart('Purchases.purchasePackage', {
      package: packageToPurchase.identifier,
      product: packageToPurchase.product?.identifier
    });

    try {
      console.log('[RevenueCat] 💳 Starting purchase:', {
        package: packageToPurchase.identifier,
        product: packageToPurchase.product?.identifier
      });
      
      await iapLogger.purchaseStart({
        package: packageToPurchase.identifier,
        product: packageToPurchase.product?.identifier
      });
      
      const result = await Purchases.purchasePackage({ aPackage: packageToPurchase });
      this.customerInfo = result.customerInfo;
      
      console.log('[RevenueCat] ✅ Purchase successful:', {
        originalAppUserId: this.customerInfo?.originalAppUserId,
        activeSubscriptions: Object.keys(this.customerInfo?.entitlements.active || {}),
        entitlements: Object.keys(this.customerInfo?.entitlements.active || {})
      });
      
      await iapLogger.purchaseApproved({
        originalAppUserId: this.customerInfo?.originalAppUserId,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {})
      });
      
      // Sync with Supabase
      await this.syncWithSupabase(result.customerInfo);
      console.log('[RevenueCat] 💾 Purchase synced to Supabase');
      
      await iapLogger.purchaseVerified({
        synced: true,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {})
      });
      
      diagnosticLogger.logMethodSuccess('Purchases.purchasePackage', startTime, {
        success: true,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {}).length
      });
      
      return { success: true, customerInfo: result.customerInfo };
    } catch (error: any) {
      console.error('[RevenueCat] ❌ Purchase failed:', {
        code: error.code,
        message: error.message,
        userCancelled: error.userCancelled
      });
      
      const classification = diagnosticLogger.classifyError(error);
      diagnosticLogger.logMethodError('Purchases.purchasePackage', startTime, error);
      
      if (error.userCancelled) {
        console.log('[RevenueCat] ℹ️ User cancelled the purchase');
        await iapLogger.purchaseCancelled({
          package: packageToPurchase.identifier
        });
      } else {
        await iapLogger.purchaseError({
          error: error.message,
          classification,
          package: packageToPurchase.identifier
        });
      }
      
      return { success: false, error };
    }
  }

  async restorePurchases(): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: any }> {
    const startTime = diagnosticLogger.logMethodStart('Purchases.restorePurchases');

    try {
      console.log('[RevenueCat] 🔄 Restoring purchases...');
      await iapLogger.restoreStart({});
      
      const result = await Purchases.restorePurchases();
      this.customerInfo = result.customerInfo;
      
      const hasActiveContent = Object.keys(this.customerInfo?.entitlements.active || {}).length > 0;
      
      console.log('[RevenueCat] ✅ Restore complete:', {
        originalAppUserId: this.customerInfo?.originalAppUserId,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {}),
        hasActiveContent
      });

      if (!hasActiveContent) {
        console.log('[RevenueCat] ℹ️ No active purchases found to restore');
      }
      
      // Sync with Supabase
      await this.syncWithSupabase(result.customerInfo);
      console.log('[RevenueCat] 💾 Restored purchases synced to Supabase');
      
      await iapLogger.restoreComplete({
        hasActiveContent,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {})
      });
      
      diagnosticLogger.logMethodSuccess('Purchases.restorePurchases', startTime, {
        hasActiveContent,
        activeEntitlements: Object.keys(this.customerInfo?.entitlements.active || {}).length
      });
      
      return { success: true, customerInfo: result.customerInfo };
    } catch (error: any) {
      console.error('[RevenueCat] ❌ Restore failed:', error);
      const classification = diagnosticLogger.classifyError(error);
      diagnosticLogger.logMethodError('Purchases.restorePurchases', startTime, error);
      
      await iapLogger.purchaseError({
        error: error.message,
        classification,
        step: 'restore'
      });
      
      return { success: false, error };
    }
  }

  async getCustomerInfo(): Promise<CustomerInfo | null> {
    const startTime = diagnosticLogger.logMethodStart('Purchases.getCustomerInfo');
    
    try {
      const result = await Purchases.getCustomerInfo();
      this.customerInfo = result.customerInfo;
      diagnosticLogger.logMethodSuccess('Purchases.getCustomerInfo', startTime);
      return result.customerInfo;
    } catch (error: any) {
      console.error('❌ Failed to get customer info:', error);
      diagnosticLogger.logMethodError('Purchases.getCustomerInfo', startTime, error);
      return null;
    }
  }

  hasActiveEntitlement(entitlementId: string = 'pro'): boolean {
    if (!this.customerInfo) return false;
    
    const entitlements = this.customerInfo.entitlements.active;
    return entitlementId in entitlements;
  }

  getActiveSubscriptions(): any[] {
    if (!this.customerInfo) return [];
    
    const active = this.customerInfo.entitlements.active;
    return Object.values(active);
  }

  async syncWithSupabase(customerInfo: CustomerInfo) {
    const startTime = diagnosticLogger.logMethodStart('syncWithSupabase');

    try {
      console.log('[RevenueCat] 💾 Syncing with Supabase...');
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.warn('[RevenueCat] ⚠️ No authenticated user, skipping Supabase sync');
        diagnosticLogger.logMethodSuccess('syncWithSupabase', startTime, { skipped: 'no_user' });
        return;
      }

      const activeEntitlements = Object.values(customerInfo.entitlements.active);
      
      if (activeEntitlements.length === 0) {
        console.log('[RevenueCat] ℹ️ No active entitlements to sync');
        diagnosticLogger.logMethodSuccess('syncWithSupabase', startTime, { skipped: 'no_entitlements' });
        return;
      }

      console.log(`[RevenueCat] 🔄 Syncing ${activeEntitlements.length} entitlement(s)...`);
      
      for (const entitlement of activeEntitlements) {
        const purchase = {
          user_id: user.id,
          platform: Capacitor.getPlatform(),
          product_id: entitlement.productIdentifier,
          transaction_id: entitlement.latestPurchaseDate || new Date().toISOString(),
          purchase_date: entitlement.latestPurchaseDate || new Date().toISOString(),
          expiration_date: entitlement.expirationDate,
          is_active: true,
          revenuecat_app_user_id: customerInfo.originalAppUserId,
          store: entitlement.store,
          period_type: entitlement.periodType,
          verification_status: 'verified',
          verification_data: {
            entitlement: entitlement,
            synced_at: new Date().toISOString(),
            will_renew: entitlement.willRenew,
            build_info: BUILD_INFO
          }
        };

        console.log('[RevenueCat] 💾 Upserting purchase:', {
          product_id: entitlement.productIdentifier,
          user_id: user.id.substring(0, 8) + '...',
          is_active: true,
          expiration_date: entitlement.expirationDate
        });

        const { error } = await supabase
          .from('native_purchases')
          .upsert([purchase] as any, {
            onConflict: 'transaction_id'
          });

        if (error) {
          console.error('[RevenueCat] ❌ Failed to sync purchase to Supabase:', error);
        } else {
          console.log('[RevenueCat] ✅ Purchase synced successfully:', entitlement.productIdentifier);
        }
      }
      
      console.log('[RevenueCat] ✅ Supabase sync complete');
      diagnosticLogger.logMethodSuccess('syncWithSupabase', startTime, {
        syncedCount: activeEntitlements.length
      });
    } catch (error: any) {
      console.error('[RevenueCat] ❌ Supabase sync error:', error);
      diagnosticLogger.logMethodError('syncWithSupabase', startTime, error);
    }
  }

  async logOut() {
    const startTime = diagnosticLogger.logMethodStart('Purchases.logOut');
    try {
      const result = await Purchases.logOut();
      this.customerInfo = result.customerInfo;
      console.log('✅ Logged out of RevenueCat');
      diagnosticLogger.logMethodSuccess('Purchases.logOut', startTime);
      return result;
    } catch (error: any) {
      console.error('❌ RevenueCat logout failed:', error);
      diagnosticLogger.logMethodError('Purchases.logOut', startTime, error);
      throw error;
    }
  }

  isNativePlatform(): boolean {
    return Capacitor.isNativePlatform();
  }
}

export const revenueCatServiceEnhanced = new RevenueCatServiceEnhanced();
