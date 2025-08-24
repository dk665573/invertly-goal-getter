import { supabase } from '@/integrations/supabase/client';
import { nativePurchaseService, Entitlement } from './nativePurchaseService';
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

  private refreshInterval: NodeJS.Timeout | null = null;
  private lastRefresh = 0;
  private readonly REFRESH_DEBOUNCE_MS = 5000; // 5 seconds
  private readonly AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('🔄 Initializing Unified Subscription Service...');
    
    try {
      await nativePurchaseService.initialize();
      await this.checkSubscriptionStatus();
      this.setupAutoRefresh();
      this.isInitialized = true;
      console.log('✅ Unified Subscription Service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize subscription service:', error);
    }
  }

  async checkSubscriptionStatus(): Promise<UnifiedSubscription> {
    // Debounce rapid calls
    const now = Date.now();
    if (now - this.lastRefresh < this.REFRESH_DEBOUNCE_MS) {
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
      // Check authentication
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

      // Priority 1: Native subscriptions (when available)
      if (testConfig.isTestMode || isNative) {
        console.log('🔍 Checking native subscriptions...');
        const nativeResult = await this.checkNativeSubscription();
        if (nativeResult.isActive) {
          console.log('✅ Active native subscription found');
          return nativeResult;
        }
      }

      // Priority 2: Stripe subscriptions (web or fallback)
      console.log('🔍 Checking Stripe subscriptions...');
      const stripeResult = await this.checkStripeSubscription();
      if (stripeResult.isActive) {
        console.log('✅ Active Stripe subscription found');
        return stripeResult;
      }

      // No active subscriptions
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
      await nativePurchaseService.restorePurchases();
      const entitlement = nativePurchaseService.getEntitlement();
      const isActive = nativePurchaseService.isSubscriptionActive();

      if (isActive) {
        const tier = entitlement.currentPlan === 'pro_annual' ? 'annual' : 'monthly';
        const isCanceled = nativePurchaseService.isCanceled();
        const endDate = nativePurchaseService.getCancellationEndDate();

        const subscription: UnifiedSubscription = {
          isActive: true,
          type: 'native',
          tier,
          endDate,
          source: entitlement.source,
          metadata: {
            plan: entitlement.currentPlan,
            canceled: isCanceled,
            lastChecked: entitlement.lastChecked
          }
        };

        this.updateSubscription(subscription);
        return subscription;
      }
    } catch (error) {
      console.error('❌ Native subscription check failed:', error);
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

    // Persist to localStorage for faster loading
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
        
        // Use cached data if less than 5 minutes old
        if (ageMs < 5 * 60 * 1000) {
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

  private setupAutoRefresh(): void {
    // Clear existing interval
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    // Set up periodic refresh
    this.refreshInterval = setInterval(async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        console.log('🔄 Auto-refreshing subscription status...');
        await this.checkSubscriptionStatus();
      }
    }, this.AUTO_REFRESH_INTERVAL);
  }

  // Public API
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

  // Convert to legacy format for compatibility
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
    return await this.checkSubscriptionStatus();
  }

  destructor(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  }

  constructor() {
    this.loadPersistedSubscription();
  }
}

export const unifiedSubscriptionService = new UnifiedSubscriptionService();