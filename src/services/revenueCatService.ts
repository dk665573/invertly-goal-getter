import { Purchases, LOG_LEVEL, PurchasesOfferings, CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';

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

class RevenueCatService {
  private isInitialized = false;
  private offerings: PurchasesOfferings | null = null;
  private customerInfo: CustomerInfo | null = null;

  async initialize(config: RevenueCatConfig) {
    if (this.isInitialized) {
      console.log('[RevenueCat] ✅ Already initialized');
      return;
    }

    if (!Capacitor.isNativePlatform()) {
      console.log('[RevenueCat] 🌐 Not on native platform, skipping initialization');
      return;
    }

    try {
      console.log('[RevenueCat] 🚀 Initializing SDK...', {
        apiKey: config.apiKey?.substring(0, 10) + '...',
        appUserId: config.appUserId,
        platform: Capacitor.getPlatform()
      });

      if (!config.apiKey || config.apiKey.includes('YOUR_')) {
        throw new Error('❌ Invalid RevenueCat API key. Please add your API key in SubscriptionContext.tsx');
      }

      // Set log level FIRST (as per RevenueCat docs)
      await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
      console.log('[RevenueCat] 📝 Log level set to DEBUG');

      // Configure RevenueCat with platform-specific API key
      await Purchases.configure({
        apiKey: config.apiKey,
        appUserID: config.appUserId,
      });
      console.log('[RevenueCat] ⚙️ SDK configured');

      // Get initial customer info
      const info = await Purchases.getCustomerInfo();
      this.customerInfo = info.customerInfo;
      
      console.log('[RevenueCat] ✅ SDK initialized successfully');
      console.log('[RevenueCat] 📊 Initial customer info:', {
        originalAppUserId: this.customerInfo?.originalAppUserId,
        activeSubscriptions: Object.keys(this.customerInfo?.entitlements.active || {}).length,
        entitlements: Object.keys(this.customerInfo?.entitlements.active || {})
      });
      
      this.isInitialized = true;

      // Sync with Supabase if we have active purchases
      if (this.customerInfo && Object.keys(this.customerInfo.entitlements.active).length > 0) {
        await this.syncWithSupabase(this.customerInfo);
      }
    } catch (error) {
      console.error('[RevenueCat] ❌ Initialization failed:', error);
      throw error;
    }
  }

  async loadOfferings(): Promise<PurchasesOfferings | null> {
    try {
      if (!this.isInitialized) {
        throw new Error('RevenueCat is not initialized. Please ensure it is initialized before loading offerings.');
      }

      console.log('[RevenueCat] 📦 Loading offerings...');
      const startTime = Date.now();
      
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

      return this.offerings;
    } catch (error) {
      console.error('[RevenueCat] ❌ Failed to load offerings:', error);
      throw error; // Re-throw to allow caller to handle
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
    try {
      console.log('[RevenueCat] 💳 Starting purchase:', {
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
      
      // Sync with Supabase
      await this.syncWithSupabase(result.customerInfo);
      console.log('[RevenueCat] 💾 Purchase synced to Supabase');
      
      return { success: true, customerInfo: result.customerInfo };
    } catch (error: any) {
      console.error('[RevenueCat] ❌ Purchase failed:', {
        code: error.code,
        message: error.message,
        userCancelled: error.userCancelled
      });
      
      if (error.userCancelled) {
        console.log('[RevenueCat] ℹ️ User cancelled the purchase');
      }
      
      return { success: false, error };
    }
  }

  async purchaseProduct(product: PurchasesStoreProduct): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: any }> {
    try {
      console.log('🛒 Purchasing product:', product);
      
      const result = await Purchases.purchaseStoreProduct({ product });
      this.customerInfo = result.customerInfo;
      
      console.log('✅ Purchase successful!');
      console.log('📊 Updated Customer Info:', this.customerInfo);
      
      // Sync with Supabase
      await this.syncWithSupabase(result.customerInfo);
      
      return { success: true, customerInfo: result.customerInfo };
    } catch (error: any) {
      console.error('❌ Purchase failed:', error);
      
      if (error.userCancelled) {
        console.log('ℹ️ User cancelled the purchase');
      }
      
      return { success: false, error };
    }
  }

  async restorePurchases(): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: any }> {
    try {
      console.log('[RevenueCat] 🔄 Restoring purchases...');
      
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
      
      return { success: true, customerInfo: result.customerInfo };
    } catch (error) {
      console.error('[RevenueCat] ❌ Restore failed:', error);
      return { success: false, error };
    }
  }

  async getCustomerInfo(): Promise<CustomerInfo | null> {
    try {
      const result = await Purchases.getCustomerInfo();
      this.customerInfo = result.customerInfo;
      return result.customerInfo;
    } catch (error) {
      console.error('❌ Failed to get customer info:', error);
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
    try {
      console.log('[RevenueCat] 💾 Syncing with Supabase...');
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.warn('[RevenueCat] ⚠️ No authenticated user, skipping Supabase sync');
        return;
      }

      const activeEntitlements = Object.values(customerInfo.entitlements.active);
      
      if (activeEntitlements.length === 0) {
        console.log('[RevenueCat] ℹ️ No active entitlements to sync');
        return;
      }

      console.log(`[RevenueCat] 🔄 Syncing ${activeEntitlements.length} entitlement(s)...`);
      
      for (const entitlement of activeEntitlements) {
        const purchase = {
          user_id: user.id,
          platform: 'ios', // TODO: Detect platform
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
            will_renew: entitlement.willRenew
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
    } catch (error) {
      console.error('[RevenueCat] ❌ Supabase sync error:', error);
    }
  }

  async logIn(appUserId: string) {
    try {
      const result = await Purchases.logIn({ appUserID: appUserId });
      this.customerInfo = result.customerInfo;
      console.log('✅ Logged in to RevenueCat:', appUserId);
      return result;
    } catch (error) {
      console.error('❌ RevenueCat login failed:', error);
      throw error;
    }
  }

  async logOut() {
    try {
      const result = await Purchases.logOut();
      this.customerInfo = result.customerInfo;
      console.log('✅ Logged out of RevenueCat');
      return result;
    } catch (error) {
      console.error('❌ RevenueCat logout failed:', error);
      throw error;
    }
  }

  isNativePlatform(): boolean {
    return Capacitor.isNativePlatform();
  }
}

export const revenueCatService = new RevenueCatService();
