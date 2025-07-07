import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, CreditCard, Loader2, ExternalLink, AlertCircle, Settings } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/contexts/SubscriptionContext";
import SetupSubscription from './SetupSubscription';

interface SubscriptionManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

const SubscriptionManager = ({ isOpen, onClose }: SubscriptionManagerProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [prices, setPrices] = useState<any[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const { toast } = useToast();
  const { isSubscribed, subscription, planType, refreshSubscription } = useSubscription();

  // Fetch available prices
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const { data, error } = await supabase
          .from('prices')
          .select(`
            *,
            products (
              id,
              name,
              description
            )
          `)
          .eq('active', true)
          .order('unit_amount', { ascending: true });

        if (error) {
          console.error('Error fetching prices:', error);
        } else {
          setPrices(data || []);
          console.log('Loaded prices:', data);
        }
      } catch (error) {
        console.error('Error fetching prices:', error);
      } finally {
        setLoadingPrices(false);
      }
    };

    if (isOpen) {
      fetchPrices();
    }
  }, [isOpen]);

  const handleCreateSubscription = async (priceId: string) => {
    setIsProcessing(true);
    try {
      console.log('=== STARTING SUBSCRIPTION CREATION ===');
      console.log('Price ID:', priceId);
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.error('No session found');
        toast({
          title: "Authentication required",
          description: "Please sign in to manage your subscription.",
          variant: "destructive",
        });
        return;
      }

      console.log('User session found:', session.user.email);
      console.log('Calling create-subscription function...');
      
      const { data, error } = await supabase.functions.invoke('create-subscription', {
        body: { priceId },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('=== SUBSCRIPTION RESPONSE ===');
      console.log('Data:', data);
      console.log('Error:', error);

      if (error) {
        console.error('Subscription creation error:', error);
        toast({
          title: "Subscription failed",
          description: error.message || "Failed to create subscription. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        console.log('Opening checkout URL:', data.url);
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Complete your subscription in the new tab that just opened.",
        });
        
        // Start polling for subscription updates
        setTimeout(() => {
          console.log('Refreshing subscription status...');
          refreshSubscription();
        }, 5000);
        onClose();
      } else {
        console.error('No checkout URL received in response');
        toast({
          title: "Error",
          description: "Unable to start subscription process. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error in handleCreateSubscription:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to payment system. Please check your internet connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManageSubscription = async () => {
    setIsProcessing(true);
    try {
      console.log('Starting subscription management...');
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('No session found');
        toast({
          title: "Authentication required",
          description: "Please sign in to manage your subscription.",
          variant: "destructive",
        });
        return;
      }

      console.log('Session found, calling manage-subscription...');
      const { data, error } = await supabase.functions.invoke('manage-subscription', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('Manage subscription response:', { data, error });

      if (error) {
        console.error('Manage subscription error:', error);
        toast({
          title: "Management failed",
          description: error.message || "Unable to access subscription management. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        console.log('Redirecting to portal URL:', data.url);
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Manage your subscription in the new tab that just opened.",
        });
        onClose();
      } else {
        console.error('No portal URL received');
        toast({
          title: "Error",
          description: "Unable to access subscription management. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error managing subscription:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to management portal. Please check your internet connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // If no prices are available and not loading, show setup component
  if (!loadingPrices && prices.length === 0 && !isSubscribed) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-lg bg-white dark:bg-gray-800 border-0 rounded-2xl shadow-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <Crown className="w-6 h-6 text-yellow-500" />
                Setup Required
              </DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </DialogHeader>
          
          <div className="space-y-4">
            <SetupSubscription />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg bg-white dark:bg-gray-800 border-0 rounded-2xl shadow-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Crown className="w-6 h-6 text-yellow-500" />
              Manage Subscription
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="text-center mb-4">
            <p className="text-gray-600 dark:text-gray-400">
               Current plan: <span className="font-semibold text-blue-600 dark:text-blue-400 capitalize">
                 {isSubscribed ? (planType === 'month' ? 'Monthly' : planType === 'year' ? 'Annual' : planType) : 'Free'}
               </span>
            </p>
            {subscription && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {subscription.cancel_at_period_end ? 'Canceling' : 'Renews'} on {new Date(subscription.current_period_end).toLocaleDateString()}
              </p>
            )}
          </div>

          {/* Current Subscription Status */}
          {isSubscribed && subscription && (
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-700 mb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Settings className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <h3 className="font-semibold text-blue-800 dark:text-blue-200">
                      Current Plan: {subscription.interval === 'month' ? 'Monthly' : 'Annual'}
                    </h3>
                    <p className="text-sm text-blue-600 dark:text-blue-300">
                      ${(subscription.unit_amount / 100).toFixed(2)}/{subscription.interval}
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleManageSubscription}
                  disabled={isProcessing}
                  variant="outline"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Billing Portal'
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Available Plans */}
          {loadingPrices ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              <span className="ml-2 text-gray-500">Loading plans...</span>
            </div>
          ) : (
            <>
              {!isSubscribed && (
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-700 mb-4">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-amber-700 dark:text-amber-300">
                      You're currently on the free plan. Subscribe to unlock unlimited habits and premium features.
                    </p>
                  </div>
                </div>
              )}
              
              {isSubscribed && (
                <div className="mb-4">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">
                    Switch Plans
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Change your subscription plan below. Your new billing cycle will start immediately.
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {prices.map((price) => {
                  const isCurrentPlan = isSubscribed && subscription && subscription.price_id === price.id;
                  console.log('Plan comparison:', { priceId: price.id, subscriptionPriceId: subscription?.price_id, isCurrentPlan });
                  
                  return (
                    <Card 
                      key={price.id} 
                      className={`border-2 ${
                        isCurrentPlan 
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' 
                          : price.interval === 'month' 
                            ? 'border-blue-500' 
                            : 'border-green-500'
                      }`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                                {price.products?.name || `${price.interval === 'month' ? 'Monthly' : 'Annual'} Plan`}
                              </h3>
                              {isCurrentPlan && (
                                <span className="text-xs bg-indigo-600 text-white px-2 py-1 rounded-full">
                                  Current
                                </span>
                              )}
                            </div>
                            <p className={`text-2xl font-bold ${
                              isCurrentPlan
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : price.interval === 'month' 
                                  ? 'text-blue-600 dark:text-blue-400' 
                                  : 'text-green-600 dark:text-green-400'
                            }`}>
                              ${(price.unit_amount / 100).toFixed(2)}
                              <span className="text-sm font-normal text-gray-500">
                                /{price.interval}
                              </span>
                            </p>
                            {price.interval === 'year' && (
                              <div className="text-xs text-green-600 dark:text-green-400 font-semibold bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full mt-1 inline-block">
                                Save 72% annually
                              </div>
                            )}
                            <div className="mt-2 space-y-1">
                              <div className="flex items-center gap-2 text-sm">
                                <Check className="w-3 h-3 text-green-500" />
                                <span className="text-gray-600 dark:text-gray-400">Unlimited habits</span>
                              </div>
                              <div className="flex items-center gap-2 text-sm">
                                <Check className="w-3 h-3 text-green-500" />
                                <span className="text-gray-600 dark:text-gray-400">Smart notifications</span>
                              </div>
                              {price.interval === 'year' && (
                                <div className="flex items-center gap-2 text-sm">
                                  <Check className="w-3 h-3 text-green-500" />
                                  <span className="text-gray-600 dark:text-gray-400">Priority support</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <Button
                            onClick={() => {
                              console.log('=== BUTTON CLICKED ===');
                              console.log('Price ID:', price.id);
                              console.log('Is Processing:', isProcessing);
                              handleCreateSubscription(price.id);
                            }}
                            disabled={isProcessing || isCurrentPlan}
                            className={`${
                              isCurrentPlan
                                ? 'bg-gray-400 text-white cursor-not-allowed'
                                : price.interval === 'month'
                                  ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                                  : 'bg-green-600 hover:bg-green-700 text-white'
                            }`}
                          >
                            {isProcessing ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : isCurrentPlan ? (
                              'Active'
                            ) : isSubscribed ? (
                              'Switch'
                            ) : (
                              'Subscribe'
                            )}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          )}

          <div className="text-xs text-gray-500 dark:text-gray-400 text-center mt-4">
            <div className="flex items-center justify-center gap-1">
              <Settings className="w-3 h-3" />
              <span>Subscription management powered by Stripe</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionManager;