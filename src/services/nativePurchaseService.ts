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
      bundleId: 'com.invertly.goaltracker' // Verify this matches App Store Connect
    });

    // CRITICAL: Wait for store AND its methods to be fully loaded (logs showed pluginsLoaded:[])
    const waitForStore = async (maxWaitTime = 15000) => {
      const startTime = Date.now();
      
      while (Date.now() - startTime < maxWaitTime) {
        const windowStore = (window as any).store;
        const cdvPurchase = (window as any).CdvPurchase;
        
        // Check window.store first (most common location)
        if (windowStore && typeof windowStore.register === 'function') {
          // Verify it has essential methods loaded
          const requiredMethods = ['register', 'ready', 'when'];
          const hasAllMethods = requiredMethods.every(method => typeof windowStore[method] === 'function');
          
          if (hasAllMethods) {
            console.log('✅ Found fully loaded window.store with all required methods');
            return windowStore;
          } else {
            console.log('🔄 window.store has register but missing other methods, waiting...');
          }
        }
        
        // Check CdvPurchase.store as fallback
        if (cdvPurchase && cdvPurchase.store && typeof cdvPurchase.store.register === 'function') {
          const requiredMethods = ['register', 'ready', 'when'];
          const hasAllMethods = requiredMethods.every(method => typeof cdvPurchase.store[method] === 'function');
          
          if (hasAllMethods) {
            console.log('✅ Found fully loaded CdvPurchase.store with all required methods');
            return cdvPurchase.store;
          } else {
            console.log('🔄 CdvPurchase.store has register but missing other methods, waiting...');
          }
        }
        
        // Detailed logging for empty store objects (the actual issue from logs)
        if (windowStore && typeof windowStore === 'object') {
          const methodCount = Object.getOwnPropertyNames(windowStore).filter(prop => typeof windowStore[prop] === 'function').length;
          console.log('🔄 window.store exists but only has', methodCount, 'methods - plugins not loaded yet');
          
          // If store exists but is empty, try to trigger plugin loading
          if (methodCount === 0 && (window as any).cordova && (window as any).cordova.require) {
            try {
              console.log('🔄 Attempting to manually load cordova-plugin-purchase...');
              (window as any).cordova.require('cordova-plugin-purchase.CdvPurchase');
            } catch (e) {
              console.warn('⚠️ Manual plugin loading failed:', e);
            }
          }
        }
        
        // Log current state for debugging
        console.log('⏳ [IAP] Store loading status:', {
          hasWindowStore: !!windowStore,
          hasCdvPurchase: !!cdvPurchase,
          windowStoreMethods: windowStore ? Object.getOwnPropertyNames(windowStore).filter(prop => typeof windowStore[prop] === 'function').length : 0,
          cdvStoreMethods: (cdvPurchase && cdvPurchase.store) ? Object.getOwnPropertyNames(cdvPurchase.store).filter(prop => typeof cdvPurchase.store[prop] === 'function').length : 0,
          timeElapsed: Date.now() - startTime
        });
        
        await new Promise(resolve => setTimeout(resolve, 300)); // Shorter interval for faster detection
      }
      
      throw new Error('Timeout: cordova-plugin-purchase methods never loaded (store object exists but pluginsLoaded:[])');
    };

    store = await waitForStore();

    // Log store capabilities for debugging
    if (store) {
      console.log('🔍 [IAP] Store object analysis:', {
        storeType: typeof store,
        availableMethods: Object.getOwnPropertyNames(store).filter(prop => typeof store[prop] === 'function'),
        hasRegister: typeof store.register === 'function',
        hasRefresh: typeof store.refresh === 'function',
        hasOrder: typeof store.order === 'function',
        hasGet: typeof store.get === 'function',
        hasReady: typeof store.ready === 'function',
        hasInitialize: typeof store.initialize === 'function',
        constants: {
          PAID_SUBSCRIPTION: store.PAID_SUBSCRIPTION,
          DEBUG: store.DEBUG,
          ProductType: store.ProductType,
          Platform: store.Platform
        },
        storeSource: store === (window as any).CdvPurchase?.store ? 'CdvPurchase.store' : 'window.store'
      });
    }
  } catch (error) {
    console.error('❌ Failed to initialize Cordova store:', error);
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
  private environmentInfo: any = {};
  private lastProductDiagnostics: any = {};
  private deviceFingerprint: string = '';
  private lastNativeStatus: any = null;

  private generateDeviceFingerprint(): string {
    // Create a consistent device fingerprint for anonymous tracking
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx!.textBaseline = 'top';
    ctx!.font = '14px Arial';
    ctx!.fillText('Device fingerprint', 2, 2);
    
    const fingerprint = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      new Date().getTimezoneOffset().toString(),
      canvas.toDataURL()
    ].join('|');
    
    // Simple hash to create shorter fingerprint
    let hash = 0;
    for (let i = 0; i < fingerprint.length; i++) {
      const char = fingerprint.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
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
    
    // Persist last native status locally for UI diagnostics
    this.lastNativeStatus = nativeStatus;

    // Log to edge function without authentication requirement
    await iapLogger.nativeStatus({
      ...nativeStatus,
      deviceFingerprint // Include fingerprint for anonymous tracking
    });
  }

  async initialize(): Promise<void> {
    // ALWAYS wait for device ready first, before any native/web decisions
    await waitForDeviceReady();
    
    const testConfig = getTestModeConfig();
    
    // Unified environment logging
    const currentUrl = window.location.href;
    const hostname = window.location.hostname;
    const serverUrl = (window as any).Capacitor?.getServerUrl?.() || 'unknown';
    const bundleId = 'com.invertly.goaltracker';
    
    // More accurate native detection - check for real native capabilities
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
      detectionDetails: {
        hasRealCapacitor,
        hasRealCordova,
        isNativePlatformResult: isNativePlatform(),
        currentUrlCheck: currentUrl.includes('capacitor://'),
        windowCapacitor: typeof (window as any).Capacitor,
        windowCordova: typeof (window as any).cordova,
        windowDevice: typeof (window as any).device
      }
    });
    
    // Store environment info for diagnostics
    this.environmentInfo = {
      serverUrl: serverUrl === 'unknown' ? (currentUrl.includes('lovableproject.com') ? 'external' : 'bundled') : serverUrl,
      hostname,
      isNative,
      hasCapacitor: !!(window as any).Capacitor,
      hasCordova: !!(window as any).cordova,
      bundleId,
      platform: getPlatform(),
      timestamp: new Date().toISOString()
    };
    
    // Generate device fingerprint for anonymous tracking
    const deviceFingerprint = this.generateDeviceFingerprint();
    
    // Log initialization attempt with comprehensive data
    const initData = {
      isTestMode: testConfig.isTestMode,
      isNativePlatform: isNative,
      platform: getPlatform(),
      hasCapacitor: !!(window as any).Capacitor,
      hasCordova: !!(window as any).cordova,
      deviceFingerprint
    };
    
    await Promise.all([
      iapLogger.init(initData),
      iapDatabaseLogger.logInitialization(initData)
    ]);
    
    // Emit native status immediately after deviceready
    if (isNative) {
      await this.emitNativeStatus(deviceFingerprint);
    }
    
    if (this.isInitialized) {
      console.log('✅ Purchase service already initialized');
      return;
    }

    if (!isNative) {
      // Web environment only - use mock implementation
      console.log('🧪 Using mock native purchases (web environment)');
      console.log('🧪 Platform detection resulted in web - this is correct for browser testing');
      await this.loadMockProducts();
      await iapLogger.testMode({
        reason: 'web_environment',
        testConfig,
        platformDetection: {
          hasRealCapacitor,
          hasRealCordova,
          detectedPlatform: getPlatform(),
          currentUrl
        }
      });
      this.isInitialized = true;
      return;
    }
    
    // Try to initialize the store (only for native platforms) with detailed logging
    try {
      await Promise.all([
        iapDatabaseLogger.logEvent('store_initialization_start', {
          platform: getPlatform(),
          environment: this.environmentInfo
        }, this.environmentInfo),
        initializeCordovaStore()
      ]);
      
      await iapDatabaseLogger.logEvent('store_initialization_complete', {
        storeAvailable: !!store,
        storeType: store ? typeof store : 'null'
      }, this.environmentInfo);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await iapDatabaseLogger.logEvent('store_initialization_failed', {
        error: errorMessage,
        platform: getPlatform()
      }, this.environmentInfo, { error: errorMessage });
      console.error('❌ Store initialization failed:', error);
    }
    
    // Native apps should always use real IAP (sandbox or production)

    if (!store) {
      const debugInfo = {
        cordovaExists: !!(window as any).cordova,
        cdvPurchaseExists: !!(window as any).CdvPurchase,
        storeExists: !!(window as any).store,
        pluginsLoaded: Object.keys((window as any).cordova?.plugins || {}),
        isNative: isNativePlatform(),
        bundleId: 'com.invertly.goaltracker'
      };
      
      console.error('❌ CRITICAL: cordova-plugin-purchase not available after deviceready.');
      console.error('Debug info:', debugInfo);
      
      // Log to BOTH systems to ensure capture, including anonymous tracking
      await Promise.all([
        iapLogger.nativeNotAvailable({
          error: 'cordova_plugin_purchase_not_available',
          debugInfo,
          deviceFingerprint: this.deviceFingerprint
        }),
        iapDatabaseLogger.logEvent('native_not_available', {
          error: 'cordova_plugin_purchase_not_available',
          debugging: debugInfo,
          critical: 'PLUGIN_MISSING',
          solution: 'Run: npx cap sync ios',
          deviceFingerprint: this.deviceFingerprint
        }, this.environmentInfo, { 
          error: 'cordova-plugin-purchase not available after deviceready',
          debugInfo,
          fix_required: 'npx cap sync ios && rebuild TestFlight'
        })
      ]);
      
      // Also log the missing sync issue specifically
      await iapDatabaseLogger.logEvent('sync_required', {
        issue: 'cordova_plugin_missing_from_native_project',
        platform: getPlatform(),
        requiredAction: 'npx cap sync ios',
        evidence: debugInfo
      }, this.environmentInfo, {
        critical: 'Plugin declared in capacitor.config.ts but not in iOS project'
      });
      
      throw new Error('cordova-plugin-purchase not available - run: npx cap sync ios');
    }

    try {
      console.log('🚀 Initializing cordova-plugin-purchase...');
      
      // Validate store object has required methods before proceeding
      const storeValidationMethods = ['register'];
      const missingValidationMethods = storeValidationMethods.filter(method => typeof store[method] !== 'function');
      
      if (missingValidationMethods.length > 0) {
        const errorMsg = `Store object missing required methods: ${missingValidationMethods.join(', ')}`;
        console.error('❌ [IAP] Store validation failed:', errorMsg);
        console.error('Available methods:', Object.getOwnPropertyNames(store).filter(prop => typeof store[prop] === 'function'));
        
        await iapDatabaseLogger.logEvent('store_validation_failed', {
          missingMethods: missingValidationMethods,
          availableMethods: Object.getOwnPropertyNames(store).filter(prop => typeof store[prop] === 'function'),
          storeType: typeof store,
          storeKeys: Object.keys(store),
          error: errorMsg
        }, this.environmentInfo, { error: errorMsg });
        
        throw new Error(errorMsg);
      }
      
      console.log('✅ [IAP] Store validation passed - all required methods available');
      
      // Enable debug logging for detailed iOS debugging
      if (store.verbosity !== undefined) {
        store.verbosity = store.DEBUG || store.INFO || 'DEBUG';
        console.log('✅ [IAP] Debug logging enabled');
      }
      
      // Use cordova-plugin-purchase v13 API correctly
      const cdvPurchase = (window as any).CdvPurchase;
      const ProductType = cdvPurchase?.ProductType || store.ProductType || {};
      const Platform = cdvPurchase?.Platform || store.Platform || {};
      
      const currentPlatform = getPlatform();
      const platformConstant = currentPlatform === 'ios' 
        ? (Platform.APPLE_APPSTORE || 'ios-appstore')
        : (Platform.GOOGLE_PLAY || 'android-playstore');
      
      console.log('🔍 [IAP] Using v13 API with constants:', {
        currentPlatform,
        platformConstant,
        ProductType: Object.keys(ProductType),
        Platform: Object.keys(Platform),
        PAID_SUBSCRIPTION: ProductType.PAID_SUBSCRIPTION
      });
      
      // Register products with the store - v13 API
      console.log('📋 [IAP] Registering products with App Store:', {
        monthlyId: this.MONTHLY_PRODUCT_ID,
        annualId: this.ANNUAL_PRODUCT_ID,
        bundleId: 'com.invertly.goaltracker',
        platform: platformConstant,
        productType: ProductType.PAID_SUBSCRIPTION
      });
      
      const products = [
        { 
          id: this.MONTHLY_PRODUCT_ID, 
          type: ProductType.PAID_SUBSCRIPTION || 'paid subscription',
          platform: platformConstant
        },
        { 
          id: this.ANNUAL_PRODUCT_ID, 
          type: ProductType.PAID_SUBSCRIPTION || 'paid subscription',
          platform: platformConstant
        }
      ];
      
      store.register(products);

      // Set up event handlers before initializing the store
      this.setupEventHandlers();
      
      await iapDatabaseLogger.logEvent('store_handlers_setup', {
        handlersRegistered: true
      }, this.environmentInfo);

      // Initialize the store using v13 API
      if (typeof store.initialize === 'function') {
        console.log('⚙️  [IAP] Calling store.initialize for platform:', platformConstant);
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
        console.log('⚙️  [IAP] store.initialize not available, falling back to refresh()');
        store.refresh();
      }

      // Ready the store and wait for it with database logging
      console.log('⏳ [IAP] Waiting for store to be ready...');
      await iapDatabaseLogger.logEvent('store_ready_wait_start', {}, this.environmentInfo);
      
      if (typeof store.ready === 'function') {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            console.error('❌ [IAP] Store ready timeout after 30s');
            reject(new Error('Store ready timeout after 30 seconds'));
          }, 30000); // Increased timeout to 30s
          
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

      // Load product information with retry logic
      await this.loadProductsWithRetry();

      this.isInitialized = true;
      console.log('✅ cordova-plugin-purchase initialized successfully');
      
      // Check existing entitlements on startup
      await this.restorePurchases();
    } catch (error) {
      console.error('❌ Failed to initialize cordova-plugin-purchase:', error);
      
      // For debugging - log detailed error info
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
    
    // Set up validator for server-side verification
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
        callback({ ok: false, error: error.message });
      }
    };

    // Enhanced error logging
    store.error((error: any) => {
      console.error('[IAP ERROR]', error.code, error.message);
    });

    // Log all product state changes
      store.when('product').updated((product: any) => {
        console.log('[IAP]', product.id, 'state:', product.state);
        try {
          const owned = (typeof store.owned === 'function')
            ? store.owned(product)
            : !!product?.owned || product?.state === 'owned' || product?.state === 'approved';
          if (owned) {
            const planType = product.id === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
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
      
      // CRITICAL: Call verify() to trigger server validation
      product.verify();
    });

    // 2) VERIFIED: Server said OK, now finish transaction and unlock
    store.when('product').verified(async (product: any) => {
      console.log('[IAP] verified', product.id);
      
      try {
        // Determine plan type
        const planType = product.id === this.ANNUAL_PRODUCT_ID ? 'pro_annual' : 'pro_monthly';
        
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

    // 3) OWNED: handled via 'updated' event (v13). We check ownership using store.owned(product)


    // Handle purchase errors
    store.when('product').error(async (error: any) => {
      console.error('[IAP] Product error:', error);
      await iapLogger.purchaseError({
        error: error.message || String(error),
        code: error.code,
        phase: 'product_error'
      });
    });

    // Handle cancelled purchases
    store.when('product').cancelled(async (product: any) => {
      console.log('[IAP] Purchase cancelled:', product.id);
      await iapLogger.purchaseCancelled({
        productId: product.id,
        state: product.state
      });
    });
  }

  private async loadProductsWithRetry(): Promise<void> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`🔄 [IAP] Loading products (attempt ${attempt}/3)...`);
        await this.loadProducts();
        console.log('✅ [IAP] Products loaded successfully');
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.warn(`❌ [IAP] Product loading attempt ${attempt} failed:`, error);
        
        if (attempt < 3) {
          const delay = attempt * 2000; // 2s, 4s delays
          console.log(`⏳ [IAP] Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // If all attempts failed, try graceful degradation
    console.error('❌ [IAP] All product loading attempts failed, attempting graceful degradation');
    await this.loadProductsGraceful();
  }

  private async loadProductsGraceful(): Promise<void> {
    if (!store) {
      console.warn('❌ Store not available - using empty product list');
      this.products = [];
      return;
    }

    try {
      console.log('🔄 [IAP] Graceful product loading - allowing partial success...');
      
      const monthlyProduct = store.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = store.get(this.ANNUAL_PRODUCT_ID);

      console.log('🔍 [IAP] Product states for graceful loading:', {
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

      this.products = [];

      // Add valid products only - allow partial success
      if (monthlyProduct?.valid) {
        this.products.push({
          identifier: this.MONTHLY_PRODUCT_ID,
          title: monthlyProduct.title || 'Monthly Pro Plan',
          price: monthlyProduct.price || 0,
          priceString: monthlyProduct.price_display || this.formatPrice(monthlyProduct.priceMicros || 0, monthlyProduct.currency || 'USD'),
          duration: 'month'
        });
        console.log('✅ [IAP] Monthly product added');
      } else {
        console.warn('⚠️ [IAP] Monthly product not valid - skipping');
      }

      if (annualProduct?.valid) {
        this.products.push({
          identifier: this.ANNUAL_PRODUCT_ID,
          title: annualProduct.title || 'Annual Pro Plan',
          price: annualProduct.price || 0,
          priceString: annualProduct.price_display || this.formatPrice(annualProduct.priceMicros || 0, annualProduct.currency || 'USD'),
          duration: 'year'
        });
        console.log('✅ [IAP] Annual product added');
      } else {
        console.warn('⚠️ [IAP] Annual product not valid - skipping');
      }

      console.log(`🎯 [IAP] Graceful loading completed: ${this.products.length}/2 products available`);
      
      if (this.products.length === 0) {
        console.error('❌ [IAP] No products available - this indicates an App Store Connect configuration issue');
        throw new Error('No valid products found. Check Bundle ID and App Store Connect configuration.');
      }

      const productLoadData = {
        success: true,
        productsCount: this.products.length,
        gracefulMode: true,
        monthlyValid: monthlyProduct?.valid,
        annualValid: annualProduct?.valid
      };
      
      await Promise.all([
        iapLogger.productLoad(productLoadData),
        iapDatabaseLogger.logProductLoad(productLoadData),
        iapDatabaseLogger.logProductDiagnostics({
          monthly: monthlyProduct,
          annual: annualProduct
        })
      ]);
    } catch (error) {
      console.error('❌ [IAP] Even graceful product loading failed:', error);
      this.products = [];
      throw error;
    }
  }

  private async loadProducts(): Promise<void> {
    if (!store) {
      console.warn('❌ Store not available - products cannot be loaded');
      await iapLogger.productLoad({ 
        success: false, 
        error: 'Store not available' 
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

      await iapLogger.productLoad({ stage: 'store_ready' });

      // Request products from the store
      console.log('🔍 [IAP] Requesting products from App Store:', {
        monthly_id: this.MONTHLY_PRODUCT_ID,
        annual_id: this.ANNUAL_PRODUCT_ID,
        bundleId: 'com.invertly.goaltracker'
      });
      
      const monthlyProduct = store.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = store.get(this.ANNUAL_PRODUCT_ID);

      const productDiagnostics = {
        monthlyProduct: {
          exists: !!monthlyProduct,
          valid: monthlyProduct?.valid,
          state: monthlyProduct?.state,
          title: monthlyProduct?.title,
          price: monthlyProduct?.price,
          priceString: monthlyProduct?.price_display,
          error: monthlyProduct?.error
        },
        annualProduct: {
          exists: !!annualProduct,
          valid: annualProduct?.valid,
          state: annualProduct?.state,
          title: annualProduct?.title,
          price: annualProduct?.price,
          priceString: annualProduct?.price_display,
          error: annualProduct?.error
        },
        storeInfo: {
          hasStore: !!store,
          storeError: (store as any)?.error,
          storeReady: (store as any)?.ready
        }
      };
      
      // Store for diagnostics
      this.lastProductDiagnostics = productDiagnostics;
      
      console.log('🔍 [IAP] Raw products received from App Store:', productDiagnostics);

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

      // Strict validation - both products must be valid
      if (!monthlyProduct || !monthlyProduct.valid || !annualProduct || !annualProduct.valid) {
        const detailedError = {
          monthly: {
            exists: !!monthlyProduct,
            valid: monthlyProduct?.valid,
            state: monthlyProduct?.state,
            error: monthlyProduct?.error,
            title: monthlyProduct?.title,
            price: monthlyProduct?.price
          },
          annual: {
            exists: !!annualProduct,
            valid: annualProduct?.valid,
            state: annualProduct?.state,
            error: annualProduct?.error,
            title: annualProduct?.title,
            price: annualProduct?.price
          },
          environment: this.environmentInfo,
          bundleId: 'com.invertly.goaltracker',
          troubleshootingHints: [
            '🔍 CRITICAL CHECKS:',
            `• Bundle ID: Ensure App Store Connect products use exactly "com.invertly.goaltracker"`,
            `• Product Status: Both ${this.MONTHLY_PRODUCT_ID} and ${this.ANNUAL_PRODUCT_ID} must be "Ready for Sale"`,
            '• Build Type: Ensure this is a native TestFlight/App Store build, not web preview',
            '• Tester Account: Sign out of personal Apple ID, use dedicated sandbox tester account',
            '• Agreements: Verify Paid Apps Agreement is active in App Store Connect',
            '• Server URL: Should show "bundled" not external hostname',
            '',
            `📱 Current Environment: ${this.environmentInfo.isNative ? 'Native App' : 'Web Browser'}`,
            `🌐 Server URL: ${this.environmentInfo.serverUrl}`,
            `📦 Bundle ID: ${this.environmentInfo.bundleId}`
          ]
        };
        
        const errorMsg = `Products invalid from App Store Connect. Monthly valid: ${monthlyProduct?.valid}, Annual valid: ${annualProduct?.valid}`;
        console.error('❌ [IAP] Product validation failed:', detailedError);
        console.error('💡 Troubleshooting hints:', detailedError.troubleshootingHints.join('\n'));
        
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
    if (!isNativePlatform() || !store) {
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
      hasStore: !!store,
      platform: testConfig.platform
    });
    
    const purchaseStartData = {
      productId: productIdentifier,
      testMode: testConfig.isTestMode,
      isNative: isNativePlatform(),
      hasStore: !!store,
      platform: testConfig.platform,
      deviceFingerprint: this.deviceFingerprint
    };
    
    await Promise.all([
      iapLogger.purchaseStart(purchaseStartData),
      iapDatabaseLogger.startPurchaseAttempt(productIdentifier, {
        testMode: testConfig.isTestMode,
        deviceFingerprint: this.deviceFingerprint
      })
    ]);
    
    await Promise.all([
      iapLogger.purchaseStart(purchaseStartData),
      iapDatabaseLogger.startPurchaseAttempt(productIdentifier, {
        ...purchaseStartData,
        ...this.environmentInfo
      })
    ]);
    
    if (!isNativePlatform() || !store) {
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

    // Require authenticated user for native purchases to ensure validator succeeds
    const { data: { session } } = await supabase.auth.getSession();
    if (isNativePlatform() && (!session || !session.access_token)) {
      const msg = 'User not authenticated - please sign in before purchasing.';
      console.warn('⚠️ [IAP]', msg);
      await iapLogger.purchaseError({ reason: 'not_authenticated', message: msg, productId: productIdentifier });
      return { ok: false, error: 'not_authenticated', message: msg };
    }

    try {
      console.log('🛒 STARTING REAL PURCHASE:', productIdentifier);
      
      // Verify product exists and is valid
      const product = store.get(productIdentifier);
      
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
      console.log('🛒 [IAP] Available methods on store:', Object.getOwnPropertyNames(store));
      
      // Critical check before calling order
      if (typeof store.order !== 'function') {
        throw new Error('store.order is not available - plugin not properly loaded');
      }
      
      // Call order to show Apple's purchase sheet
      console.log('🛒 [IAP] Calling store.order() now...');
      const result = store.order(productIdentifier);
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
    
    if (!isNativePlatform() || !store) {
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
      store.refresh();
      
      // Check for owned products
      let hasActivePurchase = false;
      let activePlan: 'pro_monthly' | 'pro_annual' | undefined;

      const monthlyProduct = store.get(this.MONTHLY_PRODUCT_ID);
      const annualProduct = store.get(this.ANNUAL_PRODUCT_ID);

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
    
    if (!isNativePlatform() || !store) {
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

  // Diagnostic methods
  getEnvironmentInfo() {
    return this.environmentInfo;
  }
  
  getLastProductDiagnostics() {
    return this.lastProductDiagnostics;
  }
  
  getDiagnosticsSnapshot() {
    return {
      environment: this.environmentInfo,
      products: this.lastProductDiagnostics,
      entitlement: this.entitlement,
      currentProducts: this.products,
      isInitialized: this.isInitialized,
      timestamp: new Date().toISOString(),
      testMode: getTestModeConfig()
    };
  }

  getLastNativeStatus() {
    return this.lastNativeStatus;
  }

  isPluginAvailable(): boolean {
    return !!((window as any).store || (window as any).CdvPurchase || this.lastNativeStatus?.storeExists || this.lastNativeStatus?.cdvPurchaseExists);
  }

  async preflight() {
    const isNative = !!(window as any).Capacitor || !!(window as any).cordova || isNativePlatform();
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }
    } catch (e) {
      console.warn('⚠️ Preflight: initialize failed or not fully ready. Continuing diagnostics...', e);
    }

    const hasStore = !!store;
    const monthly = hasStore ? store.get(this.MONTHLY_PRODUCT_ID) : null;
    const annual = hasStore ? store.get(this.ANNUAL_PRODUCT_ID) : null;
    const pluginPresent = hasStore || this.lastNativeStatus?.storeExists || this.lastNativeStatus?.cdvPurchaseExists;

    const result = {
      environment: this.environmentInfo,
      isNative,
      hasStore,
      pluginPresent,
      storeMethods: hasStore ? Object.getOwnPropertyNames(store).filter(k => typeof (store as any)[k] === 'function') : [],
      products: {
        monthly: monthly ? {
          id: monthly.id,
          valid: monthly.valid,
          state: monthly.state,
          canPurchase: monthly.canPurchase,
          owned: monthly.owned,
          title: monthly.title,
          price: monthly.price
        } : 'not found',
        annual: annual ? {
          id: annual.id,
          valid: annual.valid,
          state: annual.state,
          canPurchase: annual.canPurchase,
          owned: annual.owned,
          title: annual.title,
          price: annual.price
        } : 'not found'
      }
    };

    // Log comprehensive preflight to database
    await iapDatabaseLogger.logEvent('preflight_check', result, this.environmentInfo);
    
    console.log('🛫 IAP Preflight:', result);
    return result;
  }

  // Get comprehensive diagnostics from database
  async getDatabaseDiagnostics() {
    return await iapDatabaseLogger.createDiagnosticsSnapshot();
  }

  // Get recent database logs
  async getRecentDatabaseLogs() {
    return await iapDatabaseLogger.getRecentLogs(4); // Last 4 hours
  }

  // Re-check products with enhanced diagnostics and logging
  async recheckProducts() {
    try {
      console.log('🔄 Re-checking products with enhanced diagnostics...');
      
      if (!store) {
        const error = 'Store not available - plugin may be missing';
        await iapLogger.productLoad({ error, phase: 'recheck' });
        throw new Error(error);
      }

      // Force refresh the store
      store.refresh();
      
      // Wait for products to load
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const monthly = store.get(this.MONTHLY_PRODUCT_ID);
      const annual = store.get(this.ANNUAL_PRODUCT_ID);
      
      // Get invalid product IDs if any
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
      
      // Log detailed invalid product information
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
      
      // Log to database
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

  constructor() {
    this.loadPersistedEntitlement();
  }
}

export const nativePurchaseService = new NativePurchaseService();