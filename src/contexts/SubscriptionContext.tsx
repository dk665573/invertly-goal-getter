import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isNativePlatform } from "@/services/platformDetection";
import { revenueCatService } from "@/services/revenueCatService";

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
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};

interface SubscriptionProviderProps {
  children: ReactNode;
}

export const SubscriptionProvider: React.FC<SubscriptionProviderProps> = ({ children }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [planType, setPlanType] = useState('none');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const refreshSubscription = async () => {
    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('No session found, setting to free plan');
        setIsSubscribed(false);
        setSubscription(null);
        setPlanType('none');
        setIsLoading(false);
        return;
      }

      // Check platform and use appropriate subscription service
      if (isNativePlatform()) {
        console.log('Native platform detected, using RevenueCat...');
        try {
          await revenueCatService.initialize();
          const customerInfo = await revenueCatService.getCustomerInfo();
          const isActive = revenueCatService.isSubscriptionActive(customerInfo);
          
          setIsSubscribed(isActive);
          setSubscription(isActive ? { 
            id: 'native',
            status: 'active',
            price_id: 'native',
            current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // Mock data
            interval: 'month',
            unit_amount: 999,
            currency: 'usd',
            product_name: 'Pro Plan',
            cancel_at_period_end: false
          } : null);
          setPlanType(isActive ? 'month' : 'none');
          
          console.log('Native subscription state updated:', { 
            isSubscribed: isActive 
          });
        } catch (error) {
          console.error('RevenueCat error:', error);
          // Fallback to free plan if RevenueCat fails
          setIsSubscribed(false);
          setSubscription(null);
          setPlanType('none');
        }
      } else {
        console.log('Web platform detected, using Stripe...');
        const { data, error } = await supabase.functions.invoke('get-subscription', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (error) {
          console.error('Error checking subscription:', error);
          setIsSubscribed(false);
          setSubscription(null);
          setPlanType('none');
          return;
        }

        console.log('RAW SUBSCRIPTION DATA from get-subscription:', data);
        
        setIsSubscribed(data.isSubscribed || false);
        setSubscription(data.subscription);
        setPlanType(data.planType || 'none');
        
        console.log('Subscription state updated:', { 
          isSubscribed: data.isSubscribed, 
          planType: data.planType 
        });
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
      console.log('FORCING IMMEDIATE SUBSCRIPTION CHECK');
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

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};