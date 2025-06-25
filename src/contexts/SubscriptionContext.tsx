
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface SubscriptionContextType {
  subscriptionStatus: 'free' | 'monthly' | 'annual';
  isSubscribed: boolean;
  subscriptionEnd: string | null;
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
  const [subscriptionStatus, setSubscriptionStatus] = useState<'free' | 'monthly' | 'annual'>('free');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const refreshSubscription = async () => {
    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('No session found, setting to free plan');
        setSubscriptionStatus('free');
        setIsSubscribed(false);
        setSubscriptionEnd(null);
        setIsLoading(false);
        return;
      }

      console.log('Checking subscription status...');
      const { data, error } = await supabase.functions.invoke('check-subscription', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        console.error('Error checking subscription:', error);
        // Don't show toast for subscription check errors as it's called frequently
        setSubscriptionStatus('free');
        setIsSubscribed(false);
        setSubscriptionEnd(null);
        return;
      }

      console.log('Subscription data received:', data);
      
      if (data?.subscribed) {
        const tier = data.subscription_tier as 'monthly' | 'annual';
        setSubscriptionStatus(tier || 'monthly');
        setIsSubscribed(true);
        setSubscriptionEnd(data.subscription_end);
        console.log('User is subscribed:', { tier, end: data.subscription_end });
      } else {
        setSubscriptionStatus('free');
        setIsSubscribed(false);
        setSubscriptionEnd(null);
        console.log('User is on free plan');
      }
    } catch (error) {
      console.error('Error in refreshSubscription:', error);
      setSubscriptionStatus('free');
      setIsSubscribed(false);
      setSubscriptionEnd(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Initial subscription check
    refreshSubscription();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed in subscription context:', event);
      if (event === 'SIGNED_IN') {
        // Delay to ensure session is fully established
        setTimeout(() => {
          refreshSubscription();
        }, 1000);
      } else if (event === 'SIGNED_OUT') {
        setSubscriptionStatus('free');
        setIsSubscribed(false);
        setSubscriptionEnd(null);
      }
    });

    return () => subscription.unsubscribe();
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
    subscriptionStatus,
    isSubscribed,
    subscriptionEnd,
    isLoading,
    refreshSubscription,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};
