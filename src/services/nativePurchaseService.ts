import { CapacitorPurchases } from '@capgo/capacitor-purchases';
import { isNativePlatform, getPlatform } from './platformDetection';
import { getTestModeConfig } from './testModeConfig';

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
}

class NativePurchaseService {
  private isInitialized = false;
  private entitlement: Entitlement = {
    isPro: false,
    source: 'web',
    lastChecked: new Date()
  };

  // Product IDs - these need to match your App Store Connect / Google Play Console
  private readonly MONTHLY_PRODUCT_ID = 'pro_monthly';
  private readonly ANNUAL_PRODUCT_ID = 'pro_annual';

  async initialize(): Promise<void> {
    const testConfig = getTestModeConfig();
    const shouldInitialize = isNativePlatform() || testConfig.isTestMode;
    
    if (!shouldInitialize || this.isInitialized) {
      if (testConfig.isTestMode) {
        console.log('Test mode - using mock native purchases');
        this.isInitialized = true;
      }
      return;
    }

    try {
      if (isNativePlatform()) {
        await CapacitorPurchases.setup({ 
          apiKey: "dummy-key" // Not needed for native purchases
        });
      }
      this.isInitialized = true;
      console.log('Native purchases initialized successfully');
      
      // Check existing entitlements on startup
      await this.restorePurchases();
    } catch (error) {
      console.error('Failed to initialize native purchases:', error);
      throw error;
    }
  }

  async getProducts(): Promise<NativeProduct[]> {
    const testConfig = getTestModeConfig();
    const shouldShowProducts = isNativePlatform() || testConfig.isTestMode;
    
    if (!shouldShowProducts) {
      throw new Error('Native purchases are only available on native platforms');
    }

    try {
      // Return mock products for testing (both web test mode and native)
      return [
        {
          identifier: this.MONTHLY_PRODUCT_ID,
          title: 'Monthly Pro Plan',
          price: 9.99,
          priceString: '$9.99',
          duration: 'month'
        },
        {
          identifier: this.ANNUAL_PRODUCT_ID,
          title: 'Annual Pro Plan',
          price: 99.99,
          priceString: '$99.99',
          duration: 'year'
        }
      ];
    } catch (error) {
      console.error('Failed to get products:', error);
      throw error;
    }
  }

  async purchaseProduct(productIdentifier: string): Promise<any> {
    const testConfig = getTestModeConfig();
    const shouldAllowPurchase = isNativePlatform() || testConfig.isTestMode;
    
    if (!shouldAllowPurchase) {
      throw new Error('Native purchases are only available on native platforms');
    }

    try {
      // Mock purchase result for testing
      const result = { receipt: 'mock_receipt_' + Date.now() };

      if (result.receipt) {
        // Purchase successful - update entitlement
        this.updateEntitlement(true);
        console.log('Purchase successful:', productIdentifier, testConfig.isTestMode ? '(TEST MODE)' : '(NATIVE)');
      }

      return result;
    } catch (error) {
      console.error('Failed to purchase product:', error);
      throw error;
    }
  }

  async restorePurchases(): Promise<boolean> {
    const testConfig = getTestModeConfig();
    const shouldAllowRestore = isNativePlatform() || testConfig.isTestMode;
    
    if (!shouldAllowRestore) {
      console.log('Not on native platform and not in test mode, skipping restore');
      return false;
    }

    try {
      // Mock restore for testing - in real implementation this would restore actual purchases
      const hasActivePurchase = this.entitlement.isPro; // Use current cached entitlement

      this.updateEntitlement(hasActivePurchase);
      console.log('Purchases restored, isPro:', hasActivePurchase, testConfig.isTestMode ? '(TEST MODE)' : '(NATIVE)');
      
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

  private updateEntitlement(isPro: boolean): void {
    this.entitlement = {
      isPro,
      source: getPlatform(),
      lastChecked: new Date()
    };
    
    // Persist to localStorage for web compatibility and quick access
    try {
      localStorage.setItem('entitlement', JSON.stringify(this.entitlement));
    } catch (error) {
      console.warn('Failed to persist entitlement to localStorage:', error);
    }
  }

  private loadPersistedEntitlement(): void {
    try {
      const stored = localStorage.getItem('entitlement');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.entitlement = {
          ...parsed,
          lastChecked: new Date(parsed.lastChecked)
        };
      }
    } catch (error) {
      console.warn('Failed to load persisted entitlement:', error);
    }
  }

  private mapDurationFromIdentifier(identifier: string): string {
    if (identifier.toLowerCase().includes('monthly') || identifier.toLowerCase().includes('month')) {
      return 'month';
    }
    if (identifier.toLowerCase().includes('annual') || identifier.toLowerCase().includes('year')) {
      return 'year';
    }
    return 'month'; // Default fallback
  }

  // Initialize persisted entitlement on service creation
  constructor() {
    this.loadPersistedEntitlement();
  }
}

export const nativePurchaseService = new NativePurchaseService();