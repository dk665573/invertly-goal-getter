
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, CreditCard, Loader2, ExternalLink, AlertCircle, Settings } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface SubscriptionManagerProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlan: 'free' | 'monthly' | 'annual';
  onPlanChange: (plan: 'free' | 'monthly' | 'annual') => void;
}

const SubscriptionManager = ({ isOpen, onClose, currentPlan, onPlanChange }: SubscriptionManagerProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  // Function to poll for subscription updates after payment
  const startSubscriptionPolling = () => {
    console.log('Starting subscription polling...');
    let pollCount = 0;
    const maxPolls = 30; // Poll for up to 30 seconds
    
    const pollInterval = setInterval(async () => {
      pollCount++;
      console.log(`Polling attempt ${pollCount}/${maxPolls}`);
      
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          console.log('No session found during polling');
          return;
        }

        console.log('Calling check-subscription during polling...');
        const { data, error } = await supabase.functions.invoke('check-subscription', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        console.log('Polling response:', { data, error, pollCount });

        if (!error && data?.subscribed && data.subscription_tier) {
          console.log('Subscription updated during polling:', data);
          onPlanChange(data.subscription_tier as 'monthly' | 'annual');
          clearInterval(pollInterval);
          toast({
            title: "Subscription Updated!",
            description: `Successfully switched to ${data.subscription_tier} plan.`,
          });
          return;
        }

        // Force refresh even if no change detected
        if (pollCount === 5) {
          console.log('Force refreshing subscription context...');
          window.location.reload(); // Force refresh after 5 seconds as fallback
        }
      } catch (error) {
        console.error('Error polling subscription:', error);
      }

      if (pollCount >= maxPolls) {
        clearInterval(pollInterval);
        console.log('Polling timeout reached');
        toast({
          title: "Please refresh",
          description: "Your subscription may have updated. Please refresh the page to see changes.",
        });
      }
    }, 1000); // Poll every second
  };

  const handleRefreshSubscription = async () => {
    setIsProcessing(true);
    try {
      console.log('Manual subscription refresh triggered...');
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({
          title: "Authentication required",
          description: "Please sign in to refresh your subscription.",
          variant: "destructive",
        });
        return;
      }

      const { data, error } = await supabase.functions.invoke('check-subscription', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('Manual refresh response:', { data, error });

      if (!error && data) {
        if (data.subscribed && data.subscription_tier) {
          onPlanChange(data.subscription_tier as 'monthly' | 'annual');
          toast({
            title: "Subscription Refreshed",
            description: `Current plan: ${data.subscription_tier}`,
          });
        } else {
          toast({
            title: "No Active Subscription",
            description: "No active subscription found.",
          });
        }
      } else {
        toast({
          title: "Refresh Failed",
          description: error?.message || "Unable to refresh subscription status.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error refreshing subscription:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to subscription service.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStripeCheckout = async (planType: 'monthly' | 'annual') => {
    setIsProcessing(true);
    try {
      console.log('Starting checkout process for plan:', planType);
      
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

      console.log('Session found, calling create-checkout...');
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { planType },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('Checkout response:', { data, error });

      if (error) {
        console.error('Checkout error:', error);
        toast({
          title: "Checkout failed",
          description: error.message || "Failed to create checkout session. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        console.log('Redirecting to checkout URL:', data.url);
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Complete your subscription change in the new tab that just opened. Your subscription will update automatically.",
        });
        
        // Start polling for subscription updates
        startSubscriptionPolling();
        onClose();
      } else {
        console.error('No checkout URL received');
        toast({
          title: "Error",
          description: "Unable to start checkout process. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error creating checkout:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to payment system. Please check your internet connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!confirm('Are you sure you want to cancel your subscription? This action cannot be undone.')) {
      return;
    }

    setIsProcessing(true);
    try {
      console.log('Starting subscription cancellation...');
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('No session found');
        toast({
          title: "Authentication required",
          description: "Please sign in to cancel your subscription.",
          variant: "destructive",
        });
        return;
      }

      console.log('Session found, calling cancel-subscription...');
      const { data, error } = await supabase.functions.invoke('cancel-subscription', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('Cancel subscription response:', { data, error });

      if (error) {
        console.error('Cancel error:', error);
        toast({
          title: "Cancellation Failed",
          description: error.message || "Unable to cancel subscription. Please try again or contact support.",
          variant: "destructive",
        });
        return;
      }

      if (data?.success) {
        const accessUntil = data.accessUntil ? new Date(data.accessUntil).toLocaleDateString() : '';
        toast({
          title: "Subscription Cancelled",
          description: `Your subscription has been cancelled but you'll retain access until ${accessUntil}. All your data and history have been preserved.`,
        });
        onPlanChange('free');
        onClose();
      } else {
        toast({
          title: "Error",
          description: "Unable to cancel subscription. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to cancellation service. Please check your internet connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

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
              Current plan: <span className="font-semibold text-blue-600 dark:text-blue-400 capitalize">{currentPlan}</span>
            </p>
          </div>

          {currentPlan !== 'free' && (
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Settings className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <h3 className="font-semibold text-blue-800 dark:text-blue-200">
                      Manage Subscription
                    </h3>
                    <p className="text-sm text-blue-600 dark:text-blue-300">
                      Switch plans or cancel subscription
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleRefreshSubscription}
                    disabled={isProcessing}
                    variant="outline"
                    size="sm"
                    className="text-blue-600 border-blue-200 hover:bg-blue-50"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Refresh'
                    )}
                  </Button>
                  <Button
                    onClick={handleCancelSubscription}
                    disabled={isProcessing}
                    variant="outline"
                    className="text-red-600 border-red-200 hover:bg-red-50"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Cancel'
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {currentPlan === 'free' && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-700 mb-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  You're currently on the free plan. Subscribe to unlock unlimited habits and premium features.
                </p>
              </div>
            </div>
          )}

          {/* Monthly Plan */}
          <Card className={`border-2 ${currentPlan === 'monthly' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">Monthly Plan</h3>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    $2.99<span className="text-sm font-normal text-gray-500">/month</span>
                  </p>
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <Check className="w-3 h-3 text-green-500" />
                      <span className="text-gray-600 dark:text-gray-400">Unlimited habits</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Check className="w-3 h-3 text-green-500" />
                      <span className="text-gray-600 dark:text-gray-400">Smart notifications</span>
                    </div>
                  </div>
                </div>
                {currentPlan !== 'monthly' && (
                  <Button
                    onClick={() => handleStripeCheckout('monthly')}
                    disabled={isProcessing}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Switch'
                    )}
                  </Button>
                )}
                {currentPlan === 'monthly' && (
                  <div className="text-sm font-semibold text-blue-600 dark:text-blue-400">Current</div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Annual Plan */}
          <Card className={`border-2 ${currentPlan === 'annual' ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">Annual Plan</h3>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                    $9.99<span className="text-sm font-normal text-gray-500">/year</span>
                  </p>
                  <div className="text-xs text-green-600 dark:text-green-400 font-semibold bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full mt-1 inline-block">
                    Save 72% annually
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <Check className="w-3 h-3 text-green-500" />
                      <span className="text-gray-600 dark:text-gray-400">Everything in Monthly</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Check className="w-3 h-3 text-green-500" />
                      <span className="text-gray-600 dark:text-gray-400">Priority support</span>
                    </div>
                  </div>
                </div>
                {currentPlan !== 'annual' && (
                  <Button
                    onClick={() => handleStripeCheckout('annual')}
                    disabled={isProcessing}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Switch'
                    )}
                  </Button>
                )}
                {currentPlan === 'annual' && (
                  <div className="text-sm font-semibold text-green-600 dark:text-green-400">Current</div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Help text for portal configuration */}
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
