import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { unifiedSubscriptionService, UnifiedSubscription } from '../services/unifiedSubscriptionService';
import { getTestModeConfig } from '../services/testModeConfig';
import { revenueCatServiceEnhanced } from '../services/revenueCatServiceEnhanced';
import { diagnosticLogger } from '../services/diagnosticLogger';
import { iapLogger } from '../services/iapLogger';
import { Capacitor } from '@capacitor/core';
import { BUILD_INFO } from '@/config/buildInfo';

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

      
      await unifiedSubscriptionService.initialize();
      const unifiedSub = await unifiedSubscriptionService.checkSubscriptionStatus(forceRefresh);
      
      // Get subscription in UI-compatible format
      const uiSubscription = unifiedSubscriptionService.getSubscriptionStatus();
      
      setIsSubscribed(unifiedSub.isActive);
      setSubscription(uiSubscription);
      setPlanType(unifiedSub.isActive ? (unifiedSub.tier === 'annual' ? 'year' : 'month') : 'none');
      
      console.log('🔄 Unified subscription state updated:', { 
        isSubscribed: unifiedSub.isActive,
        type: unifiedSub.type,
        tier: unifiedSub.tier,
        planType: unifiedSub.isActive ? (unifiedSub.tier === 'annual' ? 'year' : 'month') : 'none',
        subscription: uiSubscription,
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
        
        // Initialize RevenueCat on native platforms
        if (Capacitor.isNativePlatform()) {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              // 🔑 IMPORTANT: Add your RevenueCat API keys here
              // Get them from: https://app.revenuecat.com/settings/api-keys
              const RC_IOS_API_KEY = 'appl_UvNPkyyoTQXjeeuHvYtctWyeyXg';
              const RC_ANDROID_API_KEY = 'goog_BoBUIlEppUkdAPkHzOFAvFTLuVK';
              
              const platform = Capacitor.getPlatform();
              const apiKey = platform === 'ios' ? RC_IOS_API_KEY : RC_ANDROID_API_KEY;
              
              if (!apiKey || apiKey.includes('YOUR_')) {
                console.warn(`⚠️ RevenueCat ${platform} API key not configured. Update the RC_${platform.toUpperCase()}_API_KEY constant in SubscriptionContext.tsx`);
              } else {
                console.log('🎫 Initializing RevenueCat for user:', user.id, 'on platform:', platform);
                
                // Capture diagnostic snapshot before initialization
                const snapshot = await diagnosticLogger.captureSnapshot();
                console.log('📊 Diagnostic snapshot captured:', snapshot);
                
                await revenueCatServiceEnhanced.initialize({
                  apiKey,
                  appUserId: user.id
                });
                console.log('✅ RevenueCat initialized successfully');
              }
            }
          } catch (rcError) {
            console.error('⚠️ RevenueCat initialization failed (non-blocking):', rcError);
          }
        }
        
        await refreshSubscription();
      } catch (error) {
        console.error('❌ Failed to initialize subscription:', error);
        setIsLoading(false);
      }
    };
    
    initializeSubscription();

    
    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state changed in subscription context:', event);
      if (event === 'SIGNED_IN') {
        // Initialize RevenueCat for new session
        if (Capacitor.isNativePlatform() && session?.user) {
          try {
            const RC_IOS_API_KEY = 'appl_UvNPkyyoTQXjeeuHvYtctWyeyXg';
            const RC_ANDROID_API_KEY = 'goog_BoBUIlEppUkdAPkHzOFAvFTLuVK';
            
            const platform = Capacitor.getPlatform();
            const apiKey = platform === 'ios' ? RC_IOS_API_KEY : RC_ANDROID_API_KEY;
            
            if (apiKey && !apiKey.includes('YOUR_')) {
              await revenueCatServiceEnhanced.initialize({
                apiKey,
                appUserId: session.user.id
              });
              
              // Log telemetry after successful initialization
              await iapLogger.init({
                platform,
                sdk: 'revenuecat-capacitor',
                isNative: true,
                bundleId: 'com.invertly.goaltracker',
                appUserId: session.user.id
              });
            }
          } catch (rcError) {
            console.error('⚠️ RevenueCat initialization failed on sign in:', rcError);
          }
        }
        
        setTimeout(() => {
          refreshSubscription();
        }, 1000);
      } else if (event === 'SIGNED_OUT') {
        // Log out of RevenueCat
        if (Capacitor.isNativePlatform()) {
          try {
            await revenueCatServiceEnhanced.logOut();
          } catch (rcError) {
            console.error('⚠️ RevenueCat logout failed:', rcError);
          }
        }
        
        setIsSubscribed(false);
        setSubscription(null);
        setPlanType('none');
      }
    });

    return () => {
      authSubscription.unsubscribe();
    };
  }, []);

  
  useEffect(() => {
    const handlePurchaseCompleted = async () => {
      console.log('🛒 Purchase completed event detected');
      try {
        // Clear caches and force fresh check via unified service
        await unifiedSubscriptionService.onPurchaseCompleted();
      } catch (e) {
        console.warn('⚠️ onPurchaseCompleted failed, falling back to manual refresh', e);
      }
      await refreshSubscription(true); // CRITICAL FIX: Force refresh after purchase
    };

    
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout_success')) {
      handlePurchaseCompleted();
    }

    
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