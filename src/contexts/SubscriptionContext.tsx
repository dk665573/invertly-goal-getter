import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { unifiedSubscriptionService, UnifiedSubscription } from '../services/unifiedSubscriptionService';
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
  refreshSubscription: (forceRefresh?: boolean) => Promise<void>;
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
  
  // Use a safer toast approach
  let toast: any;
  try {
    toast = useToast().toast;
  } catch (error) {
    console.warn('Toast not available, using fallback');
    toast = () => {};
  }

  console.log('🔄 SubscriptionProvider state initialized:', { isSubscribed, planType, isLoading });

  const refreshSubscription = async (forceRefresh = false) => {
    console.log('🔄 refreshSubscription called with forceRefresh:', forceRefresh);
    setIsLoading(true);
    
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
        return;
      }

      // Initialize and check unified subscription service
      await unifiedSubscriptionService.initialize();
      const unifiedSub = await unifiedSubscriptionService.checkSubscriptionStatus(forceRefresh);
      
      // Convert unified subscription to legacy format for compatibility
      const legacySubscription = unifiedSubscriptionService.getSubscriptionStatus();
      
      setIsSubscribed(unifiedSub.isActive);
      setSubscription(legacySubscription);
      setPlanType(unifiedSub.isActive ? (unifiedSub.tier === 'annual' ? 'year' : 'month') : 'none');
      
      console.log('🔄 Unified subscription state updated:', { 
        isSubscribed: unifiedSub.isActive,
        type: unifiedSub.type,
        tier: unifiedSub.tier,
        planType: unifiedSub.isActive ? (unifiedSub.tier === 'annual' ? 'year' : 'month') : 'none',
        subscription: legacySubscription,
        source: unifiedSub.source
      });
      
    } catch (error) {
      console.error('❌ Error in unified subscription refresh:', error);
      setIsSubscribed(false);
      setSubscription(null);
      setPlanType('none');
      
      if (toast) {
        toast({
          title: "Subscription Check Failed",
          description: "Unable to verify subscription status. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    console.log('🔄 SubscriptionProvider useEffect running...');
    
    const initializeSubscription = async () => {
      try {
        console.log('🔄 FORCING IMMEDIATE NATIVE PURCHASE CHECK');
        await refreshSubscription();
      } catch (error) {
        console.error('❌ Failed to initialize subscription:', error);
        setIsLoading(false);
      }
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

    return () => {
      authSubscription.unsubscribe();
    };
  }, []);

  // Listen for purchase completion events (native and web)
  useEffect(() => {
    const handlePurchaseCompleted = async () => {
      console.log('🛒 Purchase completed event detected');
      await refreshSubscription();
    };

    // Listen for Stripe checkout success (if using URL parameters)
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout_success')) {
      handlePurchaseCompleted();
    }

    // Listen for native purchase events (if available)
    if (window.addEventListener) {
      window.addEventListener('purchase-completed', handlePurchaseCompleted);
      return () => window.removeEventListener('purchase-completed', handlePurchaseCompleted);
    }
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