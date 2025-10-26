import { supabase } from '@/integrations/supabase/client';
import { revenueCatService } from './revenueCatService';
import { isNativePlatform } from './platformDetection';
import { getTestModeConfig } from './testModeConfig';

export interface UnifiedSubscription {
  isActive: boolean;
  type: 'native' | 'stripe' | 'none';
  tier: 'monthly' | 'annual' | null;
  endDate: Date | null;
  source: 'ios' | 'android' | 'web';
  metadata?: any;
}

export interface SubscriptionStatus {
  id: string;
  status: string;
  price_id: string;
  current_period_end: string;
  interval: string;
  unit_amount: number;
  currency: string;
  product_name: string;
  cancel_at_period_end: boolean;
}

class UnifiedSubscriptionService {
  private isInitialized = false;
  private currentSubscription: UnifiedSubscription = {
    isActive: false,
    type: 'none',
    tier: null,
    endDate: null,
    source: 'web',
    metadata: null
  };

  private lastRefresh = 0;
  private readonly REFRESH_DEBOUNCE_MS = 1000; // Reduced from 5s to 1s for faster UI updates
  private readonly CACHE_EXPIRY_MS = 30 * 60 * 1000;

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('🔄 Initializing Unified Subscription Service (RevenueCat + Stripe)...');
    
    try {
      // RevenueCat is initialized in SubscriptionContext
      await this.checkSubscriptionStatus();
      this.isInitialized = true;
      console.log('✅ Unified Subscription Service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize subscription service:', error);
    }
  }

  async checkSubscriptionStatus(forceRefresh = false): Promise<UnifiedSubscription> {
    
    if (!forceRefresh && this.isCacheValid()) {
      console.log('📱 Using cached subscription status');
      return this.currentSubscription;
    }

    // Skip debounce when a force refresh is requested (e.g., after purchase-completed)
    const now = Date.now();
    if (!forceRefresh && (now - this.lastRefresh < this.REFRESH_DEBOUNCE_MS)) {
      console.log('🔄 Subscription check debounced');
      return this.currentSubscription;
    }
    this.lastRefresh = now;

    console.log('🔍 === UNIFIED SUBSCRIPTION CHECK STARTED ===');
    
    const testConfig = getTestModeConfig();
    const isNative = isNativePlatform();
    
    console.log('🔍 Environment:', {
      isTestMode: testConfig.isTestMode,
      isNative,
      platform: testConfig.platform
    });

    try {
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        console.log('❌ No authenticated user');
        this.updateSubscription({
          isActive: false,
          type: 'none',
          tier: null,
          endDate: null,
          source: 'web'
        });
        return this.currentSubscription;
      }

      
      if (testConfig.isTestMode || isNative) {
        console.log('🔍 Checking native subscriptions...');
        const nativeResult = await this.checkNativeSubscription();
        if (nativeResult.isActive) {
          console.log('✅ Active native subscription found');
          return nativeResult;
        }
      }

      
      console.log('🔍 Checking Stripe subscriptions...');
      const stripeResult = await this.checkStripeSubscription();
      if (stripeResult.isActive) {
        console.log('✅ Active Stripe subscription found');
        return stripeResult;
      }

      
      console.log('📭 No active subscriptions found');
      this.updateSubscription({
        isActive: false,
        type: 'none',
        tier: null,
        endDate: null,
        source: testConfig.platform as 'ios' | 'android' | 'web'
      });

      return this.currentSubscription;
    } catch (error) {
      console.error('❌ Subscription check error:', error);
      this.updateSubscription({
        isActive: false,
        type: 'none',
        tier: null,
        endDate: null,
        source: 'web'
      });
      return this.currentSubscription;
    }
  }

  private async checkNativeSubscription(): Promise<UnifiedSubscription> {
    try {
      console.log('🔍 Checking RevenueCat subscription status...');
      
      // Get customer info from RevenueCat
      const customerInfo = await revenueCatService.getCustomerInfo();
      
      if (!customerInfo) {
        console.log('❌ No RevenueCat customer info available');
        return {
          isActive: false,
          type: 'none',
          tier: null,
          endDate: null,
          source: 'web'
        };
      }

      // Check for 'pro' entitlement
      const hasProEntitlement = revenueCatService.hasActiveEntitlement('pro');
      
      if (hasProEntitlement) {
        const activeEntitlements = Object.values(customerInfo.entitlements.active);
        const proEntitlement = activeEntitlements[0] as any;
        
        // Determine tier from product ID
        const productId = proEntitlement?.productIdentifier || '';
        const tier = productId.includes('annual') || productId.includes('year') ? 'annual' : 'monthly';
        
        const subscription: UnifiedSubscription = {
          isActive: true,
          type: 'native',
          tier,
          endDate: proEntitlement?.expirationDate ? new Date(proEntitlement.expirationDate) : null,
          source: 'ios', // RevenueCat handles both iOS and Android
          metadata: {
            productId,
            willRenew: proEntitlement?.willRenew,
            store: proEntitlement?.store
          }
        };

        console.log('✅ Active RevenueCat subscription found:', subscription);
        this.updateSubscription(subscription);
        return subscription;
      }
    } catch (error) {
      console.error('❌ RevenueCat subscription check failed:', error);
    }

    return {
      isActive: false,
      type: 'none',
      tier: null,
      endDate: null,
      source: 'web'
    };
  }

  private async checkStripeSubscription(): Promise<UnifiedSubscription> {
    try {
      const { data, error } = await supabase.functions.invoke('check-subscription');
      
      if (error) {
        console.error('❌ Stripe check failed:', error);
        return {
          isActive: false,
          type: 'none',
          tier: null,
          endDate: null,
          source: 'web'
        };
      }

      if (data?.subscribed) {
        const tier = data.subscription_tier === 'annual' ? 'annual' : 'monthly';
        const endDate = data.subscription_end ? new Date(data.subscription_end) : null;

        const subscription: UnifiedSubscription = {
          isActive: true,
          type: 'stripe',
          tier,
          endDate,
          source: 'web',
          metadata: {
            stripeData: data
          }
        };

        this.updateSubscription(subscription);
        return subscription;
      }
    } catch (error) {
      console.error('❌ Stripe subscription check failed:', error);
    }

    return {
      isActive: false,
      type: 'none',
      tier: null,
      endDate: null,
      source: 'web'
    };
  }

  private updateSubscription(subscription: UnifiedSubscription): void {
    const previousState = { ...this.currentSubscription };
    this.currentSubscription = subscription;

    
    try {
      localStorage.setItem('unified_subscription', JSON.stringify({
        ...subscription,
        lastUpdated: new Date().toISOString()
      }));
    } catch (error) {
      console.warn('❌ Failed to persist subscription state:', error);
    }

    console.log('💾 Subscription State Updated:', {
      previous: previousState,
      current: this.currentSubscription
    });
  }

  private loadPersistedSubscription(): void {
    try {
      const stored = localStorage.getItem('unified_subscription');
      if (stored) {
        const parsed = JSON.parse(stored);
        const lastUpdated = new Date(parsed.lastUpdated || 0);
        const now = new Date();
        const ageMs = now.getTime() - lastUpdated.getTime();
        
        
        if (ageMs < this.CACHE_EXPIRY_MS) {
          this.currentSubscription = {
            isActive: parsed.isActive || false,
            type: parsed.type || 'none',
            tier: parsed.tier || null,
            endDate: parsed.endDate ? new Date(parsed.endDate) : null,
            source: parsed.source || 'web',
            metadata: parsed.metadata
          };
          console.log('📱 Loaded cached subscription state:', this.currentSubscription);
        }
      }
    } catch (error) {
      console.warn('❌ Failed to load persisted subscription:', error);
    }
  }

  private isCacheValid(): boolean {
    try {
      const stored = localStorage.getItem('unified_subscription');
      if (!stored) return false;

      const parsed = JSON.parse(stored);
      const lastUpdated = new Date(parsed.lastUpdated || 0);
      const now = new Date();
      const ageMs = now.getTime() - lastUpdated.getTime();

      return ageMs < this.CACHE_EXPIRY_MS;
    } catch (error) {
      console.warn('❌ Failed to check cache validity:', error);
      return false;
    }
  }

  
  getCurrentSubscription(): UnifiedSubscription {
    return { ...this.currentSubscription };
  }

  isSubscribed(): boolean {
    return this.currentSubscription.isActive;
  }

  getSubscriptionTier(): 'monthly' | 'annual' | null {
    return this.currentSubscription.tier;
  }

  getSubscriptionType(): 'native' | 'stripe' | 'none' {
    return this.currentSubscription.type;
  }

  
  getSubscriptionStatus(): SubscriptionStatus | null {
    if (!this.currentSubscription.isActive) return null;

    return {
      id: this.currentSubscription.type === 'native' ? 'native-subscription' : 'stripe-subscription',
      status: 'active',
      price_id: this.currentSubscription.tier === 'annual' ? 'pro_annual' : 'pro_monthly',
      current_period_end: this.currentSubscription.endDate?.toISOString() || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      interval: this.currentSubscription.tier === 'annual' ? 'year' : 'month',
      unit_amount: this.currentSubscription.tier === 'annual' ? 999 : 299,
      currency: 'usd',
      product_name: 'Pro Plan',
      cancel_at_period_end: this.currentSubscription.metadata?.canceled || false
    };
  }

  async refreshSubscription(): Promise<UnifiedSubscription> {
    return await this.checkSubscriptionStatus(true);
  }

  // Clear cache to force fresh subscription check
  clearCache(): void {
    console.log('🗑️ Clearing subscription cache');
    try {
      localStorage.removeItem('unified_subscription');
      this.lastRefresh = 0;
      console.log('✅ Cache cleared successfully');
    } catch (error) {
      console.warn('❌ Failed to clear cache:', error);
    }
  }

  // Called by purchase completion handlers
  async onPurchaseCompleted(): Promise<UnifiedSubscription> {
    console.log('🛒 Purchase completed, clearing cache and checking subscription...');
    this.clearCache(); // Clear cache before checking
    return await this.checkSubscriptionStatus(true);
  }

  
  async validatePremiumAccess(): Promise<boolean> {
    const subscription = await this.checkSubscriptionStatus(true); 
    return subscription.isActive;
  }

  destructor(): void {
    
  }

  constructor() {
    this.loadPersistedSubscription();
  }
}

export const unifiedSubscriptionService = new UnifiedSubscriptionService();