import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, Loader2, AlertCircle, Smartphone } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { revenueCatService, RevenueCatProduct } from "@/services/revenueCatService";

interface SubscriptionManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

const SubscriptionManager = ({ isOpen, onClose }: SubscriptionManagerProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [nativeProducts, setNativeProducts] = useState<RevenueCatProduct[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const { toast } = useToast();
  const { isSubscribed, subscription, planType, refreshSubscription } = useSubscription();

  // Fetch RevenueCat products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        console.log('Fetching RevenueCat products for subscription management...');
        setLoadingPrices(true);
        await revenueCatService.initialize();
        const products = await revenueCatService.getOfferings();
        setNativeProducts(products);
        console.log('Products loaded:', products);
      } catch (error) {
        console.error('Error fetching products:', error);
        toast({
          title: "Error",
          description: "Failed to load subscription options. Please restart the app.",
          variant: "destructive",
        });
      } finally {
        setLoadingPrices(false);
      }
    };

    if (isOpen) {
      fetchProducts();
    }
  }, [isOpen, toast]);

  const handlePurchase = async (productId: string) => {
    setIsProcessing(true);
    try {
      console.log('=== NATIVE SUBSCRIPTION CHANGE ===');
      console.log('Product ID:', productId);
      
      const customerInfo = await revenueCatService.purchaseProduct(productId);
      const isActive = revenueCatService.isSubscriptionActive(customerInfo);
      
      if (isActive) {
        toast({
          title: "Subscription updated!",
          description: "Your subscription plan has been updated successfully.",
        });
        setTimeout(() => {
          refreshSubscription();
        }, 2000);
        onClose();
      } else {
        toast({
          title: "Purchase completed",
          description: "Please restart the app to see your subscription changes.",
        });
      }
    } catch (error: any) {
      console.error('Native subscription change error:', error);
      toast({
        title: "Subscription update failed",
        description: error.message || "Failed to update subscription. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestorePurchases = async () => {
    setIsProcessing(true);
    try {
      const customerInfo = await revenueCatService.restorePurchases();
      const isActive = revenueCatService.isSubscriptionActive(customerInfo);
      
      if (isActive) {
        toast({
          title: "Purchases restored!",
          description: "Your subscription has been restored successfully.",
        });
        setTimeout(() => {
          refreshSubscription();
        }, 2000);
      } else {
        toast({
          title: "No purchases found",
          description: "No active subscriptions were found to restore.",
        });
      }
    } catch (error: any) {
      console.error('Restore purchases error:', error);
      toast({
        title: "Restore failed",
        description: error.message || "Failed to restore purchases. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[90vw] w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4">
        <DialogHeader className="text-center space-y-2">
          <div className="flex justify-center">
            <Crown className="w-8 h-8 text-yellow-500" />
          </div>
          <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Manage Subscription
          </DialogTitle>
          <p className="text-sm text-primary font-medium">
            Native mobile subscription
          </p>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Current Subscription Status */}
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

          {isSubscribed && subscription && (
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-700 mb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-blue-600 dark:text-blue-400" />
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
                  onClick={handleRestorePurchases}
                  disabled={isProcessing}
                  variant="outline"
                  size="sm"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Restore'
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Available Plans */}
          {loadingPrices ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
              <span className="text-sm text-muted-foreground">Loading subscription options...</span>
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

              {nativeProducts.length === 0 ? (
                <div className="text-center py-8 space-y-4">
                  <p className="text-muted-foreground">No subscription options available.</p>
                  <p className="text-xs text-red-500">
                    RevenueCat products not configured. Please check your app settings.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {nativeProducts.map((product) => {
                    const isCurrentPlan = isSubscribed && subscription && subscription.price_id === product.identifier;
                    
                    return (
                      <Card 
                        key={product.identifier} 
                        className={`border-2 ${
                          isCurrentPlan 
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' 
                            : product.duration === 'month' 
                              ? 'border-blue-500' 
                              : 'border-green-500'
                        }`}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <Smartphone className="w-4 h-4 text-primary" />
                                <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                                  {product.title}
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
                                  : product.duration === 'month'
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-green-600 dark:text-green-400'
                              }`}>
                                {product.priceString}
                              </p>
                              {product.duration === 'year' && (
                                <p className="text-xs text-green-600 dark:text-green-400 font-semibold">
                                  Save 72% • Best Value
                                </p>
                              )}
                            </div>
                            <div className="ml-4">
                              {isCurrentPlan ? (
                                <div className="text-center">
                                  <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                                    Active Plan
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  onClick={() => handlePurchase(product.identifier)}
                                  disabled={isProcessing}
                                  className={`h-12 px-6 font-semibold ${
                                    product.duration === 'month'
                                      ? 'bg-blue-600 hover:bg-blue-700' 
                                      : 'bg-green-600 hover:bg-green-700'
                                  } text-white`}
                                >
                                  {isProcessing ? (
                                    <>
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                      Processing...
                                    </>
                                  ) : (
                                    isSubscribed ? 'Switch Plan' : 'Subscribe'
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                          
                          {/* Features list */}
                          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex items-center gap-2">
                                <Check className="w-3 h-3 text-green-500" />
                                <span className="text-xs text-gray-600 dark:text-gray-400">Unlimited habits</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Check className="w-3 h-3 text-green-500" />
                                <span className="text-xs text-gray-600 dark:text-gray-400">Smart notifications</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Check className="w-3 h-3 text-green-500" />
                                <span className="text-xs text-gray-600 dark:text-gray-400">Analytics</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Check className="w-3 h-3 text-green-500" />
                                <span className="text-xs text-gray-600 dark:text-gray-400">Priority support</span>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}

          <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
            Manage your subscription through your device's app store settings
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionManager;