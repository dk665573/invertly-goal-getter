import { isNativePlatform, getPlatform } from './platformDetection';
import { getTestModeConfig } from './testModeConfig';
import { supabase } from '@/integrations/supabase/client';
import { iapLogger } from './iapLogger';

// Conditionally import Cordova plugins only when available
let InAppPurchase2: any = null;

// Wait for Cordova deviceready before using plugins (prevents early mock fallback)
const waitForDeviceReady = (timeout = 10000): Promise<void> => {
  return new Promise((resolve) => {
    try {
      if (!isNativePlatform()) {
        console.log('🌐 Web platform - skipping deviceready');
        return resolve();
      }
      
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        document.removeEventListener('deviceready', done as any);
        console.log('📱 deviceready detected');
        resolve();
      };
      
      // Check if Cordova is already available
      if ((window as any).cordova) {
        console.log('📱 Cordova already available');
        setTimeout(done, 100);
        return;
      }
      
      console.log('⏳ Waiting for deviceready event...');
      document.addEventListener('deviceready', done as any, false);
      
      // Timeout fallback
      setTimeout(() => {
        if (!settled) {
          console.warn('⌛ deviceready timeout after ' + timeout + 'ms, continuing');
          done();
        }
      }, timeout);
    } catch (error) {
      console.error('❌ Error in waitForDeviceReady:', error);
      resolve();
    }
  });
};

// Dynamically import Cordova plugins only in native environment
const importCordovaPlugins = async () => {
  try {
    // Early return for web environments - never attempt plugin import
    if (!isNativePlatform()) {
      console.log('🌐 Web platform - skipping all plugin imports');
      return;
    }
    
    // Enhanced Cordova plugin detection with fallbacks
    let hasCordova = !!(window as any).cordova;
    
    // If cordova not detected, try to load it
    if (!hasCordova) {
      console.log('🔄 [IAP] Cordova not detected, attempting enhanced detection...');
      
      // Try multiple detection methods
      hasCordova = !!(window as any).cordova || 
                   !!(window as any).PhoneGap || 
                   !!(document.URL.indexOf('http://') === -1 && document.URL.indexOf('https://') === -1);
      
      // Wait a bit and try again
      await new Promise(resolve => setTimeout(resolve, 100));
      hasCordova = hasCordova || !!(window as any).cordova;
    }
    
    console.log('🔌 [IAP] Plugin detection:', {
      hasCapacitor: !!(window as any).Capacitor,
      hasCordova,
      isNativePlatform: isNativePlatform(),
      userAgent: navigator.userAgent
    });

    // Skip if this is clearly a web environment (not native at all)
    if (!hasCordova && !(window as any).Capacitor) {
      console.log('🌐 Web platform - skipping plugin import');
      return;
    }

    // Check if global CdvPurchase is available first (faster)
    if ((window as any).CdvPurchase) {
      InAppPurchase2 = (window as any).CdvPurchase;
      console.log('✅ Using global CdvPurchase');
      return;
    }

    // Import and initialize Cordova plugin with enhanced error handling and retries
    let importError;
    
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`🔄 [IAP] Importing Cordova plugin (attempt ${attempt}/3)...`);
        const cordovaModule = await import('@awesome-cordova-plugins/in-app-purchase-2');
        InAppPurchase2 = cordovaModule.InAppPurchase2;
        console.log('✅ [IAP] Cordova plugin imported successfully');
        return;
      } catch (error) {
        importError = error;
        console.error(`❌ [IAP] Import attempt ${attempt} failed:`, error);
        if (attempt < 3) {
          await new Promise(resolve => setTimeout(resolve, 500 * attempt));
        }
      }
    }

    // Final fallback to global plugin after all import attempts failed
    console.warn('⚠️ All import attempts failed, checking for global plugin:', importError);
    
    if ((window as any).CdvPurchase) {
      InAppPurchase2 = (window as any).CdvPurchase;
      console.log('✅ Using global CdvPurchase fallback after failed imports');
    } else {
      console.error('❌ [IAP] All attempts failed - neither wrapper nor global plugin available');
      throw new Error(`Cordova IAP plugin not available after 3 attempts: ${importError?.message}`);
    }
  } catch (error) {
    console.error('❌ Failed to import Cordova plugins:', error);
    throw error;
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

  // Product IDs - these must match App Store Connect / Google Play Console exactly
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
    
    // Log initialization attempt
    await iapLogger.init({
      isTestMode: testConfig.isTestMode,
      isNativePlatform: isNative,
      platform: getPlatform(),
      hasCapacitor: !!(window as any).Capacitor,
      hasCordova: !!(window as any).cordova
    });
    
    if (this.isInitialized) {
      console.log('✅ Purchase service already initialized');
      return;
    }

    if (!isNative) {
      // Web environment only - use mock implementation
      console.log('🧪 Using mock native purchases (web environment)');
      await iapLogger.testMode({
        reason: 'web_environment',
        testConfig
      });
      this.isInitialized = true;
      return;
    }
    
    // Native environment: ensure Cordova is ready before loading plugins
    await waitForDeviceReady();
    
    // Try to import Cordova plugins (only for native platforms)
    await importCordovaPlugins();
    
    // Native apps should always use real IAP (sandbox or production)

    if (!InAppPurchase2) {
      const debugInfo = {
        cordovaExists: !!(window as any).cordova,
        cdvPurchaseExists: !!(window as any).CdvPurchase,
        storeExists: !!(window as any).store,
        pluginsLoaded: Object.keys((window as any).cordova?.plugins || {}),
        isNative: isNativePlatform()
      };
      
      console.error('❌ CRITICAL: Cordova IAP2 not available after deviceready.');
      console.error('Debug info:', debugInfo);
      
      await iapLogger.nativeNotAvailable({
        error: 'cordova_iap2_not_available',
        debugInfo
      });
      
      throw new Error('Cordova purchase plugin not available - check plugin installation');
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

      // Fetch product and ownership info from the store (required)
      InAppPurchase2.refresh();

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
    
    // Enable debug logging as recommended
    InAppPurchase2.verbosity = InAppPurchase2.DEBUG;
    
    // Set up validator for server-side verification
    InAppPurchase2.validator = async (url: string, callback: any) => {
      console.log('🔐 [IAP] Validator called for:', url);
      await iapLogger.validatorCall({
        url,
        lastOrderedProductId: this.lastOrderedProductId
      });
      
      try {
        const result = await this.callServerValidator(url);
        await iapLogger.validatorResponse({
          success: result.ok,
          result
        });
        callback(result);
      } catch (error) {
        console.error('❌ [IAP] Validator error:', error);
        await iapLogger.validatorResponse({
          success: false,
          error: error instanceof Error ? error.message : String(error)
        });
        callback({ ok: false, error: error.message });
      }
    };

    // Enhanced error logging
    InAppPurchase2.error((error: any) => {
      console.error('[IAP ERROR]', error.code, error.message);
    });

    // Log all product state changes
    InAppPurchase2.when('product').updated((product: any) => {
      console.log('[IAP]', product.id, 'state:', product.state);
    });

    // 1) APPROVED: Apple approved, now verify with our server
    InAppPurchase2.when('product').approved(async (product: any) => {
      console.log('[IAP] approved', product.id);
      await iapLogger.purchaseApproved({
        productId: product.id,
        state: product.state,
        transaction: product.transaction
      });
      // CRITICAL: Call verify() to trigger server validation
      product.verify();
    });

    // 2) VERIFIED: Server said OK, now finish transaction and unlock
    InAppPurchase2.when('product').verified(async (product: any) => {
      console.log('[IAP] verified', product.id);
      
      try {
        // Determine plan type
        const planType = product.id === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
        
        await iapLogger.purchaseVerified({
          productId: product.id,
          planType,
          state: product.state,
          transaction: product.transaction
        });
        
        // 1) Finish the transaction first (Apple guideline)
        product.finish();
        console.log('[IAP] transaction finished for', product.id);
        
        // 2) Persist verified purchase to database
        await this.storePurchaseToDatabase(product, planType);
        
        // 3) Finally unlock premium features
        this.updateEntitlement(true, planType);
        
        console.log('✅ [IAP] Purchase completed, verified, and finished:', {
          productId: product.id,
          planType
        });
      } catch (error) {
        console.error('❌ [IAP] Error in verified handler:', error);
        await iapLogger.purchaseError({
          productId: product.id,
          error: error instanceof Error ? error.message : String(error),
          phase: 'verified_handler'
        });
      }
    });

    // 3) OWNED: For restore purchases - unlock if already owned
    InAppPurchase2.when('product').owned((product: any) => {
      console.log('[IAP] owned', product.id);
      const planType = product.id === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
      this.updateEntitlement(true, planType);
    });

    // Handle purchase errors
    InAppPurchase2.when('product').error(async (error: any) => {
      console.error('[IAP] Product error:', error);
      await iapLogger.purchaseError({
        error: error.message || String(error),
        code: error.code,
        phase: 'product_error'
      });
    });

    // Handle cancelled purchases
    InAppPurchase2.when('product').cancelled(async (product: any) => {
      console.log('[IAP] Purchase cancelled:', product.id);
      await iapLogger.purchaseCancelled({
        productId: product.id,
        state: product.state
      });
    });
  }

  private async loadProducts(): Promise<void> {
    if (!InAppPurchase2) {
      console.warn('❌ InAppPurchase2 not available - products cannot be loaded');
      await iapLogger.productLoad({ 
        success: false, 
        error: 'InAppPurchase2 not available' 
      });
      this.products = [];
      return;
    }

    try {
      console.log('🔄 [IAP] Starting product loading from App Store...');
      await iapLogger.productLoad({ 
        stage: 'starting',
        productIds: [this.MONTHLY_PRODUCT_ID, this.ANNUAL_PRODUCT_ID]
      });
      
      // Wait for store to be ready before loading products
      console.log('⏳ [IAP] Waiting for store ready...');
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          console.error('❌ [IAP] Store ready timeout after 10s');
          reject(new Error('Store ready timeout after 10 seconds'));
        }, 10000);
        
        InAppPurchase2.ready(() => {
          clearTimeout(timeout);
          console.log('✅ [IAP] Store is ready, requesting products...');
          resolve();
        });
      });

      await iapLogger.productLoad({ stage: 'store_ready' });

      // Request products from the store
      console.log('🔍 [IAP] Requesting products from App Store:', {
        monthly_id: this.MONTHLY_PRODUCT_ID,
        annual_id: this.ANNUAL_PRODUCT_ID
      });
      
      const monthlyProduct = InAppPurchase2.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = InAppPurchase2.get(this.ANNUAL_PRODUCT_ID);

      console.log('🔍 [IAP] Raw products received from App Store:', {
        monthlyProduct: {
          exists: !!monthlyProduct,
          valid: monthlyProduct?.valid,
          state: monthlyProduct?.state,
          title: monthlyProduct?.title,
          price: monthlyProduct?.price,
          error: monthlyProduct?.error
        },
        annualProduct: {
          exists: !!annualProduct,
          valid: annualProduct?.valid,
          state: annualProduct?.state,
          title: annualProduct?.title,
          price: annualProduct?.price,
          error: annualProduct?.error
        }
      });

      await iapLogger.productLoad({
        stage: 'products_received',
        monthlyExists: !!monthlyProduct,
        monthlyValid: monthlyProduct?.valid,
        monthlyState: monthlyProduct?.state,
        annualExists: !!annualProduct,
        annualValid: annualProduct?.valid,
        annualState: annualProduct?.state,
        rawProducts: {
          monthly: monthlyProduct,
          annual: annualProduct
        }
      });

      // Check if products are valid
      if (!monthlyProduct?.valid || !annualProduct?.valid) {
        const detailedError = {
          monthly: {
            exists: !!monthlyProduct,
            valid: monthlyProduct?.valid,
            state: monthlyProduct?.state,
            error: monthlyProduct?.error
          },
          annual: {
            exists: !!annualProduct,
            valid: annualProduct?.valid,
            state: annualProduct?.state,
            error: annualProduct?.error
          }
        };
        
        const errorMsg = `Products invalid from App Store Connect. Monthly valid: ${monthlyProduct?.valid}, Annual valid: ${annualProduct?.valid}`;
        console.error('❌ [IAP] Product validation failed:', detailedError);
        
        await iapLogger.productLoad({
          success: false,
          error: errorMsg,
          details: detailedError
        });
        
        throw new Error(errorMsg);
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
      
      await iapLogger.productLoad({
        success: true,
        productsCount: this.products.length,
        monthlyValid: monthlyProduct?.valid,
        annualValid: annualProduct?.valid,
        products: this.products.map(p => ({
          id: p.identifier,
          price: p.priceString,
          valid: true
        }))
      });
    } catch (error) {
      console.error('❌ Critical: Failed to load products from App Store:', error);
      
      await iapLogger.productLoad({
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
      
      this.products = [];
      throw error; // Don't fallback to mock prices that don't match App Store Connect
    }
  }

  async getProducts(): Promise<NativeProduct[]> {
    if (!isNativePlatform() || !InAppPurchase2) {
      // Return test products for web environment only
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

    if (this.products.length === 0) {
      console.warn('⚠️ No products available from App Store. Not showing fallback prices on native.');
      return [];
    }

    return this.products;
  }

  async purchaseProduct(productIdentifier: string): Promise<any> {
    // Store the product ID for validator reference
    this.lastOrderedProductId = productIdentifier;
    const testConfig = getTestModeConfig();
    
    console.log('🛒 Purchase Request:', {
      productId: productIdentifier,
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      hasInAppPurchase2: !!InAppPurchase2,
      platform: testConfig.platform
    });
    
    await iapLogger.purchaseStart({
      productId: productIdentifier,
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      hasInAppPurchase2: !!InAppPurchase2,
      platform: testConfig.platform
    });
    
    if (!isNativePlatform() || !InAppPurchase2) {
      // Mock purchase for web environment only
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

      // Simple purchase initiation - let event handlers manage the flow
      console.log('🛒 [IAP] Ordering product:', productIdentifier, '- Apple Purchase Sheet should appear now');
      console.log('🛒 [IAP] Available methods on InAppPurchase2:', Object.getOwnPropertyNames(InAppPurchase2));
      
      // Critical check before calling order
      if (typeof InAppPurchase2.order !== 'function') {
        throw new Error('InAppPurchase2.order is not available - plugin not properly loaded');
      }
      
      // Call order to show Apple's purchase sheet
      console.log('🛒 [IAP] Calling InAppPurchase2.order() now...');
      const result = InAppPurchase2.order(productIdentifier);
      console.log('🛒 [IAP] Order method called, result:', result);
      
      // Return immediately - the event handlers will manage the complete flow
      return { 
        productId: productIdentifier,
        status: 'initiated',
        message: 'Purchase initiated. Follow the prompts in Apple\'s purchase sheet.'
      };
      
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
    
    await iapLogger.restoreStart({
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      platform: testConfig.platform,
      currentEntitlement: this.entitlement
    });
    
    // Check database first for any stored purchases
    await this.loadFromDatabase();
    
    if (!isNativePlatform() || !InAppPurchase2) {
      // Mock restore for web environment only - use current entitlement state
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
    
    if (!isNativePlatform() || !InAppPurchase2) {
      // Web environment cancellation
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
          platform: getPlatform(),
          product_id: planType,
          receipt_data: JSON.stringify(purchaseData),
          purchase_date: new Date().toISOString(),
          expiration_date: planType === 'pro_annual' 
            ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() 
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          is_active: true,
          is_test: testConfig.isTestMode,
          verification_status: 'verified'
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
        .in('platform', ['ios','android'])
        .eq('verification_status', 'verified')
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

  private lastOrderedProductId: string = '';

  // Server validator function called by cordova-plugin-purchase
  private async callServerValidator(url: string): Promise<any> {
    try {
      console.log('🔐 [IAP] Server validator called with URL:', url);
      
      // Extract receipt data from URL (cordova-plugin-purchase format)
      const urlObj = new URL(url);
      const receiptData = urlObj.searchParams.get('receipt-data') || '';
      let productId = urlObj.searchParams.get('product_id') || '';
      let transactionId = urlObj.searchParams.get('transaction_id') || '';

      // Fallback to tracked product if not in URL
      if (!productId) {
        productId = this.lastOrderedProductId || this.MONTHLY_PRODUCT_ID;
      }

      // Generate transaction ID if not provided
      if (!transactionId) {
        transactionId = `txn_${receiptData.slice(-8)}_${Date.now()}`;
      }

      if (!receiptData) {
        console.error('❌ [IAP] No receipt data in validator URL');
        return { ok: false, error: 'No receipt data provided' };
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token available');
      }

      console.log('🔐 [IAP] Calling verify-ios-receipt function...', { productId, transactionId });
      
      const response = await supabase.functions.invoke('verify-ios-receipt', {
        body: {
          receiptData,
          productId,
          transactionId
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.error) {
        console.error('🔐 [IAP] Server validation failed:', response.error);
        return { ok: false, error: response.error.message };
      }

      const { success, verified, ok } = response.data;
      console.log('🔐 [IAP] Server validation result:', { success, verified, ok });
      
      return { ok: success || verified || ok || false };
    } catch (error) {
      console.error('❌ [IAP] Server validator error:', error);
      return { ok: false, error: error.message };
    }
  }

  constructor() {
    this.loadPersistedEntitlement();
  }
}

export const nativePurchaseService = new NativePurchaseService();