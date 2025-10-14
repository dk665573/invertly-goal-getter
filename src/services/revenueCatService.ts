import { Purchases, LOG_LEVEL, PurchasesOfferings, CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';

interface RevenueCatConfig {
  apiKey: string;
  appUserId?: string;
}

class RevenueCatService {
  private isInitialized = false;
  private offerings: PurchasesOfferings | null = null;
  private customerInfo: CustomerInfo | null = null;

  async initialize(config: RevenueCatConfig) {
    if (this.isInitialized) {
      console.log('✅ RevenueCat already initialized');
      return;
    }

    if (!Capacitor.isNativePlatform()) {
      console.log('⚠️ RevenueCat only works on native platforms');
      return;
    }

    try {
      console.log('🚀 Initializing RevenueCat...');
      
      // Configure RevenueCat
      await Purchases.configure({
        apiKey: config.apiKey,
        appUserID: config.appUserId,
      });

      // Set log level for debugging
      await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });

      // Get initial customer info
      const info = await Purchases.getCustomerInfo();
      this.customerInfo = info.customerInfo;
      
      console.log('✅ RevenueCat initialized successfully');
      console.log('📊 Customer Info:', this.customerInfo);
      
      this.isInitialized = true;
    } catch (error) {
      console.error('❌ RevenueCat initialization failed:', error);
      throw error;
    }
  }

  async loadOfferings(): Promise<PurchasesOfferings | null> {
    try {
      console.log('📦 Loading RevenueCat offerings...');
      const result = await Purchases.getOfferings();
      this.offerings = result as any;
      
      console.log('✅ Offerings loaded:', this.offerings);
      return this.offerings;
    } catch (error) {
      console.error('❌ Failed to load offerings:', error);
      return null;
    }
  }

  async getOfferings(): Promise<PurchasesOfferings | null> {
    if (!this.offerings) {
      return await this.loadOfferings();
    }
    return this.offerings;
  }

  async purchasePackage(packageToPurchase: any): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: any }> {
    try {
      console.log('🛒 Purchasing package:', packageToPurchase);
      
      const result = await Purchases.purchasePackage({ aPackage: packageToPurchase });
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
      console.log('🔄 Restoring purchases...');
      
      const result = await Purchases.restorePurchases();
      this.customerInfo = result.customerInfo;
      
      console.log('✅ Purchases restored');
      console.log('📊 Customer Info:', this.customerInfo);
      
      // Sync with Supabase
      await this.syncWithSupabase(result.customerInfo);
      
      return { success: true, customerInfo: result.customerInfo };
    } catch (error) {
      console.error('❌ Restore failed:', error);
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
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const activeEntitlements = Object.values(customerInfo.entitlements.active);
      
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
            synced_at: new Date().toISOString()
          }
        };

        const { error } = await supabase
          .from('native_purchases')
          .upsert([purchase] as any, {
            onConflict: 'transaction_id'
          });

        if (error) {
          console.error('❌ Failed to sync purchase to Supabase:', error);
        } else {
          console.log('✅ Purchase synced to Supabase');
        }
      }
    } catch (error) {
      console.error('❌ Error syncing with Supabase:', error);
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
