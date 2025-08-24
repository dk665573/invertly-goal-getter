import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { nativePurchaseService } from '../services/nativePurchaseService';
import { isNativePlatform } from '../services/platformDetection';
import { getTestModeConfig } from '../services/testModeConfig';

interface Subscription {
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

interface SubscriptionContextType {
  isSubscribed: boolean;
  subscription: Subscription | null;
  planType: string;
  isLoading: boolean;
  refreshSubscription: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const useSubscription = () => {
  console.log('🔄 useSubscription hook called...');
  const context = useContext(SubscriptionContext);
  console.log('🔄 useSubscription context:', context);
  
  if (context === undefined) {
    console.error('❌ useSubscription called outside of SubscriptionProvider!');
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};

interface SubscriptionProviderProps {
  children: ReactNode;
}

export const SubscriptionProvider: React.FC<SubscriptionProviderProps> = ({ children }) => {
  console.log('🔄 SubscriptionProvider rendering...');
  
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [planType, setPlanType] = useState('none');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const refreshSubscription = async () => {
    const startTime = Date.now();
    setIsLoading(true);
    
    console.log('🔄 === SUBSCRIPTION REFRESH STARTED ===');
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      console.log('🔍 Session Check:', {
        hasSession: !!session,
        userId: session?.user?.id,
        email: session?.user?.email
      });
      
      if (!session) {
        console.log('❌ No session found, setting to free plan');
        setIsSubscribed(false);
        setSubscription(null);
        setPlanType('none');
        setIsLoading(false);
        return;
      }

      const testConfig = getTestModeConfig();
      const shouldShowSubscriptions = isNativePlatform() || testConfig.isTestMode;

      if (shouldShowSubscriptions) {
        console.log('Showing subscriptions - Native:', isNativePlatform(), 'Test Mode:', testConfig.isTestMode);
        try {
          await nativePurchaseService.initialize();
          const entitlement = nativePurchaseService.getEntitlement();
          const isActive = nativePurchaseService.isSubscriptionActive();
          
          let subscriptionData: Subscription | null = null;
          let planInterval = 'none';
          
          if (isActive) {
            // Use the stored plan or default to monthly
            const currentPlan = entitlement.currentPlan;
            planInterval = currentPlan === 'pro_annual' ? 'year' : 'month';
            
            // Check if subscription is canceled
            const isCanceled = nativePurchaseService.isCanceled();
            const cancelEndDate = nativePurchaseService.getCancellationEndDate();
            
            subscriptionData = {
              id: 'native-subscription',
              status: 'active',
              price_id: currentPlan || 'pro_monthly',
              current_period_end: cancelEndDate ? cancelEndDate.toISOString() : new Date(Date.now() + (planInterval === 'year' ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString(),
              interval: planInterval,
              unit_amount: planInterval === 'month' ? 299 : 999, // $2.99 or $9.99 in cents
              currency: 'usd',
              product_name: 'Pro Plan',
              cancel_at_period_end: isCanceled
            };
          }
          
          setIsSubscribed(isActive);
          setSubscription(subscriptionData);
          setPlanType(isActive ? planInterval : 'none');
          
          console.log('🔄 Subscription state updated:', { 
            isSubscribed: isActive,
            planType: planInterval,
            currentPlan: entitlement.currentPlan,
            subscription: subscriptionData,
            platform: testConfig.platform
          });
        } catch (error) {
          console.error('❌ Subscription error:', error);
          setIsSubscribed(false);
          setSubscription(null);
          setPlanType('none');
        }
      } else {
        console.log('Web platform - checking Stripe subscriptions from database');
        try {
          // Check for Stripe subscriptions in database
          const { data: subscriptions, error } = await supabase
            .from('subscriptions')
            .select('*, prices(unit_amount, currency, interval), products(name)')
            .eq('user_id', session.user.id)
            .eq('status', 'active')
            .gt('current_period_end', new Date().toISOString())
            .order('created_at', { ascending: false })
            .limit(1);

          if (error) {
            console.error('Error fetching subscriptions:', error);
            setIsSubscribed(false);
            setSubscription(null);
            setPlanType('none');
            return;
          }

          if (subscriptions && subscriptions.length > 0) {
            const sub = subscriptions[0];
            console.log('Found active Stripe subscription:', sub);
            
            const subscriptionData: Subscription = {
              id: sub.stripe_subscription_id,
              status: sub.status,
              price_id: sub.price_id || '',
              current_period_end: sub.current_period_end,
              interval: (sub.prices as any)?.interval || 'month',
              unit_amount: (sub.prices as any)?.unit_amount || 0,
              currency: (sub.prices as any)?.currency || 'usd',
              product_name: (sub.products as any)?.name || 'Pro Plan',
              cancel_at_period_end: sub.cancel_at_period_end || false
            };

            const planInterval = (sub.prices as any)?.interval === 'year' ? 'year' : 'month';
            
            setIsSubscribed(true);
            setSubscription(subscriptionData);
            setPlanType(planInterval);
            
            console.log('🔄 Stripe subscription state updated:', { 
              isSubscribed: true,
              planType: planInterval,
              subscription: subscriptionData
            });
          } else {
            console.log('No active Stripe subscriptions found');
            setIsSubscribed(false);
            setSubscription(null);
            setPlanType('none');
          }
        } catch (error) {
          console.error('Error checking Stripe subscriptions:', error);
          setIsSubscribed(false);
          setSubscription(null);
          setPlanType('none');
        }
      }
      
    } catch (error) {
      console.error('Error in refreshSubscription:', error);
      setIsSubscribed(false);
      setSubscription(null);
      setPlanType('none');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const initializeSubscription = async () => {
      // Force immediate subscription check
      console.log('🔄 FORCING IMMEDIATE NATIVE PURCHASE CHECK');
      await refreshSubscription();
    };
    
    initializeSubscription();

    // Listen for auth state changes
    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed in subscription context:', event);
      if (event === 'SIGNED_IN') {
        // Delay to ensure session is fully established
        setTimeout(() => {
          refreshSubscription();
        }, 1000);
      } else if (event === 'SIGNED_OUT') {
        setIsSubscribed(false);
        setSubscription(null);
        setPlanType('none');
      }
    });

    return () => authSubscription.unsubscribe();
  }, []);

  // Periodic refresh every 30 seconds when user is logged in
  useEffect(() => {
    const checkAndRefresh = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const interval = setInterval(() => {
        refreshSubscription();
      }, 30000);

      return () => clearInterval(interval);
    };

    checkAndRefresh();
  }, []);

  const value = {
    isSubscribed,
    subscription,
    planType,
    isLoading,
    refreshSubscription,
  };

  console.log('🔄 SubscriptionProvider providing value:', value);

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};