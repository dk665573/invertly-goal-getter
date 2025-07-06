
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, CreditCard, Loader2, ExternalLink } from 'lucide-react';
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
          description: error.message || "Failed to create checkout session",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        console.log('Redirecting to checkout URL:', data.url);
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Complete your subscription change in the new tab.",
        });
      } else {
        console.error('No checkout URL received');
        toast({
          title: "Error",
          description: "No checkout URL received from server",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error creating checkout:', error);
      toast({
        title: "Error",
        description: "Failed to start checkout process",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManageSubscription = async () => {
    setIsProcessing(true);
    try {
      console.log('Starting customer portal process...');
      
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

      console.log('Session found, calling customer-portal...');
      const { data, error } = await supabase.functions.invoke('customer-portal', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('Customer portal response:', { data, error });

      if (error) {
        console.error('Portal error:', error);
        toast({
          title: "Portal failed",
          description: error.message || "Failed to access customer portal",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        console.log('Redirecting to portal URL:', data.url);
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Manage your subscription in the new tab.",
        });
      } else {
        console.error('No portal URL received');
        toast({
          title: "Error",
          description: "No portal URL received from server",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error accessing portal:', error);
      toast({
        title: "Error",
        description: "Failed to access customer portal",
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
                  <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <h3 className="font-semibold text-blue-800 dark:text-blue-200">
                      Manage via Stripe
                    </h3>
                    <p className="text-sm text-blue-600 dark:text-blue-300">
                      Update payment, cancel, or change plans
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleManageSubscription}
                  disabled={isProcessing}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      Manage
                      <ExternalLink className="w-4 h-4 ml-1" />
                    </>
                  )}
                </Button>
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
                    Save $26 annually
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
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionManager;
