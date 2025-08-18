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
  currentPlan?: 'pro_monthly' | 'pro_annual'; // Track which plan user has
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
      console.log('🛒 PURCHASE FLOW:', {
        productId: productIdentifier,
        testMode: testConfig.isTestMode,
        platform: testConfig.platform
      });
      
      // Mock purchase result for testing
      const result = { receipt: 'mock_receipt_' + Date.now() };

      if (result.receipt) {
        // Purchase successful - update entitlement with specific plan
        this.updateEntitlement(true, productIdentifier as 'pro_monthly' | 'pro_annual');
        console.log('✅ Purchase successful:', productIdentifier, testConfig.isTestMode ? '(TEST MODE)' : '(NATIVE)');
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

      this.updateEntitlement(hasActivePurchase, this.entitlement.currentPlan);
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

  private updateEntitlement(isPro: boolean, currentPlan?: 'pro_monthly' | 'pro_annual'): void {
    this.entitlement = {
      isPro,
      source: getPlatform(),
      lastChecked: new Date(),
      currentPlan: isPro ? currentPlan : undefined
    };
    
    // Persist to localStorage for web compatibility and quick access
    try {
      localStorage.setItem('entitlement', JSON.stringify(this.entitlement));
      console.log('🔄 Entitlement updated:', this.entitlement);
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
        
        // Check if subscription should expire due to cancellation
        if (this.isCanceled()) {
          const endDate = this.getCancellationEndDate();
          if (endDate && new Date() > endDate) {
            // Subscription period has ended, downgrade to free
            this.updateEntitlement(false);
            // Clear cancellation flags
            localStorage.removeItem('subscription_canceled');
            localStorage.removeItem('subscription_end_date');
          }
        }
      }
    } catch (error) {
      console.warn('Failed to load persisted entitlement:', error);
    }
  }

  async cancelSubscription(): Promise<{ success: boolean; message: string }> {
    const testConfig = getTestModeConfig();
    const shouldAllowCancel = isNativePlatform() || testConfig.isTestMode;
    
    if (!shouldAllowCancel) {
      throw new Error('Subscription management is only available on native platforms');
    }

    try {
      console.log('🚫 CANCEL SUBSCRIPTION:', {
        testMode: testConfig.isTestMode,
        platform: testConfig.platform,
        currentPlan: this.entitlement.currentPlan
      });

      if (testConfig.isTestMode) {
        // Test mode: mark as canceled but keep active until end of period
        const endOfPeriod = new Date();
        endOfPeriod.setDate(endOfPeriod.getDate() + 30); // Simulate 30 days remaining
        
        // Update entitlement to show canceled but still active
        this.entitlement = {
          ...this.entitlement,
          // Keep isPro true until end of period
          isPro: true,
          lastChecked: new Date()
        };
        
        // Store cancellation info in localStorage
        try {
          localStorage.setItem('subscription_canceled', 'true');
          localStorage.setItem('subscription_end_date', endOfPeriod.toISOString());
          localStorage.setItem('entitlement', JSON.stringify(this.entitlement));
        } catch (error) {
          console.warn('Failed to persist cancellation state:', error);
        }
        
        console.log('✅ Subscription marked as canceled but remains active until end of period');
        return {
          success: true,
          message: 'Subscription canceled. You\'ll keep access until the end of your billing period.'
        };
      } else {
        // Native mode: provide instructions for platform-specific cancellation
        const platform = getPlatform();
        const instructions = platform === 'ios' 
          ? 'Go to Settings > [Your Name] > Subscriptions on your iOS device to cancel'
          : 'Go to Google Play Store > Menu > Subscriptions on your Android device to cancel';
        
        return {
          success: true,
          message: instructions
        };
      }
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