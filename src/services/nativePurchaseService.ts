import { isNativePlatform, getPlatform } from './platformDetection';
import { getTestModeConfig } from './testModeConfig';
import { supabase } from '@/integrations/supabase/client';
import { iapLogger } from './iapLogger';
import { iapDatabaseLogger } from './iapDatabaseLogger';

// Direct access to cordova-plugin-purchase store
let store: any = null;

// Wait for Cordova deviceready before using plugins - increased timeout
const waitForDeviceReady = (timeout = 30000): Promise<void> => {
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
      
      // Timeout fallback - increased to 30s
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

// Initialize cordova-plugin-purchase v13 correctly
const initializeCordovaStore = async () => {
  try {
    // Early return for web environments
    if (!isNativePlatform()) {
      console.log('🌐 Web platform - skipping store initialization');
      return;
    }
    
    console.log('🔍 [IAP] Comprehensive plugin availability check:', {
      hasCapacitor: !!(window as any).Capacitor,
      hasCordova: !!(window as any).cordova,
      hasStore: !!(window as any).store,
      hasCdvPurchase: !!(window as any).CdvPurchase,
      userAgent: navigator.userAgent,
      platform: getPlatform(),
      bundleId: 'com.invertly.goaltracker'
    });

    // CRITICAL: Wait for store AND its methods to be fully loaded
    const waitForStore = async (maxWaitTime = 15000) => {
      const startTime = Date.now();
      
      while (Date.now() - startTime < maxWaitTime) {
        // Prefer: CdvPurchase.store (v13+) to avoid shadowed window.store
        const cdvPurchase = (window as any).CdvPurchase;
        if (cdvPurchase?.store && typeof cdvPurchase.store.register === 'function') {
          const requiredMethods = ['register', 'ready', 'when', 'get', 'refresh'];
          const hasAllMethods = requiredMethods.every(method => typeof cdvPurchase.store[method] === 'function');
          if (hasAllMethods) {
            console.log('✅ Found fully loaded CdvPurchase.store');
            return cdvPurchase.store;
          }
        }
        
        // Secondary: window.store (legacy shim)
        const windowStore = (window as any).store;
        if (windowStore && typeof windowStore.register === 'function') {
          const requiredMethods = ['register', 'ready', 'when', 'get', 'refresh'];
          const hasAllMethods = requiredMethods.every(method => typeof windowStore[method] === 'function');
          if (hasAllMethods) {
            console.log('✅ Found fully loaded window.store');
            return windowStore;
          } else {
            // Log details to help diagnose shadowed globals
            try {
              const keys = Object.getOwnPropertyNames(windowStore);
              console.warn('⚠️ window.store present but incomplete. Keys:', keys);
            } catch {}
          }
        }
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      // Manual plugin loading attempt if store still not ready
      console.warn('⚠️ Store not ready, attempting manual plugin load...');
      try {
        if ((window as any).cordova && (window as any).cordova.require) {
          const exec = (window as any).cordova.require('cordova/exec');
          if (exec) {
            console.log('📦 Attempting to manually load cordova-plugin-purchase...');
            // This can help trigger lazy-loaded plugins
            exec(() => {}, () => {}, 'CdvPurchase', 'canMakePayments', []);
          }
        }
      } catch (manualError) {
        console.warn('⚠️ Manual plugin load attempt failed:', manualError);
      }
      
      // Final check after manual attempt
      const finalStore = ((window as any).CdvPurchase && (window as any).CdvPurchase.store) || (window as any).store;
      if (finalStore && typeof finalStore.register === 'function') {
        return finalStore;
      }
      
      throw new Error(`Store not available after ${maxWaitTime}ms - ensure cordova-plugin-purchase is installed with 'npx cap sync'`);
    };

    store = await waitForStore();
    console.log('✅ [IAP] Store is available with methods:', Object.getOwnPropertyNames(store));
    return store;
  } catch (error) {
    console.error('❌ Failed to initialize cordova store:', error);
    throw error;
  }
};

export interface NativeProduct {
  identifier: string;
  title: string;
  price: number;
  priceString: string;
  duration: 'month' | 'year';
}

export interface Entitlement {
  isPro: boolean;
  planType?: 'pro_monthly' | 'pro_annual';
  lastChecked: Date;
  currentPlan?: string;
  source?: string;
}

class NativePurchaseService {
  private readonly MONTHLY_PRODUCT_ID = 'pro_monthly';
  private readonly ANNUAL_PRODUCT_ID = 'pro_annual';
  
  private isInitialized = false;
  private products: NativeProduct[] = [];
  private entitlement: Entitlement = {
    isPro: false,
    lastChecked: new Date()
  };
  private deviceFingerprint: string = '';
  private lastNativeStatus: any = null;
  private environmentInfo: any = {};
  private lastOrderedProductId: string | null = null;
  
  // Prevent concurrent purchases to avoid conflicts
  private currentPurchasePromise: Promise<any> | null = null;

  constructor() {
    this.loadPersistedEntitlement();
  }

  getEntitlement(): Entitlement {
    return this.entitlement;
  }

  getLastNativeStatus(): any {
    return this.lastNativeStatus;
  }

  private generateDeviceFingerprint(): string {
    if (this.deviceFingerprint) return this.deviceFingerprint;
    
    const data = [
      navigator.userAgent,
      navigator.language,
      screen.width,
      screen.height,
      new Date().getTimezoneOffset(),
      isNativePlatform() ? 'native' : 'web'
    ].join('|');
    
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    this.deviceFingerprint = Math.abs(hash).toString(36);
    return this.deviceFingerprint;
  }

  private async emitNativeStatus(deviceFingerprint: string): Promise<void> {
    const nativeStatus = {
      cordovaExists: !!(window as any).cordova,
      cdvPurchaseExists: !!(window as any).CdvPurchase,
      storeExists: !!(window as any).store,
      capacitorExists: !!(window as any).Capacitor,
      pluginsLoaded: Object.keys((window as any).cordova?.plugins || {}),
      deviceFingerprint,
      timestamp: new Date().toISOString(),
      platform: getPlatform(),
      bundleId: 'com.invertly.goaltracker'
    };
    
    console.log('📡 Emitting native status:', nativeStatus);
    
    this.lastNativeStatus = nativeStatus;

    await iapLogger.nativeStatus({
      ...nativeStatus,
      deviceFingerprint
    });
  }

  async initialize(): Promise<void> {
    await waitForDeviceReady();
    
    const testConfig = getTestModeConfig();
    const currentUrl = window.location.href;
    const hostname = window.location.hostname;
    const serverUrl = (window as any).Capacitor?.getServerUrl?.() || 'unknown';
    const bundleId = 'com.invertly.goaltracker';
    
    // Enhanced logging for deep probe
    console.log('[bundle]', (window as any).cordova?.platformId, 'id=', bundleId);
    
    const hasRealCapacitor = !!(window as any).Capacitor && (window as any).Capacitor.getPlatform && (window as any).Capacitor.getPlatform() !== 'web';
    const hasRealCordova = !!(window as any).cordova && !!(window as any).device;
    const isNative = hasRealCapacitor || hasRealCordova || (isNativePlatform() && currentUrl.includes('capacitor://'));
    
    console.log('🌍 ENVIRONMENT:', {
      serverUrl: serverUrl === 'unknown' ? (currentUrl.includes('lovableproject.com') ? 'external' : 'bundled') : serverUrl,
      hostname,
      currentUrl,
      isNative,
      hasCapacitor: !!(window as any).Capacitor,
      hasCordova: !!(window as any).cordova,
      capacitorPlatform: (window as any).Capacitor?.getPlatform?.(),
      capacitorIsNative: (window as any).Capacitor?.isNativePlatform?.(),
      bundleId,
      testMode: testConfig.isTestMode,
      platform: getPlatform(),
      reason: isNative ? 'native_detected' : 'web_fallback',
      networkStatus: navigator.onLine ? 'online' : 'offline'
    });

    this.environmentInfo = {
      serverUrl,
      hostname,
      isNative,
      platform: getPlatform(),
      testMode: testConfig.isTestMode,
      bundleId
    };

    const deviceFingerprint = this.generateDeviceFingerprint();
    await this.emitNativeStatus(deviceFingerprint);

    await iapLogger.init({
      platform: testConfig.platform,
      testMode: testConfig.isTestMode,
      deviceFingerprint,
      ...this.environmentInfo
    });

    if (!isNativePlatform() || testConfig.isTestMode) {
      console.log('🧪 Test/Web mode - using mock products');
      console.log('🔍 Store Init Decision:', {
        isNativePlatform: isNativePlatform(),
        isTestMode: testConfig.isTestMode,
        usingMocks: true
      });
      await this.loadMockProducts();
      this.isInitialized = true;
      return;
    }

    console.log('🏪 PRODUCTION MODE - Initializing real App Store');
    console.log('🔍 Store Init Decision:', {
      isNativePlatform: isNativePlatform(),
      isTestMode: testConfig.isTestMode,
      usingRealStore: true
    });

    try {
      await initializeCordovaStore();
      await iapLogger.nativeStatus({ storeInitialized: true });

      const platformConstant = store.APPLE_APPSTORE || store.IOS || 'ios';
      console.log('⚙️ [IAP] Using platform constant:', platformConstant);

      await iapDatabaseLogger.logEvent('store_initialize_start', {
        platform: platformConstant
      }, this.environmentInfo);

      // Check canMakePayments before initialization
      const CdvPurchase = (window as any).CdvPurchase;
      let canMakePayments = true;
      if (CdvPurchase?.InAppPurchase?.canMakePayments) {
        CdvPurchase.InAppPurchase.canMakePayments((ok: boolean) => {
          canMakePayments = ok;
          console.log('💳 [canMakePayments]', ok);
          if (!ok) {
            console.error('❌ [IAP] Device cannot make payments - IAP is disabled');
            iapDatabaseLogger.logEvent('cannot_make_payments', {
              canMakePayments: ok,
              reason: 'Device or account restrictions prevent IAP'
            }, this.environmentInfo);
          }
        });
      } else {
        console.warn('⚠️ [IAP] canMakePayments API not available');
      }

      if (typeof store.initialize === 'function') {
        console.log('⚙️ [IAP] Calling store.initialize for platform:', platformConstant);
        try {
          const initResult = await store.initialize([platformConstant]);
          if (initResult && initResult.isError) {
            console.error('[IAP] store.initialize returned error:', initResult);
          } else {
            console.log('✅ [IAP] store.initialize completed successfully');
          }
        } catch (error) {
          console.error('[IAP] store.initialize failed:', error);
        }
      } else if (typeof store.refresh === 'function') {
        console.log('⚙️ [IAP] store.initialize not available, falling back to refresh()');
        store.refresh();
      }

      console.log('⏳ [IAP] Waiting for store to be ready...');
      await iapDatabaseLogger.logEvent('store_ready_wait_start', {}, this.environmentInfo);
      
      if (typeof store.ready === 'function') {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            console.error('❌ [IAP] Store ready timeout after 30s');
            reject(new Error('Store ready timeout after 30 seconds'));
          }, 30000);
          
          store.ready(async () => {
            clearTimeout(timeout);
            console.log('✅ [IAP] Store is ready');
            await iapDatabaseLogger.logEvent('store_ready_success', {
              readyTime: new Date().toISOString()
            }, this.environmentInfo);
            resolve();
          });
        });
      } else {
        console.log('⚠️ [IAP] Store.ready method not available, assuming ready');
      }

      this.setupEventHandlers();
      await this.loadProductsWithRetry();

      this.isInitialized = true;
      console.log('✅ cordova-plugin-purchase initialized successfully');
      
      await this.restorePurchases();
    } catch (error) {
      console.error('❌ Failed to initialize cordova-plugin-purchase:', error);
      
      if (error instanceof Error) {
        console.error('Error details:', {
          name: error.name,
          message: error.message,
          stack: error.stack
        });
      }
      
      throw error;
    }
  }

  private async loadMockProducts(): Promise<void> {
    this.products = [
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
    console.log('🧪 Mock products loaded:', this.products);
  }

  private setupEventHandlers(): void {
    if (!store) return;
    
    // Global error handler - catches all IAP errors
    store.error((e: any) => {
      console.error('🚨 [store.error]', e.code, e.message, e);
      
      // Special handling for INVALID_PRODUCT_ID
      if (e.code === 'INVALID_PRODUCT_ID') {
        console.error('❌ [IAP] INVALID_PRODUCT_ID - Products not found in App Store Connect');
        console.error('❌ [IAP] Ensure products exist, are "Ready for Sale", and bundle ID matches');
        iapDatabaseLogger.logEvent('invalid_product_id', {
          errorCode: e.code,
          message: e.message,
          productId: e.product?.id
        }, this.environmentInfo);
      }
    });
    
    // Product update handler - fires when product info changes
    store.when().productUpdated((p: any) => {
      console.log('📦 [productUpdated]', p.id, p.type, p.state, p.title || '(no title)', {
        valid: p.valid,
        canPurchase: p.canPurchase,
        loaded: p.loaded,
        price: p.price
      });
    });
    
    // Product loaded handler - fires when product is loaded from store
    if (typeof store.when().loaded === 'function') {
      store.when().loaded((p: any) => {
        console.log('✅ [productLoaded]', p.id, 'from App Store with price:', p.price);
      });
    }
    
    store.ready(() => console.log('✅ [store.ready] - Store initialized'));
    
    store.validator = async (url: string, callback: any) => {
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
        callback({ ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    };

    store.error((error: any) => {
      console.error('🚨 [IAP STORE ERROR]', {
        code: error.code,
        message: error.message,
        productId: error.product?.id,
        state: error.product?.state,
        valid: error.product?.valid,
        fullError: JSON.stringify(error, null, 2)
      });
      
      iapDatabaseLogger.logEvent('store_error', {
        errorCode: error.code,
        errorMessage: error.message,
        productId: error.product?.id,
        productState: error.product?.state,
        productValid: error.product?.valid
      }, this.environmentInfo);
    });

    store.when('product').updated((product: any) => {
      console.log('[IAP]', product.id, 'state:', product.state);
      try {
        const owned = (typeof store.owned === 'function')
          ? store.owned(product)
          : !!product?.owned || product?.state === 'owned' || product?.state === 'approved';
        if (owned) {
          const isAnnual = product.id === this.ANNUAL_PRODUCT_ID;
          const planType: 'pro_monthly' | 'pro_annual' = isAnnual ? 'pro_annual' : 'pro_monthly';
          this.updateEntitlement(true, planType);
        }
      } catch (e) {
        console.warn('[IAP] ownership check failed', e);
      }
    });

    // 1) APPROVED: Apple approved, now verify with our server
    store.when('product').approved(async (product: any) => {
      console.log('[IAP] approved', product.id);
      const approvedData = {
        productId: product.id,
        state: product.state,
        transaction: product.transaction
      };
      
      await Promise.all([
        iapLogger.purchaseApproved(approvedData),
        iapDatabaseLogger.updatePurchaseAttempt('approved', {
          transactionId: product.transaction?.transactionIdentifier,
          ...approvedData
        })
      ]);
      
      product.verify();
    });

    // 2) VERIFIED: Server said OK, now finish transaction and unlock
    store.when('product').verified(async (product: any) => {
      console.log('[IAP] verified', product.id);
      
      try {
        const isAnnual = product.id === this.ANNUAL_PRODUCT_ID;
        const planType: 'pro_monthly' | 'pro_annual' = isAnnual ? 'pro_annual' : 'pro_monthly';
        
        const verifiedData = {
          productId: product.id,
          planType,
          state: product.state,
          transaction: product.transaction
        };
        
        await Promise.all([
          iapLogger.purchaseVerified(verifiedData),
          iapDatabaseLogger.updatePurchaseAttempt('verified', {
            transactionId: product.transaction?.transactionIdentifier,
            receiptData: product.transaction,
            ...verifiedData
          })
        ]);
        
        product.finish();
        console.log('[IAP] transaction finished for', product.id);
        
        await this.storePurchaseToDatabase(product, planType);
        this.updateEntitlement(true, planType);
        
        console.log('✅ [IAP] Purchase completed, verified, and finished:', {
          productId: product.id,
          planType
        });
        
        // CRITICAL FIX: Dispatch event to notify UI of purchase completion
        window.dispatchEvent(new CustomEvent('purchase-completed', {
          detail: { productId: product.id, planType }
        }));
      } catch (error) {
        console.error('❌ [IAP] Error in verified handler:', error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        await Promise.all([
          iapLogger.purchaseError({
            productId: product.id,
            error: errorMessage,
            phase: 'verified_handler'
          }),
          iapDatabaseLogger.updatePurchaseAttempt('failed', {}, errorMessage)
        ]);
      }
    });

    // 3) CANCELLED: User cancelled via Apple's UI or closed payment sheet
    // Some versions of cordova-plugin-purchase (CdvPurchase v13+) do not expose a `.cancelled` handler.
    // Guard registration and rely on error callbacks (PAYMENT_CANCELLED) when unavailable.
    const whenProduct: any = typeof store.when === 'function' ? store.when('product') : null;
    if (whenProduct && typeof whenProduct.cancelled === 'function') {
      whenProduct.cancelled((product: any) => {
        console.log('[IAP] cancelled', product.id, '- User closed Apple payment sheet');
        Promise.all([
          iapLogger.purchaseCancelled({ 
            productId: product.id,
            reason: 'user_cancelled_payment_sheet'
          }),
          iapDatabaseLogger.updatePurchaseAttempt('cancelled', {
            transactionId: product.transaction?.transactionIdentifier,
            productId: product.id,
            reason: 'user_cancelled_payment_sheet'
          })
        ]);
        
        this.lastOrderedProductId = null;
      });
    } else {
      console.warn('[IAP] .cancelled handler not available - relying on error callbacks (PAYMENT_CANCELLED)');
    }

    // 3b) Fallback: global cancelled handler if available (v13 API)
    try {
      const whenAny: any = typeof store.when === 'function' ? store.when() : null;
      if (whenAny && typeof whenAny.cancelled === 'function') {
        whenAny.cancelled((product: any) => {
          console.log('[IAP] cancelled (global)', product?.id || '(unknown)');
          Promise.all([
            iapLogger.purchaseCancelled({ productId: product?.id, reason: 'user_cancelled_payment_sheet' }),
            iapDatabaseLogger.updatePurchaseAttempt('cancelled', {
              transactionId: product?.transaction?.transactionIdentifier,
              productId: product?.id,
              reason: 'user_cancelled_payment_sheet'
            })
          ]);
          this.lastOrderedProductId = null;
        });
      }
    } catch (e) {
      console.warn('[IAP] Failed to attach global cancelled handler', e);
    }

    // 4) ERROR: Something went wrong
    try {
      const whenProductErr: any = typeof store.when === 'function' ? store.when('product') : null;
      if (whenProductErr && typeof whenProductErr.error === 'function') {
        whenProductErr.error(async (error: any, product: any) => {
          console.log('[IAP] ERROR for product', product?.id, ':', error.code, error.message);
          
          let userMessage = 'Purchase failed. ';
          if (error.code === 'PAYMENT_CANCELLED') {
            userMessage = 'Purchase was cancelled.';
          } else if (error.code === 'NETWORK_ERROR' || error.message?.includes('network')) {
            userMessage += 'Please check your internet connection and try again.';
          } else if (error.code === 'RECEIPT_VALIDATION_FAILED') {
            userMessage += 'Receipt validation failed. Please contact support.';
          } else {
            userMessage += 'Please try again or contact support if the problem persists.';
          }
          
          await Promise.all([
            iapLogger.purchaseError({
              productId: product?.id,
              errorCode: error.code,
              error: error.message,
              userMessage
            }),
            iapDatabaseLogger.updatePurchaseAttempt('error', {
              transactionId: product?.transaction?.transactionIdentifier,
              productId: product?.id,
              errorCode: error.code,
              error: error.message,
              userMessage
            })
          ]);
          
          this.lastOrderedProductId = null;
        });
      } else {
        // Always keep top-level store.error registered above
        console.log('[IAP] product.error handler not available; relying on store.error');
      }
    } catch (e) {
      console.warn('[IAP] Failed to attach product.error handler', e);
    }
  }

  private async loadProductsWithRetry(): Promise<void> {
    if (!store) return;
    
    const maxRetries = 3;
    let attempts = 0;
    let lastError: Error | null = null;

    while (attempts < maxRetries) {
      try {
        console.log(`🔄 [IAP] Loading products (attempt ${attempts + 1}/${maxRetries})`);
        await iapDatabaseLogger.logEvent('product_load_attempt', {
          attempt: attempts + 1,
          maxRetries,
          networkStatus: navigator.onLine ? 'online' : 'offline'
        }, this.environmentInfo);

        if (!navigator.onLine) {
          throw new Error('No internet connection - cannot load products from App Store');
        }

        console.log('🔍 [IAP] Bundle ID verification:', {
          expected: 'com.invertly.goaltracker',
          userAgent: navigator.userAgent
        });

        console.log('📝 [IAP] Adding products to store:', {
          monthly: this.MONTHLY_PRODUCT_ID,
          annual: this.ANNUAL_PRODUCT_ID,
          storeType: (store && store.PAID_SUBSCRIPTION) || 'paid subscription'
        });
        
        // Use CdvPurchase enums for proper registration
        const CdvPurchase = (window as any).CdvPurchase;
        const ProductType = CdvPurchase?.ProductType || store?.ProductType;
        const Platform = CdvPurchase?.Platform || store?.Platform;
        
        if (!store || typeof store.register !== 'function') {
          throw new Error('Store API incomplete (register missing) - will fallback to mocks');
        }
        
        // CRITICAL FIX: Use FULL product IDs, proper enums, and platform
        const productType = ProductType?.PAID_SUBSCRIPTION || store.PAID_SUBSCRIPTION;
        const platform = Platform?.APPLE_APPSTORE || store.APPLE_APPSTORE;
        
        console.log('📝 [IAP] Registering with full IDs and platform:', {
          productType,
          platform,
          monthlyId: this.MONTHLY_PRODUCT_ID,
          annualId: this.ANNUAL_PRODUCT_ID
        });
        
        // Register products with full IDs only
        const registeredProducts = store.register([
          {
            id: this.MONTHLY_PRODUCT_ID,
            type: productType,
            platform: platform
          },
          {
            id: this.ANNUAL_PRODUCT_ID,
            type: productType,
            platform: platform
          }
        ]);

        console.log('📝 [IAP] Registration result:', {
          returned: registeredProducts,
          registeredProductsArray: store.registeredProducts || 'not available'
        });

        // Check if registration actually worked
        if (store.registeredProducts && Array.isArray(store.registeredProducts)) {
          console.log('✅ [IAP] Registered products confirmed:', 
            store.registeredProducts.map((p: any) => ({ id: p.id, type: p.type, platform: p.platform }))
          );
        }

        console.log('✅ [IAP] Products registered, calling store.refresh()...');
        
        // CRITICAL FIX: Use store.refresh() instead of store.update()
        // refresh() triggers SKProductsRequest to fetch product info from App Store
        if (typeof store.refresh === 'function') {
          console.log('🔄 [IAP] Calling store.refresh() to fetch products from App Store...');
          store.refresh();
          console.log('✅ [IAP] store.refresh() called - waiting for products to load');
          
          // Wait a moment for products to load
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Log products array for verification
          console.log('📦 [IAP] Products after refresh:', (store.products || []).map((p: any) => ({ 
            id: p.id, 
            state: p.state,
            valid: p.valid,
            loaded: p.loaded,
            title: p.title || '(no title)'
          })));
        } else {
          console.error('❌ [IAP] store.refresh() not available - cannot load products');
          throw new Error('store.refresh() method not available');
        }
        
        // Log all products in store
        try {
          const allProducts = store.products || [];
          console.log('🔎 [IAP] store.products.length:', allProducts.length);
          
          if (allProducts.length > 0) {
            const snap = allProducts.map((p: any) => ({ 
              id: p.id, 
              state: p.state, 
              valid: p.valid, 
              title: p.title || '(no title)',
              loaded: p.loaded,
              canPurchase: p.canPurchase,
              owned: p.owned
            }));
            console.log('🔎 [IAP] store.products snapshot:', JSON.stringify(snap, null, 2));
          } else {
            console.warn('⚠️ [IAP] store.products is EMPTY after update()');
            
            // Try to manually get products
            const manualMonthly = store.get?.(this.MONTHLY_PRODUCT_ID);
            const manualAnnual = store.get?.(this.ANNUAL_PRODUCT_ID);
            console.log('🔍 [IAP] Manual product lookup:', {
              monthly: manualMonthly ? { id: manualMonthly.id, state: manualMonthly.state, valid: manualMonthly.valid } : 'not found',
              annual: manualAnnual ? { id: manualAnnual.id, state: manualAnnual.state, valid: manualAnnual.valid } : 'not found'
            });
          }
        } catch (snapError) {
          console.error('❌ [IAP] Error getting store.products snapshot:', snapError);
        }

        await this.waitForProductsToLoad(20000);
        
        const loadedProducts = await this.getProducts();
        if (loadedProducts.length === 0) {
          throw new Error('No products loaded from App Store - check App Store Connect configuration');
        }

        console.log('✅ [IAP] Products loaded successfully:', loadedProducts.length);
        await iapDatabaseLogger.logEvent('product_load_success', {
          loadedProducts: loadedProducts.length,
          productIds: loadedProducts.map(p => p.identifier)
        }, this.environmentInfo);
        
        return;
      } catch (error) {
        lastError = error as Error;
        attempts++;
        
        console.error(`❌ [IAP] Product loading failed (attempt ${attempts}):`, error);
        await iapDatabaseLogger.logEvent('product_load_error', {
          attempt: attempts,
          error: error instanceof Error ? error.message : String(error),
          networkStatus: navigator.onLine ? 'online' : 'offline'
        }, this.environmentInfo);

        if (attempts < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempts - 1), 3000);
          console.log(`⏳ [IAP] Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    const errorMessage = lastError?.message || 'Unknown error';
    let userFriendlyMessage = 'Failed to load subscription options. ';
    
    if (errorMessage.includes('internet') || !navigator.onLine) {
      userFriendlyMessage += 'Please check your internet connection and try again.';
    } else if (errorMessage.includes('App Store Connect')) {
      userFriendlyMessage += 'Products not configured properly. Please contact support.';
    } else {
      userFriendlyMessage += 'Please restart the app and try again.';
    }

    const enhancedError = new Error(userFriendlyMessage);
    (enhancedError as any).cause = lastError;
    throw enhancedError;
  }

  private async waitForProductsToLoad(timeout: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkProducts = () => {
        if (Date.now() - startTime > timeout) {
          reject(new Error(`Product loading timeout after ${timeout}ms`));
          return;
        }
        
        const s: any = store || (window as any).CdvPurchase?.store;
        if (!s || typeof s.get !== 'function') {
          setTimeout(checkProducts, 300);
          return;
        }
        
        const monthly = s.get(this.MONTHLY_PRODUCT_ID);
        const annual = s.get(this.ANNUAL_PRODUCT_ID);
        
        if ((monthly && monthly.valid) || (annual && annual.valid)) {
          resolve();
        } else {
          setTimeout(checkProducts, 500);
        }
      };
      
      checkProducts();
    });
  }

  async getProducts(): Promise<NativeProduct[]> {
    const testConfig = getTestModeConfig();
    
    if (!isNativePlatform() || testConfig.isTestMode) {
      console.log('🧪 Returning mock products');
      return this.products;
    }

    if (!store || !this.isInitialized) {
      console.warn('Store not initialized, returning empty products');
      return [];
    }

    this.products = [];

    const s: any = store || (window as any).CdvPurchase?.store;
    if (!s || typeof s.get !== 'function') {
      console.warn('⚠️ Store.get unavailable; returning 0 native products');
      return this.products;
    }

    const monthly = s.get(this.MONTHLY_PRODUCT_ID);
    if (monthly && monthly.valid) {
      this.products.push({
        identifier: monthly.id,
        title: monthly.title || 'Monthly Pro Plan',
        price: monthly.priceMicros ? monthly.priceMicros / 1000000 : 2.99,
        priceString: monthly.price || '$2.99',
        duration: 'month'
      });
    }

    const annual = s.get(this.ANNUAL_PRODUCT_ID);
    if (annual && annual.valid) {
      this.products.push({
        identifier: annual.id,
        title: annual.title || 'Annual Pro Plan',
        price: annual.priceMicros ? annual.priceMicros / 1000000 : 9.99,
        priceString: annual.price || '$9.99',
        duration: 'year'
      });
    }

    console.log('📦 Loaded', this.products.length, 'valid products');
    return this.products;
  }

  async purchaseProduct(productIdentifier: string): Promise<any> {
    // Prevent concurrent purchases
    if (this.currentPurchasePromise) {
      console.warn('🚫 [IAP] Purchase already in progress, blocking concurrent request');
      await iapLogger.purchaseError({ 
        reason: 'concurrent_purchase_blocked', 
        productId: productIdentifier 
      });
      return { 
        ok: false, 
        error: 'purchase_in_progress', 
        message: 'A purchase is already in progress. Please wait.' 
      };
    }

    this.currentPurchasePromise = this._purchaseProduct(productIdentifier);
    
    try {
      const result = await this.currentPurchasePromise;
      return result;
    } finally {
      this.currentPurchasePromise = null;
    }
  }

  private async _purchaseProduct(productIdentifier: string): Promise<any> {
    const testConfig = getTestModeConfig();
    
    console.log('🛒 === PURCHASE STARTED ===', {
      productId: productIdentifier,
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      platform: testConfig.platform,
      entitlement: this.entitlement,
      networkStatus: navigator.onLine ? 'online' : 'offline'
    });

    if (!navigator.onLine) {
      const msg = 'No internet connection. Please check your network and try again.';
      console.warn('🌐 [IAP]', msg);
      await iapLogger.purchaseError({ reason: 'no_network', message: msg, productId: productIdentifier });
      return { ok: false, error: 'no_network', message: msg };
    }

    await Promise.all([
      iapLogger.purchaseStart({
        productId: productIdentifier,
        testMode: testConfig.isTestMode,
        platform: testConfig.platform
      }),
      iapDatabaseLogger.startPurchaseAttempt(productIdentifier, { testMode: testConfig.isTestMode })
    ]);

    // Handle test mode
    if (testConfig.isTestMode) {
      console.log('🧪 TEST MODE: Simulating purchase for', productIdentifier);
      console.log('🔍 Purchase Decision:', {
        isTestMode: testConfig.isTestMode,
        productIdentifier,
        usingMockPurchase: true
      });
      
      await iapLogger.testMode({ productId: productIdentifier });
      
      const result = {
        ok: true,
        testMode: true,
        receipt: 'mock_receipt_' + Date.now(),
        productId: productIdentifier,
        purchaseTime: new Date().toISOString()
      };
      
      if (result.receipt) {
        const isAnnual = productIdentifier === this.ANNUAL_PRODUCT_ID;
        const planType: 'pro_monthly' | 'pro_annual' = isAnnual ? 'pro_annual' : 'pro_monthly';
        this.updateEntitlement(true, planType);
        
        await this.storePurchaseToDatabase(result, planType);
        
        console.log('✅ Mock purchase successful:', {
          productId: productIdentifier,
          planType,
          result,
          entitlement: this.entitlement
        });
        
        // CRITICAL FIX: Dispatch event to notify UI of purchase completion in test mode
        window.dispatchEvent(new CustomEvent('purchase-completed', {
          detail: { productId: productIdentifier, planType }
        }));
      }
      
      return result;
    }

    console.log('🏪 PRODUCTION MODE: Processing real App Store purchase for', productIdentifier);
    console.log('🔍 Purchase Decision:', {
      isTestMode: testConfig.isTestMode,
      productIdentifier,
      usingRealStore: true
    });

    if (!this.isInitialized) {
      await this.initialize();
    }

    // Require authenticated user for native purchases to ensure validator succeeds
    const { data: { session } } = await supabase.auth.getSession();
    if (isNativePlatform() && (!session || !session.access_token)) {
      const msg = 'Please sign in to your account before purchasing.';
      console.warn('⚠️ [IAP]', msg);
      await iapLogger.purchaseError({ reason: 'not_authenticated', message: msg, productId: productIdentifier });
      return { ok: false, error: 'not_authenticated', message: msg };
    }

    try {
      console.log('🛒 STARTING REAL PURCHASE:', productIdentifier);
      
      const product = store.get(productIdentifier);
      
      if (!product) {
        const msg = 'This subscription is not available in your region or App Store account.';
        console.error('❌ [IAP] Product not found:', productIdentifier);
        await iapLogger.purchaseError({ 
          reason: 'product_not_found', 
          productId: productIdentifier,
          bundleId: 'com.invertly.goaltracker'
        });
        return { ok: false, error: 'product_not_found', message: msg };
      }

      if (!product.valid) {
        const msg = 'This subscription is temporarily unavailable. Please try again later.';
        console.error('❌ [IAP] Product not valid:', productIdentifier, 'State:', product.state);
        await iapLogger.purchaseError({ 
          reason: 'product_not_valid', 
          productId: productIdentifier,
          state: product.state
        });
        return { ok: false, error: 'product_not_valid', message: msg };
      }

      console.log('📋 Product details before purchase:', {
        id: product.id,
        title: product.title,
        price: product.price,
        valid: product.valid,
        canPurchase: product.canPurchase,
        state: product.state
      });

      if (!product.canPurchase) {
        const msg = 'Purchase restrictions are active. Check your device settings or parental controls.';
        console.error('❌ [IAP] Cannot purchase product:', productIdentifier);
        await iapLogger.purchaseError({ 
          reason: 'cannot_purchase', 
          productId: productIdentifier 
        });
        return { ok: false, error: 'cannot_purchase', message: msg };
      }

      this.lastOrderedProductId = productIdentifier;

      console.log('🛒 [IAP] Ordering product:', productIdentifier, '- Apple Purchase Sheet should appear now');
      
      if (typeof store.order !== 'function') {
        throw new Error('Purchase system not ready - please restart the app and try again');
      }
      
      console.log('🛒 [IAP] Calling store.order() now...');
      const result = store.order(productIdentifier);
      console.log('🛒 [IAP] Order method called, result:', result);
      
      return { 
        productId: productIdentifier,
        status: 'initiated',
        message: 'Complete your purchase in Apple\'s payment sheet.'
      };
      
    } catch (error) {
      console.error('❌ Failed to initiate purchase:', error);
      
      let userMessage = 'Purchase failed. ';
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      if (errorMsg.includes('timed out')) {
        userMessage += 'The payment system took too long to respond. Please try again.';
      } else if (errorMsg.includes('not ready') || errorMsg.includes('not available')) {
        userMessage += 'Please restart the app and try again.';
      } else if (errorMsg.includes('cancelled')) {
        userMessage = 'Purchase was cancelled.';
      } else {
        userMessage += 'Please check your internet connection and try again.';
      }
      
      await iapLogger.purchaseError({ 
        error: errorMsg, 
        productId: productIdentifier,
        userMessage 
      });
      
      return { 
        ok: false, 
        error: 'purchase_failed', 
        message: userMessage 
      };
    }
  }

  async restorePurchases(): Promise<boolean> {
    const testConfig = getTestModeConfig();
    
    console.log('🔄 === RESTORE PURCHASES STARTED ===', {
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      platform: testConfig.platform,
      currentEntitlement: this.entitlement,
      networkStatus: navigator.onLine ? 'online' : 'offline'
    });

    if (!navigator.onLine) {
      console.warn('🌐 [IAP] No internet connection for restore');
      await iapLogger.restoreStart({
        error: 'no_network',
        message: 'No internet connection available for restore'
      });
      return false;
    }
    
    await iapLogger.restoreStart({
      testMode: testConfig.isTestMode,
      platform: testConfig.platform
    });

    // Load from database first
    await this.loadFromDatabase();
    
    if (this.entitlement.isPro) {
      console.log('✅ Existing purchase found in database');
      await iapLogger.restoreComplete({
        success: true,
        source: 'database',
        planType: this.entitlement.planType
      });
      return true;
    }

    // Check native store if available
    if (!isNativePlatform() || !store || !this.isInitialized || testConfig.isTestMode) {
      console.log('🧪 Test/Web mode or store not initialized');
      await iapLogger.restoreComplete({
        success: false,
        reason: 'test_mode_or_no_store'
      });
      return false;
    }

    try {
      console.log('🔍 Checking native store for existing purchases...');
      
      const products = [this.MONTHLY_PRODUCT_ID, this.ANNUAL_PRODUCT_ID];
      let foundActivePurchase = false;
      
      for (const productId of products) {
        const product = store.get(productId);
        if (product) {
          const owned = (typeof store.owned === 'function') 
            ? store.owned(product) 
            : !!product?.owned || product?.state === 'owned' || product?.state === 'approved';
            
          console.log('📋 Product ownership check:', {
            productId: product.id,
            state: product.state,
            owned
          });
          
          if (owned) {
            const isAnnual = productId === this.ANNUAL_PRODUCT_ID;
            const planType: 'pro_monthly' | 'pro_annual' = isAnnual ? 'pro_annual' : 'pro_monthly';
            this.updateEntitlement(true, planType);
            foundActivePurchase = true;
            console.log('✅ Active purchase restored:', planType);
            break;
          }
        }
      }

      await iapLogger.restoreComplete({
        success: foundActivePurchase,
        source: 'native_store',
        planType: foundActivePurchase ? this.entitlement.planType : undefined
      });

      return foundActivePurchase;
    } catch (error) {
      console.error('❌ Error during restore:', error);
      await iapLogger.restoreComplete({
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }

  private updateEntitlement(isPro: boolean, planType?: 'pro_monthly' | 'pro_annual'): void {
    this.entitlement = {
      isPro,
      planType,
      lastChecked: new Date()
    };
    
    console.log('✨ Entitlement updated:', this.entitlement);
    
    try {
      localStorage.setItem('entitlement', JSON.stringify({
        ...this.entitlement,
        lastChecked: this.entitlement.lastChecked.toISOString()
      }));
      
      // Create backup
      localStorage.setItem('entitlement_backup', JSON.stringify({
        ...this.entitlement,
        lastChecked: this.entitlement.lastChecked.toISOString()
      }));
    } catch (error) {
      console.warn('❌ Failed to persist entitlement:', error);
    }
  }

  private loadPersistedEntitlement(): void {
    try {
      const stored = localStorage.getItem('entitlement');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.entitlement = {
          isPro: parsed.isPro || false,
          planType: parsed.planType,
          lastChecked: new Date(parsed.lastChecked || Date.now())
        };
      }
    } catch (error) {
      console.warn('❌ Failed to load persisted entitlement:', error);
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

      // Calculate proper expiration dates based on subscription type
      const now = new Date();
      let expirationDate: Date;
      
      if (planType === 'pro_annual') {
        // Add 1 year from purchase date
        expirationDate = new Date(now.getTime() + (365 * 24 * 60 * 60 * 1000));
      } else {
        // Add 1 month from purchase date (accounting for different month lengths)
        expirationDate = new Date(now);
        expirationDate.setMonth(expirationDate.getMonth() + 1);
      }

      const { error } = await supabase
        .from('native_purchases')
        .insert({
          user_id: session.user.id,
          platform: getPlatform(),
          product_id: planType,
          receipt_data: JSON.stringify(purchaseData),
          purchase_date: now.toISOString(),
          expiration_date: expirationDate.toISOString(),
          is_active: true,
          is_test: testConfig.isTestMode,
          verification_status: 'verified'
        });

      if (error) {
        console.error('❌ Failed to store purchase to database:', error);
        await iapLogger.purchaseError({ 
          error: error.message, 
          phase: 'database_storage',
          productId: planType 
        });
      } else {
        console.log('✅ Purchase stored to database successfully');
      }
    } catch (error) {
      console.error('❌ Database storage error:', error);
      await iapLogger.purchaseError({ 
        error: error instanceof Error ? error.message : String(error), 
        phase: 'database_storage',
        productId: planType 
      });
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
        
        const now = new Date();
        const expirationDate = new Date(latestPurchase.expiration_date);
        
        if (expirationDate > now) {
          const idStr = String(latestPurchase.product_id);
          const planType: 'pro_monthly' | 'pro_annual' = (idStr === this.ANNUAL_PRODUCT_ID) ? 'pro_annual' : 'pro_monthly';
          this.updateEntitlement(true, planType);
          console.log('✅ Valid purchase found in database:', planType, 'expires:', expirationDate);
        } else {
          console.log('🔄 Purchase found but expired:', expirationDate);
        }
      } else {
        console.log('🔍 No purchases found in database');
      }
    } catch (error) {
      console.error('❌ Error loading from database:', error);
    }
  }

  private async callServerValidator(url: string): Promise<any> {
    try {
      console.log('🔐 [IAP] Calling server validator with receipt data');
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('User not authenticated');
      }

      // CRITICAL FIX: Get actual transaction data from the store
      const productId = this.lastOrderedProductId;
      if (!productId) {
        throw new Error('No product ID available for validation');
      }

      const product = store?.get(productId);
      const transaction = product?.transaction;
      
      if (!transaction) {
        throw new Error('No transaction data available for validation');
      }

      const response = await supabase.functions.invoke('verify-ios-receipt', {
        body: {
          receiptData: url, // This is the receipt data from Apple
          productId: productId,
          transactionId: transaction.transactionIdentifier || Date.now().toString()
        }
      });

      if (response.error) {
        console.error('❌ [IAP] Server validation error:', response.error);
        return { ok: false, error: response.error.message };
      }

      console.log('✅ [IAP] Server validation success:', response.data);
      return { ok: true, data: response.data };
    } catch (error) {
      console.error('❌ [IAP] Server validation failed:', error);
      return { 
        ok: false, 
        error: error instanceof Error ? error.message : 'Validation failed' 
      };
    }
  }

  getDiagnosticsSnapshot(): any {
    return {
      isInitialized: this.isInitialized,
      hasStore: !!store,
      entitlement: this.entitlement,
      products: this.products,
      deviceFingerprint: this.deviceFingerprint,
      lastNativeStatus: this.lastNativeStatus,
      bundleId: 'com.invertly.goaltracker'
    };
  }

  async preflight(): Promise<any> {
    const testConfig = getTestModeConfig();
    const isNative = isNativePlatform();
    
    console.log('🛫 [IAP] Preflight check starting...');

    if (!isNative) {
      return {
        ready: true,
        testMode: true,
        platform: 'web',
        message: 'Web platform - using test mode',
        pluginPresent: false,
        hasStore: false,
        products: {
          monthly: { valid: true, id: 'pro_monthly' },
          annual: { valid: true, id: 'pro_annual' }
        }
      };
    }

    if (testConfig.isTestMode) {
      return {
        ready: true,
        testMode: true,
        platform: testConfig.platform,
        message: 'Test mode enabled',
        pluginPresent: false,
        hasStore: false,
        products: {
          monthly: { valid: true, id: 'pro_monthly' },
          annual: { valid: true, id: 'pro_annual' }
        }
      };
    }

    const pluginPresent = !!(window as any).store || !!(window as any).CdvPurchase;
    const hasStore = !!store;
    
    if (!pluginPresent) {
      return {
        ready: false,
        error: 'Plugin not found',
        message: 'cordova-plugin-purchase not available. Run "npx cap sync" and rebuild.',
        pluginPresent: false,
        hasStore: false,
        products: {
          monthly: { valid: false, error: 'Plugin not present' },
          annual: { valid: false, error: 'Plugin not present' }
        }
      };
    }

    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      // Get products and check validity
      const monthlyProduct = store?.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = store?.get(this.ANNUAL_PRODUCT_ID);
      
      return {
        ready: true,
        pluginPresent: true,
        hasStore: true,
        products: {
          monthly: monthlyProduct ? {
            id: monthlyProduct.id,
            valid: monthlyProduct.valid,
            state: monthlyProduct.state,
            title: monthlyProduct.title,
            price: monthlyProduct.price,
            error: monthlyProduct.valid ? null : 'Product not available in App Store Connect or region restricted'
          } : {
            valid: false,
            error: 'Product not found'
          },
          annual: annualProduct ? {
            id: annualProduct.id,
            valid: annualProduct.valid,
            state: annualProduct.state,
            title: annualProduct.title,
            price: annualProduct.price,
            error: annualProduct.valid ? null : 'Product not available in App Store Connect or region restricted'
          } : {
            valid: false,
            error: 'Product not found'
          }
        },
        message: `Store ready - ${monthlyProduct?.valid ? 'monthly' : 'no monthly'}, ${annualProduct?.valid ? 'annual' : 'no annual'}`
      };
    } catch (error) {
      return {
        ready: false,
        error: error instanceof Error ? error.message : String(error),
        pluginPresent: true,
        hasStore: !!store,
        products: {
          monthly: { valid: false, error: 'Initialization failed' },
          annual: { valid: false, error: 'Initialization failed' }
        },
        message: 'Initialization failed'
      };
    }
  }

  async recheckProducts(): Promise<any> {
    if (!store) {
      throw new Error('Store not available');
    }

    try {
      console.log('🔄 Rechecking product availability...');
      
      const monthly = store.get(this.MONTHLY_PRODUCT_ID);
      const annual = store.get(this.ANNUAL_PRODUCT_ID);
      
      const allProductIds = [this.MONTHLY_PRODUCT_ID, this.ANNUAL_PRODUCT_ID];
      const validProductIds = [monthly?.valid && monthly.id, annual?.valid && annual.id].filter(Boolean);
      const invalidProductIds = allProductIds.filter(id => !validProductIds.includes(id));
      
      const result = {
        hasStore: true,
        products: {
          monthly: monthly ? {
            id: monthly.id,
            valid: monthly.valid,
            state: monthly.state,
            canPurchase: monthly.canPurchase,
            error: monthly.error || (!monthly.valid ? 'Product not found in App Store Connect or region restricted' : null)
          } : { error: 'Product not found' },
          annual: annual ? {
            id: annual.id,
            valid: annual.valid,
            state: annual.state,
            canPurchase: annual.canPurchase,
            error: annual.error || (!annual.valid ? 'Product not found in App Store Connect or region restricted' : null)
          } : { error: 'Product not found' }
        },
        invalidProductIds,
        recheckTime: new Date().toISOString()
      };
      
      if (invalidProductIds.length > 0) {
        await iapLogger.productLoad({
          invalidProductIds,
          bundleId: 'com.invertly.goaltracker',
          suggestions: [
            'Verify products exist in App Store Connect with exact IDs',
            'Check products are "Ready for Sale" or "Approved for Testing"',
            'Ensure pricing is configured for user\'s region',
            'Verify Paid Applications Agreement is signed'
          ]
        });
      }
      
      await iapDatabaseLogger.logEvent('product_recheck', result, this.environmentInfo);
      
      console.log('🔄 Product recheck result:', result);
      return result;
    } catch (error) {
      console.error('❌ Product recheck failed:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      await iapLogger.purchaseError({ error: errorMessage, phase: 'product_recheck' });
      throw error;
    }
  }

  async getDatabaseDiagnostics(): Promise<any> {
    return { status: 'available' };
  }

  async getRecentDatabaseLogs(): Promise<any> {
    return [];
  }

  // Promise-ified helpers for deep probe
  private canMakePaymentsAsync(): Promise<boolean> {
    return new Promise(resolve => {
      const CdvPurchase = (window as any).CdvPurchase;
      if (!CdvPurchase?.InAppPurchase?.canMakePayments) {
        resolve(false);
        return;
      }
      CdvPurchase.InAppPurchase.canMakePayments((ok: boolean) => resolve(!!ok));
    });
  }

  private waitForStoreReady(): Promise<void> {
    if (!store) return Promise.reject(new Error('Store not available'));
    return new Promise(resolve => store.ready(() => resolve()));
  }

  private waitForValidProducts(ids: string[], timeoutMs = 15000): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const done = (list: any[]) => {
        store.off(productListener);
        clearTimeout(timer);
        resolve(list);
      };

      const productListener = store.when().productUpdated((p: any) => {
        if (ids.includes(p.id) && p.state === 'valid') {
          const list = ids
            .map(id => store.get(id))
            .filter((x: any) => x && x.state === 'valid');
          if (list.length) done(list);
        }
      });

      const checkNow = () => {
        const list = ids
          .map(id => store.get(id))
          .filter((x: any) => x && x.state === 'valid');
        if (list.length) done(list);
      };

      const timer = setTimeout(() => {
        store.off(productListener);
        reject(new Error('Timed out waiting for valid products'));
      }, timeoutMs);

      checkNow();
    });
  }

  // Deep IAP Probe - comprehensive diagnostic
  async deepIapProbe(): Promise<{ canMakePayments: boolean; productUpdates: string[]; productsLine: string; error?: string }> {
    try {
      console.log('🔬 [DEEP IAP PROBE] Starting comprehensive diagnostics...');
      
      if (!isNativePlatform()) {
        return {
          canMakePayments: false,
          productUpdates: ['Platform is web - IAP not available'],
          productsLine: '[products] []',
          error: 'Web platform detected'
        };
      }

      await waitForDeviceReady();
      
      // Step 1: Check canMakePayments
      const canPay = await this.canMakePaymentsAsync();
      console.log('[canMakePayments]', canPay);

      // Step 2: Initialize store if needed
      if (!store) {
        await initializeCordovaStore();
      }

      // Step 3: Register ONLY pro_monthly and pro_annual for Apple
      const CdvPurchase = (window as any).CdvPurchase;
      const ProductType = CdvPurchase?.ProductType || store?.ProductType;
      const Platform = CdvPurchase?.Platform || store?.Platform;
      
      const productType = ProductType?.PAID_SUBSCRIPTION || store.PAID_SUBSCRIPTION;
      const platform = Platform?.APPLE_APPSTORE || store.APPLE_APPSTORE;

      const IDS = [this.MONTHLY_PRODUCT_ID, this.ANNUAL_PRODUCT_ID];
      
      store.register(IDS.map(id => ({
        id,
        type: productType,
        platform
      })));

      console.log('[bundle]', (window as any).cordova?.platformId, 'id=', 'com.invertly.goaltracker');

      // Track productUpdated events
      const productUpdates: string[] = [];
      store.when().productUpdated((p: any) => {
        const line = `[productUpdated] ${p.id} ${p.state} ${p.title || '(no title)'}`;
        console.log(line);
        productUpdates.push(line);
      });

      await store.initialize();
      await this.waitForStoreReady();
      await store.refresh();

      // Get products state
      const productsState = (store.products || []).map((p: any) => ({ id: p.id, state: p.state }));
      const productsLine = `[products] ${JSON.stringify(productsState)}`;
      console.log(productsLine);

      // Try to wait for valid products (but don't fail if timeout)
      try {
        await this.waitForValidProducts(IDS, 10000);
        console.log('✅ At least one product became valid');
      } catch {
        console.warn('⚠️ No products became valid within 10s');
      }

      const result = {
        canMakePayments: canPay,
        productUpdates: productUpdates.length > 0 ? productUpdates : ['(no productUpdated events)'],
        productsLine
      };

      console.log('🔬 [DEEP IAP PROBE] Results:', result);
      return result;

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error('❌ [DEEP IAP PROBE] Failed:', errorMsg);
      return {
        canMakePayments: false,
        productUpdates: [],
        productsLine: '[products] []',
        error: errorMsg
      };
    }
  }

  cancelSubscription(): { success: boolean; message: string } {
    return { success: false, message: "Subscription cancellation is handled through the App Store" }; // Placeholder
  }

  isCanceled(): boolean {
    return false; // Placeholder  
  }

  getCancellationEndDate(): Date | null {
    return null; // Placeholder
  }

  isSubscriptionActive(): boolean {
    return this.entitlement.isPro;
  }
}

export const nativePurchaseService = new NativePurchaseService();
