
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, CreditCard } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface SubscriptionManagerProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlan: 'free' | 'monthly' | 'annual';
  onPlanChange: (plan: 'free' | 'monthly' | 'annual') => void;
}

const SubscriptionManager = ({ isOpen, onClose, currentPlan, onPlanChange }: SubscriptionManagerProps) => {
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  const handlePlanChange = async (newPlan: 'monthly' | 'annual') => {
    setIsProcessing(true);
    try {
      // Mock plan change - in real app, would call Stripe API
      await new Promise(resolve => setTimeout(resolve, 1000));
      onPlanChange(newPlan);
      toast({
        title: "Plan updated",
        description: `Successfully switched to ${newPlan} plan.`,
      });
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update plan. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = async () => {
    setIsProcessing(true);
    try {
      // Mock cancellation - in real app, would call Stripe API
      await new Promise(resolve => setTimeout(resolve, 1000));
      onPlanChange('free');
      toast({
        title: "Subscription cancelled",
        description: "Your subscription has been cancelled. You'll retain access until the end of your billing period.",
      });
      setShowCancelConfirm(false);
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to cancel subscription. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  if (showCancelConfirm) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-gray-800 border-0 rounded-2xl shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900 dark:text-gray-100 text-center">
              Cancel Subscription?
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 text-center">
            <p className="text-gray-600 dark:text-gray-400">
              Are you sure you want to cancel your subscription? You'll lose access to premium features at the end of your billing period.
            </p>
            
            <div className="flex gap-3 justify-center">
              <Button
                onClick={handleCancel}
                disabled={isProcessing}
                className="bg-red-500 hover:bg-red-600 text-white"
              >
                {isProcessing ? "Cancelling..." : "Yes, Cancel"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowCancelConfirm(false)}
                disabled={isProcessing}
              >
                Keep Subscription
              </Button>
            </div>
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
              Current plan: <span className="font-semibold text-blue-600 dark:text-blue-400 capitalize">{currentPlan}</span>
            </p>
          </div>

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
                    onClick={() => handlePlanChange('monthly')}
                    disabled={isProcessing}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isProcessing ? "Switching..." : "Switch"}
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
                    onClick={() => handlePlanChange('annual')}
                    disabled={isProcessing}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    {isProcessing ? "Switching..." : "Switch"}
                  </Button>
                )}
                {currentPlan === 'annual' && (
                  <div className="text-sm font-semibold text-green-600 dark:text-green-400">Current</div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Cancel Button */}
          {currentPlan !== 'free' && (
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
              <Button
                onClick={() => setShowCancelConfirm(true)}
                variant="ghost"
                size="sm"
                className="text-gray-500 hover:text-red-600 text-xs"
                disabled={isProcessing}
              >
                Cancel subscription
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionManager;
