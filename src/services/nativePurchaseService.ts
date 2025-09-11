import { isNativePlatform, getPlatform } from './platformDetection';
import { getTestModeConfig } from './testModeConfig';
import { supabase } from '@/integrations/supabase/client';

// Conditionally import Cordova plugins only when available
let InAppPurchase2: any = null;

// Dynamically import Cordova plugins only in native environment
const importCordovaPlugins = async () => {
  try {
    if (isNativePlatform()) {
      const cordovaModule = await import('@awesome-cordova-plugins/in-app-purchase-2');
      InAppPurchase2 = cordovaModule.InAppPurchase2;
      console.log('✅ Cordova IAP2 loaded successfully');
    } else {
      console.log('🌐 Web platform detected - Cordova plugins not loaded');
    }
  } catch (error) {
    console.log('❌ Cordova plugins not available:', error);
  }
};

export interface NativeProduct {
  identifier: string;
  title: string;
  price: number;
  priceString: string;
  duration: string;
}

export interface Entitlement {
  isPro: boolean;
  source: 'ios' | 'android' | 'web';
  lastChecked: Date;
  currentPlan?: 'pro_monthly' | 'pro_annual';
}

class NativePurchaseService {
  private isInitialized = false;
  private entitlement: Entitlement = {
    isPro: false,
    source: 'web',
    lastChecked: new Date(),
    currentPlan: undefined
  };

  // Product IDs - these need to match your App Store Connect / Google Play Console
  private readonly MONTHLY_PRODUCT_ID = 'pro_monthly';
  private readonly ANNUAL_PRODUCT_ID = 'pro_annual';
  private products: NativeProduct[] = [];

  async initialize(): Promise<void> {
    const testConfig = getTestModeConfig();
    const isNative = isNativePlatform();
    
    console.log('🔄 Initializing Purchase Service:', {
      isTestMode: testConfig.isTestMode,
      isNativePlatform: isNative,
      platform: getPlatform()
    });
    
    if (this.isInitialized) {
      console.log('✅ Purchase service already initialized');
      return;
    }

    // Try to import Cordova plugins
    await importCordovaPlugins();

    if (testConfig.isTestMode || !isNative) {
      // Test mode or web environment - use mock implementation
      console.log('🧪 Using mock native purchases (test mode or web environment)');
      this.isInitialized = true;
      return;
    }

    if (!InAppPurchase2) {
      console.log('❌ Cordova IAP2 not available, falling back to mock');
      this.isInitialized = true;
      return;
    }

    try {
      console.log('🚀 Initializing real Cordova IAP2...');
      
      // Register products with Cordova IAP2
      InAppPurchase2.register([
        { 
          id: this.MONTHLY_PRODUCT_ID, 
          type: InAppPurchase2.PAID_SUBSCRIPTION 
        },
        { 
          id: this.ANNUAL_PRODUCT_ID, 
          type: InAppPurchase2.PAID_SUBSCRIPTION 
        }
      ]);

      // Ready the store
      InAppPurchase2.ready(() => {
        console.log('✅ Cordova IAP2 Store is ready');
      });

      // Set up event handlers
      this.setupEventHandlers();

      // Load product information
      await this.loadProducts();

      this.isInitialized = true;
      console.log('Cordova IAP2 initialized successfully');
      
      // Check existing entitlements on startup
      await this.restorePurchases();
    } catch (error) {
      console.error('Failed to initialize Cordova IAP2:', error);
      throw error;
    }
  }

  private setupEventHandlers(): void {
    if (!InAppPurchase2) return;
    
    // Handle successful purchases
    InAppPurchase2.when('product').approved(async (product: any) => {
      console.log('✅ Purchase approved:', product);
      
      try {
        // CRITICAL: Verify receipt with App Store before finishing transaction
        const isValid = await this.verifyReceipt(product);
        
        if (isValid) {
          // Update entitlement
          const planType = product.id === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
          this.updateEntitlement(true, planType);
          
          // Store purchase data
          await this.storePurchaseToDatabase(product, planType);
          
          // Finish the transaction
          product.finish();
          
          console.log('✅ Purchase completed and verified:', {
            productId: product.id,
            planType
          });
        } else {
          console.error('❌ Receipt verification failed - not finishing transaction');
          // Don't finish transaction if verification fails
        }
      } catch (error) {
        console.error('❌ Error processing purchase:', error);
        // Don't finish transaction on error
      }
    });

    // Handle purchase updates (renewals, etc.)
    InAppPurchase2.when('product').updated((product: any) => {
      console.log('Purchase updated:', product);
      
      if (product.owned && product.valid) {
        const planType = product.id === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
        this.updateEntitlement(true, planType);
      }
    });

    // Handle purchase errors
    InAppPurchase2.when('product').error((error: any) => {
      console.error('Purchase error:', error);
    });

    // Handle cancelled purchases
    InAppPurchase2.when('product').cancelled((product: any) => {
      console.log('Purchase cancelled:', product);
    });
  }

  private async loadProducts(): Promise<void> {
    if (!InAppPurchase2) {
      console.warn('❌ InAppPurchase2 not available - products cannot be loaded');
      this.products = [];
      return;
    }

    try {
      console.log('🔄 Loading products from App Store...');
      
      // Wait for store to be ready before loading products
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Store ready timeout'));
        }, 10000);
        
        InAppPurchase2.ready(() => {
          clearTimeout(timeout);
          console.log('✅ Store is ready, loading products...');
          resolve();
        });
      });

      // Request products from the store
      const monthlyProduct = InAppPurchase2.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = InAppPurchase2.get(this.ANNUAL_PRODUCT_ID);

      console.log('🔍 Raw products from store:', {
        monthly: monthlyProduct,
        annual: annualProduct
      });

      if (!monthlyProduct?.valid || !annualProduct?.valid) {
        throw new Error('Products not loaded or invalid from App Store');
      }

      this.products = [
        {
          identifier: this.MONTHLY_PRODUCT_ID,
          title: monthlyProduct.title || 'Monthly Pro Plan',
          price: monthlyProduct.price || 0,
          priceString: monthlyProduct.price_display || monthlyProduct.priceMicros ? 
            this.formatPrice(monthlyProduct.priceMicros, monthlyProduct.currency) : 
            'Price unavailable',
          duration: 'month'
        },
        {
          identifier: this.ANNUAL_PRODUCT_ID,
          title: annualProduct.title || 'Annual Pro Plan',
          price: annualProduct.price || 0,
          priceString: annualProduct.price_display || annualProduct.priceMicros ? 
            this.formatPrice(annualProduct.priceMicros, annualProduct.currency) : 
            'Price unavailable',
          duration: 'year'
        }
      ];

      console.log('✅ Products loaded successfully:', this.products);
    } catch (error) {
      console.error('❌ Critical: Failed to load products from App Store:', error);
      this.products = [];
      throw error; // Don't fallback to mock prices that don't match App Store Connect
    }
  }

  async getProducts(): Promise<NativeProduct[]> {
    const testConfig = getTestModeConfig();
    
    if (testConfig.isTestMode || !isNativePlatform() || !InAppPurchase2) {
      // Return test products with realistic test prices
      return [
        {
          identifier: this.MONTHLY_PRODUCT_ID,
          title: 'Monthly Pro Plan',
          price: 2.99,
          priceString: '$2.99',
          duration: 'month'
        },
        {
          identifier: this.ANNUAL_PRODUCT_ID,
          title: 'Annual Pro Plan',
          price: 9.99,
          priceString: '$9.99',
          duration: 'year'
        }
      ];
    }

    if (!this.isInitialized) {
      await this.initialize();
    }

    // If no products loaded from App Store, fall back to test products for UI display
    if (this.products.length === 0) {
      console.warn('⚠️ No products available from App Store, falling back to test products for display');
      return [
        {
          identifier: this.MONTHLY_PRODUCT_ID,
          title: 'Monthly Pro Plan',
          price: 2.99,
          priceString: '$2.99',
          duration: 'month'
        },
        {
          identifier: this.ANNUAL_PRODUCT_ID,
          title: 'Annual Pro Plan',
          price: 9.99,
          priceString: '$9.99',
          duration: 'year'
        }
      ];
    }

    return this.products;
  }

  async purchaseProduct(productIdentifier: string): Promise<any> {
    const testConfig = getTestModeConfig();
    
    console.log('🛒 Purchase Request:', {
      productId: productIdentifier,
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      hasInAppPurchase2: !!InAppPurchase2,
      platform: testConfig.platform
    });
    
    if (testConfig.isTestMode || !isNativePlatform() || !InAppPurchase2) {
      // Mock purchase for testing
      console.log('🧪 EXECUTING MOCK PURCHASE:', productIdentifier);
      
      // Simulate purchase delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const result = { 
        receipt: 'mock_receipt_' + Date.now(),
        productId: productIdentifier,
        purchaseTime: new Date().toISOString(),
        testMode: true
      };
      
      if (result.receipt) {
        const planType = productIdentifier === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
        this.updateEntitlement(true, planType);
        
        // Store to database for persistence across sessions
        await this.storePurchaseToDatabase(result, planType);
        
        console.log('✅ Mock purchase successful:', {
          productId: productIdentifier,
          planType,
          result,
          entitlement: this.entitlement
        });
      }
      
      return result;
    }

    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      console.log('🛒 STARTING REAL PURCHASE:', productIdentifier);
      
      // Verify product exists and is valid
      const product = InAppPurchase2.get(productIdentifier);
      
      if (!product) {
        throw new Error(`Product not found in store: ${productIdentifier}. Check App Store Connect configuration.`);
      }

      if (!product.valid) {
        throw new Error(`Product ${productIdentifier} is not valid. Check App Store Connect status.`);
      }

      console.log('📋 Product details before purchase:', {
        id: product.id,
        title: product.title,
        price: product.price,
        valid: product.valid,
        canPurchase: product.canPurchase
      });

      if (!product.canPurchase) {
        throw new Error(`Product ${productIdentifier} cannot be purchased. Check device/account restrictions.`);
      }

      // Initiate the purchase - this should show the App Store purchase sheet
      console.log('🚀 Triggering App Store purchase sheet...');
      
      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          cleanup();
          reject(new Error('Purchase timeout - no response from App Store'));
        }, 60000); // 60 second timeout

        let isResolved = false;

        const cleanup = () => {
          clearTimeout(timeoutId);
          // Remove temporary listeners
          if (InAppPurchase2) {
            InAppPurchase2.off(onError);
            InAppPurchase2.off(onCancelled);
          }
        };

        const resolveOnce = (result: any) => {
          if (!isResolved) {
            isResolved = true;
            cleanup();
            resolve(result);
          }
        };

        const rejectOnce = (error: any) => {
          if (!isResolved) {
            isResolved = true;
            cleanup();
            reject(error);
          }
        };

        // Handle purchase errors
        const onError = (error: any) => {
          console.error('❌ Purchase error:', error);
          rejectOnce(new Error(`Purchase failed: ${error.message || error}`));
        };

        // Handle cancelled purchases
        const onCancelled = (product: any) => {
          if (product.id === productIdentifier) {
            console.log('🚫 Purchase cancelled by user');
            rejectOnce(new Error('Purchase cancelled by user'));
          }
        };

        // CRITICAL: Set up a completion listener that waits for VERIFIED and FINISHED transaction
        const originalUpdateEntitlement = this.updateEntitlement.bind(this);
        const purchaseCompleteListener = (isPro: boolean, currentPlan?: 'pro_monthly' | 'pro_annual') => {
          // Only resolve if this purchase matches the product we're buying
          if (isPro && currentPlan && 
              ((productIdentifier === this.MONTHLY_PRODUCT_ID && currentPlan === 'pro_monthly') ||
               (productIdentifier === this.ANNUAL_PRODUCT_ID && currentPlan === 'pro_annual'))) {
            console.log('✅ Purchase VERIFIED and FINISHED - unlocking premium features');
            resolveOnce({
              productId: productIdentifier,
              status: 'completed',
              verified: true
            });
          }
        };

        // Temporarily override updateEntitlement to catch when purchase completes
        this.updateEntitlement = (isPro: boolean, currentPlan?: 'pro_monthly' | 'pro_annual') => {
          originalUpdateEntitlement(isPro, currentPlan);
          purchaseCompleteListener(isPro, currentPlan);
        };

        // Set up error and cancel listeners
        InAppPurchase2.when(productIdentifier).error(onError);
        InAppPurchase2.when(productIdentifier).cancelled(onCancelled);

        // Restore original updateEntitlement after timeout
        setTimeout(() => {
          this.updateEntitlement = originalUpdateEntitlement;
        }, 65000);

        // NOW initiate the purchase
        InAppPurchase2.order(productIdentifier);
      });
      
    } catch (error) {
      console.error('❌ Failed to initiate purchase:', error);
      throw error;
    }
  }

  async restorePurchases(): Promise<boolean> {
    const testConfig = getTestModeConfig();
    
    console.log('🔄 === RESTORE PURCHASES STARTED ===', {
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      platform: testConfig.platform,
      currentEntitlement: this.entitlement
    });
    
    // Check database first for any stored purchases
    await this.loadFromDatabase();
    
    if (testConfig.isTestMode || !isNativePlatform() || !InAppPurchase2) {
      // Mock restore for testing - use current entitlement state
      const hasActivePurchase = this.entitlement.isPro;
      console.log('🧪 Mock purchases restored from storage, isPro:', hasActivePurchase);
      return hasActivePurchase;
    }

    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Refresh purchases from the store
      InAppPurchase2.refresh();
      
      // Check for owned products
      let hasActivePurchase = false;
      let activePlan: 'pro_monthly' | 'pro_annual' | undefined;

      const monthlyProduct = InAppPurchase2.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = InAppPurchase2.get(this.ANNUAL_PRODUCT_ID);

      if (monthlyProduct?.owned && monthlyProduct?.valid) {
        hasActivePurchase = true;
        activePlan = 'pro_monthly';
      } else if (annualProduct?.owned && annualProduct?.valid) {
        hasActivePurchase = true;
        activePlan = 'pro_annual';
      }

      this.updateEntitlement(hasActivePurchase, activePlan);
      console.log('Purchases restored, isPro:', hasActivePurchase, 'Plan:', activePlan);
      
      return hasActivePurchase;
    } catch (error) {
      console.error('Failed to restore purchases:', error);
      this.updateEntitlement(false);
      return false;
    }
  }

  getEntitlement(): Entitlement {
    return { ...this.entitlement };
  }

  isSubscriptionActive(): boolean {
    return this.entitlement.isPro;
  }

  async cancelSubscription(): Promise<{ success: boolean; message: string }> {
    const testConfig = getTestModeConfig();
    
    if (testConfig.isTestMode || !isNativePlatform() || !InAppPurchase2) {
      // Test mode cancellation
      console.log('🚫 MOCK CANCEL SUBSCRIPTION');
      
      const endOfPeriod = new Date();
      endOfPeriod.setDate(endOfPeriod.getDate() + 30);
      
      this.entitlement = {
        ...this.entitlement,
        isPro: true,
        lastChecked: new Date()
      };
      
      try {
        localStorage.setItem('subscription_canceled', 'true');
        localStorage.setItem('subscription_end_date', endOfPeriod.toISOString());
        localStorage.setItem('entitlement', JSON.stringify(this.entitlement));
      } catch (error) {
        console.warn('Failed to persist cancellation state:', error);
      }
      
      return {
        success: true,
        message: 'Subscription canceled. You\'ll keep access until the end of your billing period.'
      };
    }

    try {
      const platform = getPlatform();
      const instructions = platform === 'ios' 
        ? 'Go to Settings > [Your Name] > Subscriptions on your iOS device to cancel'
        : 'Go to Google Play Store > Menu > Subscriptions on your Android device to cancel';
      
      return {
        success: true,
        message: instructions
      };
    } catch (error) {
      console.error('Failed to cancel subscription:', error);
      throw error;
    }
  }

  isCanceled(): boolean {
    try {
      return localStorage.getItem('subscription_canceled') === 'true';
    } catch {
      return false;
    }
  }

  getCancellationEndDate(): Date | null {
    try {
      const endDate = localStorage.getItem('subscription_end_date');
      return endDate ? new Date(endDate) : null;
    } catch {
      return null;
    }
  }

  private updateEntitlement(isPro: boolean, currentPlan?: 'pro_monthly' | 'pro_annual'): void {
    const previousState = { ...this.entitlement };
    
    this.entitlement = {
      isPro,
      source: getPlatform(),
      lastChecked: new Date(),
      currentPlan: isPro ? currentPlan : undefined
    };
    
    try {
      // Enhanced persistence - store with timestamp but NO artificial expiration
      const persistenceData = {
        ...this.entitlement,
        persistedAt: new Date().toISOString(),
        // REMOVED: expiresAt - subscriptions should persist until platform says otherwise
      };
      
      localStorage.setItem('entitlement', JSON.stringify(persistenceData));
      localStorage.setItem('entitlement_backup', JSON.stringify(this.entitlement));
      
      console.log('💾 Entitlement Persistence:', {
        previous: previousState,
        new: this.entitlement,
        persisted: persistenceData,
        localStorage: !!window.localStorage,
        testMode: getTestModeConfig().isTestMode
      });
    } catch (error) {
      console.warn('❌ Failed to persist entitlement:', error);
    }
  }

  private loadPersistedEntitlement(): void {
    const testConfig = getTestModeConfig();
    
    try {
      const stored = localStorage.getItem('entitlement');
      const backup = localStorage.getItem('entitlement_backup');
      
      console.log('🔍 Loading Persisted Entitlement:', {
        hasStored: !!stored,
        hasBackup: !!backup,
        testMode: testConfig.isTestMode,
        platform: testConfig.platform
      });
      
      if (stored) {
        const parsed = JSON.parse(stored);
        
        // REMOVED 24-hour expiration bug - subscriptions should persist indefinitely
        // Only clear if explicitly canceled or expired by platform APIs
        console.log('✅ Loading stored entitlement without artificial expiration');
        
        this.entitlement = {
          isPro: parsed.isPro || false,
          source: parsed.source || getPlatform(),
          lastChecked: new Date(parsed.lastChecked || Date.now()),
          currentPlan: parsed.currentPlan
        };
        
        console.log('✅ Loaded persisted entitlement:', this.entitlement);
        
        // Handle canceled subscriptions
        if (this.isCanceled()) {
          const endDate = this.getCancellationEndDate();
          if (endDate && new Date() > endDate) {
            console.log('🔄 Canceled subscription expired, resetting...');
            this.updateEntitlement(false);
            localStorage.removeItem('subscription_canceled');
            localStorage.removeItem('subscription_end_date');
          }
        }
      } else if (backup) {
        console.log('🔄 Restoring from backup entitlement...');
        const parsed = JSON.parse(backup);
        this.entitlement = {
          ...parsed,
          lastChecked: new Date(parsed.lastChecked || Date.now())
        };
      }
    } catch (error) {
      console.warn('❌ Failed to load persisted entitlement:', error);
      // Try to recover from backup
      try {
        const backup = localStorage.getItem('entitlement_backup');
        if (backup) {
          const parsed = JSON.parse(backup);
          this.entitlement = { ...parsed, lastChecked: new Date() };
          console.log('🔄 Recovered from backup entitlement');
        }
      } catch (backupError) {
        console.warn('❌ Backup recovery also failed:', backupError);
      }
    }
  }

  private formatPrice(priceMicros: number, currency: string): string {
    const price = priceMicros / 1000000;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD'
    }).format(price);
  }

  // Add database methods for subscription persistence
  private async storePurchaseToDatabase(purchaseData: any, planType: 'pro_monthly' | 'pro_annual'): Promise<void> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        console.warn('No authenticated user for database storage');
        return;
      }

      const testConfig = getTestModeConfig();
      
      console.log('💾 Storing purchase to database:', {
        userId: session.user.id,
        planType,
        platform: testConfig.platform,
        isTest: testConfig.isTestMode
      });

      const { error } = await supabase
        .from('native_purchases')
        .insert({
          user_id: session.user.id,
          platform: testConfig.platform,
          product_id: planType,
          receipt_data: JSON.stringify(purchaseData),
          purchase_date: new Date().toISOString(),
          expiration_date: planType === 'pro_annual' 
            ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() 
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          is_active: true,
          is_test: testConfig.isTestMode
        });

      if (error) {
        console.error('❌ Failed to store purchase to database:', error);
      } else {
        console.log('✅ Purchase stored to database successfully');
      }
    } catch (error) {
      console.error('❌ Database storage error:', error);
    }
  }

  private async loadFromDatabase(): Promise<void> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        console.log('🔍 No authenticated user for database lookup');
        return;
      }

      console.log('🔍 Loading purchases from database for user:', session.user.id);

      const { data: purchases, error } = await supabase
        .from('native_purchases')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('❌ Failed to load purchases from database:', error);
        return;
      }

      if (purchases && purchases.length > 0) {
        const latestPurchase = purchases[0];
        
        // Check if purchase is still valid (not expired)
        const now = new Date();
        const expiration = new Date(latestPurchase.expiration_date);
        
        if (expiration > now) {
          console.log('✅ Found active subscription in database:', {
            productId: latestPurchase.product_id,
            purchaseDate: latestPurchase.purchase_date,
            expirationDate: latestPurchase.expiration_date,
            platform: latestPurchase.platform
          });

          const planType = latestPurchase.product_id as 'pro_monthly' | 'pro_annual';
          this.updateEntitlement(true, planType);
        } else {
          console.log('⚠️ Database subscription expired:', {
            expiration: expiration.toISOString(),
            now: now.toISOString()
          });
          
          // Mark as inactive in database
          await supabase
            .from('native_purchases')
            .update({ is_active: false })
            .eq('id', latestPurchase.id);
        }
      } else {
        console.log('📭 No active purchases found in database');
      }
    } catch (error) {
      console.error('❌ Database lookup error:', error);
    }
  }

  private async verifyReceipt(product: any): Promise<boolean> {
    try {
      console.log('🔍 Verifying receipt with App Store...');
      
      // Get receipt data from the product
      let receiptData: string;
      
      if (product.receipt) {
        receiptData = product.receipt;
      } else if (product.transaction?.appStoreReceipt) {
        receiptData = product.transaction.appStoreReceipt;
      } else {
        // Request receipt from store if not available
        receiptData = await new Promise<string>((resolve, reject) => {
          if (!InAppPurchase2) {
            reject(new Error('Store not available'));
            return;
          }

          InAppPurchase2.applicationUsername = '';
          InAppPurchase2.requestApplicationReceipt(
            (receipt: string) => {
              console.log('📋 Receipt data retrieved successfully');
              resolve(receipt);
            },
            (error: any) => {
              console.error('❌ Failed to get receipt data:', error);
              reject(error);
            }
          );
        });
      }

      if (!receiptData) {
        console.error('❌ No receipt data available for verification');
        return false;
      }

      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        console.error('❌ No authenticated user for receipt verification');
        return false;
      }

      console.log('🔐 Starting server receipt verification:', {
        productId: product.id,
        transactionId: product.transaction?.transactionIdentifier || product.id,
        receiptLength: receiptData.length,
        userId: session.user.id
      });

      // Call the Supabase edge function to verify the receipt
      const { data, error } = await supabase.functions.invoke('verify-ios-receipt', {
        body: {
          receiptData,
          productId: product.id,
          transactionId: product.transaction?.transactionIdentifier || product.id
        }
      });

      if (error) {
        console.error('❌ Receipt verification API error:', error);
        return false;
      }

      if (!data?.success || !data?.verified) {
        console.error('❌ Receipt verification failed:', data);
        return false;
      }

      console.log('✅ Receipt verified successfully:', {
        environment: data.environment,
        expiration: data.expiration_date,
        isActive: data.is_active
      });

      return true;
    } catch (error) {
      console.error('❌ Receipt verification failed:', error);
      return false;
    }
  }

  constructor() {
    this.loadPersistedEntitlement();
  }
}

export const nativePurchaseService = new NativePurchaseService();