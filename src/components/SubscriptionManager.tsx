import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, Loader2, AlertCircle, Smartphone, RotateCcw } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { nativePurchaseService, NativeProduct } from '../services/nativePurchaseService';
import { getPlatform } from '../services/platformDetection';
import PrivacyPolicyModal from './PrivacyPolicyModal';
import TermsOfServiceModal from './TermsOfServiceModal';

interface SubscriptionManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

const SubscriptionManager = ({ isOpen, onClose }: SubscriptionManagerProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [nativeProducts, setNativeProducts] = useState<NativeProduct[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showTermsOfService, setShowTermsOfService] = useState(false);
  const { toast } = useToast();
  const { isSubscribed, subscription, planType, refreshSubscription } = useSubscription();

  
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        console.log('Fetching native products for subscription management...');
        setLoadingPrices(true);
        
        console.log('🔄 SubscriptionManager: Loading available products');
        await nativePurchaseService.initialize();
        const products = await nativePurchaseService.getProducts();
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
  }, [isOpen, toast, refreshSubscription]);

  
  useEffect(() => {
    if (isSubscribed && isLoading) {
      
      setIsLoading(false);
      setLoadingMessage('');
      
      toast({
        title: "Subscription Activated!",
        description: "You now have access to all premium features.",
      });
    }
  }, [isSubscribed, isLoading, toast]);

  const handleUpgrade = async (productId: string) => {
    if (isLoading) return;
    
    console.log('🛒 Starting upgrade purchase:', productId);
    setIsLoading(true);
    setLoadingMessage('Initiating purchase...');
    
    try {
      const result = await nativePurchaseService.purchaseProduct(productId);
      console.log('✅ Purchase initiated:', result);
      
      if (result.status === 'initiated') {
        
        setLoadingMessage('Complete purchase in Apple\'s purchase sheet...');
        
      } else if (result.testMode) {
        
        setLoadingMessage('Purchase completed!');
        toast({
          title: "Subscription Activated!",
          description: "You now have access to all premium features.",
        });
        setTimeout(() => {
          setIsLoading(false);
          setLoadingMessage('');
        }, 1500);
      }
    } catch (error: any) {
      console.error('❌ Purchase failed:', error);
      setIsLoading(false);
      setLoadingMessage('');
      
      if (error.message?.includes('cancelled')) {
        toast({
          title: "Purchase Cancelled",
          description: "Your upgrade was cancelled.",
          variant: "default"
        });
      } else {
        toast({
          title: "Purchase Failed",
          description: error.message || "Unable to complete upgrade. Please try again.",
          variant: "destructive"
        });
      }
    }
  };

  const handleRestorePurchases = async () => {
    setIsLoading(true);
    try {
      const hasActivePurchase = await nativePurchaseService.restorePurchases();
      
      if (hasActivePurchase) {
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
          description: "No active subscriptions were found to restore. If you previously purchased a subscription on this device or Apple ID/Google account, please contact support.",
          duration: 8000,
        });
      }
    } catch (error: any) {
      console.error('Restore purchases error:', error);
      toast({
        title: "Restore failed",
        description: "Failed to restore purchases. Please check your internet connection and try again. If the problem persists, contact support.",
        variant: "destructive",
        duration: 6000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    setIsLoading(true);
    try {
      const result = await nativePurchaseService.cancelSubscription();
      
      toast({
        title: result.success ? "Subscription canceled" : "Action required",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      
      if (result.success) {
        setTimeout(() => {
          refreshSubscription();
        }, 1000);
        onClose();
      }
    } catch (error: any) {
      console.error('Cancel subscription error:', error);
      toast({
        title: "Cancel failed",
        description: error.message || "Failed to cancel subscription. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setShowCancelDialog(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xs sm:max-w-sm w-full max-h-[80vh] sm:max-h-[85vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg p-2 sm:p-4 mx-auto">
        <DialogHeader className="text-center space-y-1 mb-2 sm:mb-4">
          <div className="flex justify-center">
            <Crown className="w-4 h-4 sm:w-6 sm:h-6 text-yellow-500" />
          </div>
          <DialogTitle className="text-sm sm:text-lg font-bold text-gray-900 dark:text-gray-100 text-center">
            Manage Subscription
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-2 sm:space-y-4">
          {}
          <div className="text-center mb-3 sm:mb-4">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
              Current plan: <span className="font-medium text-blue-600 dark:text-blue-400 capitalize">
                {isSubscribed ? (planType === 'month' ? 'Monthly Pro' : planType === 'year' ? 'Annual Pro' : planType) : 'Free'}
              </span>
            </p>
            {subscription && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {subscription.cancel_at_period_end || nativePurchaseService.isCanceled() 
                  ? 'Expires' 
                  : 'Renews'} on {
                  nativePurchaseService.isCanceled() && nativePurchaseService.getCancellationEndDate()
                    ? nativePurchaseService.getCancellationEndDate()?.toLocaleDateString()
                    : new Date(subscription.current_period_end).toLocaleDateString()
                }
                {(subscription.cancel_at_period_end || nativePurchaseService.isCanceled()) && (
                  <span className="text-orange-600 dark:text-orange-400 ml-2 font-medium">
                    (Canceled)
                  </span>
                )}
              </p>
            )}
          </div>

          {isSubscribed && subscription && (
            <div className="p-2 sm:p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-700 mb-3 sm:mb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <div>
                    <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                      {subscription.interval === 'month' ? 'Monthly Pro' : 'Annual Pro'}
                    </h3>
                    <p className="text-xs text-blue-600 dark:text-blue-300">
                      ${(subscription.unit_amount / 100).toFixed(2)}/{subscription.interval}
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleRestorePurchases}
                  disabled={isLoading}
                  variant="outline"
                  size="sm"
                  className="text-xs px-3 py-1 h-7"
                >
                  {isLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    'Restore Purchases'
                  )}
                </Button>
              </div>
            </div>
          )}


          {}
            {loadingPrices ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
                <span className="text-sm text-muted-foreground">Loading subscription options...</span>
              </div>
            ) : (
              <>
                {!isSubscribed && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-700 mb-6">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        You're on the free plan. Subscribe to unlock unlimited habits and premium features.
                      </p>
                    </div>
                  </div>
                )}
                
                {isSubscribed && (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium text-gray-800 dark:text-gray-200 mb-2">
                      Switch Plans
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      Change your subscription plan below.
                    </p>
                  </div>
                )}

                    {nativeProducts.length === 0 ? (
                  <div className="text-center py-8 space-y-4">
                    <p className="text-muted-foreground">No subscription options available.</p>
                    <p className="text-xs text-red-500">
                      Native purchases not configured. Please check your app settings.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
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
                          <CardContent className="p-2 sm:p-3">
                            <div className="text-center">
                              <div className="flex items-center justify-center gap-1 mb-1">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Invertly Pro — {product.duration === 'month' ? 'Monthly' : 'Annual'}
                </h3>
                                {isCurrentPlan && (
                                  <span className="text-xs bg-indigo-600 text-white px-1.5 py-0.5 rounded-full">
                                    Current
                                  </span>
                                )}
                              </div>
                              <p className={`text-lg sm:text-xl font-bold mb-1 ${
                                isCurrentPlan
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : product.duration === 'month'
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-green-600 dark:text-green-400'
                              }`}>
                                {product.priceString}
                              </p>
                              {product.duration === 'year' && (
                                <p className="text-xs text-green-600 dark:text-green-400 font-medium mb-3">
                                  Save 70% • Best Value
                                </p>
                              )}
                              
                              {}
                              {!isCurrentPlan && (
                                <div className="text-xs text-gray-500 dark:text-gray-400 mb-3 space-y-1">
                                  <p>• Auto-renews {product.duration === 'month' ? 'monthly' : 'annually'}</p>
                                  <p>• Cancel anytime</p>
                                </div>
                              )}
                              
                              {isCurrentPlan ? (
                                <div className="text-center">
                                  <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium bg-indigo-100 dark:bg-indigo-900/30 px-2 py-1 rounded">
                                    Active Plan
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  onClick={() => handleUpgrade(product.identifier)}
                                  disabled={isLoading}
                                  size="sm"
                                  className={`w-full font-medium ${
                                    product.duration === 'month'
                                      ? 'bg-blue-600 hover:bg-blue-700' 
                                      : 'bg-green-600 hover:bg-green-700'
                                  } text-white`}
                                >
                                  {isLoading ? (
                                    <>
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                      {loadingMessage || 'Processing...'}
                                    </>
                                  ) : (
                                    isSubscribed ? 'Switch Plan' : 'Subscribe'
                                  )}
                                </Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </>
            )}

          {}
          <div className="space-y-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="text-center">
              <div className="mb-2">
                <h4 className="text-sm font-medium text-gray-800 dark:text-gray-200 mb-1">
                  Having trouble with your subscription?
                </h4>
                <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">
                  If you purchased a subscription but don't see it active, use restore purchases to recover it.
                </p>
              </div>
                <Button
                  onClick={handleRestorePurchases}
                  disabled={isLoading}
                  variant="outline"
                  size="sm"
                  className="text-xs px-4 py-2 w-full"
                >
                  {isLoading ? (
                    <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3 h-3 mr-2" />
                  )}
                  Restore Purchases
                </Button>
            </div>
            
            {isSubscribed && (
              <div className="text-center">
                <button 
                  onClick={() => {
                    const platform = getPlatform();
                    if (platform === 'ios') {
                      window.open('itms-apps://apps.apple.com/account/subscriptions', '_blank');
                    } else {
                      window.open('https://play.google.com/store/account/subscriptions', '_blank');
                    }
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
                >
                  {getPlatform() === 'ios' ? 'Manage in App Store' : 'Manage in Google Play'}
                </button>
              </div>
            )}
            
            {}
            {isSubscribed && (
              <div className="text-center">
                <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
                  <AlertDialogTrigger asChild>
                    <button className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-500 transition-colors">
                      Cancel Subscription
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="z-[9999] !fixed !top-1/2 !left-1/2 !transform !-translate-x-1/2 !-translate-y-1/2" style={{ zIndex: 9999, position: 'fixed' }}>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel Subscription?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to cancel your subscription? You'll lose access to premium features at the end of your current billing period.
                        <br /><br />
                        <strong>Note:</strong> For iOS subscriptions, manage in the App Store. For Google Play subscriptions, you can also cancel directly in the Google Play Store.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep Subscription</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleCancelSubscription}
                        disabled={isLoading}
                        className="bg-red-600 hover:bg-red-700"
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Canceling...
                          </>
                        ) : (
                          'Yes, Cancel'
                        )}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            )}
          </div>
          
          {}
          <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 space-y-2">
            <div className="text-center">
              <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Invertly Pro Subscription
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                • Monthly: $2.99/month, Annual: $9.99/year<br />
                • Auto-renews unless cancelled<br />
                • Cancel anytime, no hidden fees
              </p>
            </div>
            
            <div className="flex items-center justify-center gap-2 text-xs">
              <button
                onClick={() => setShowPrivacyPolicy(true)}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
              >
                Privacy Policy
              </button>
              <span className="text-gray-400">·</span>
              <button
                onClick={() => setShowTermsOfService(true)}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
              >
                Terms of Use
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
      
      {}
      {showPrivacyPolicy && (
        <PrivacyPolicyModal
          isOpen={showPrivacyPolicy}
          onClose={() => setShowPrivacyPolicy(false)}
        />
      )}
      
      {}
      {showTermsOfService && (
        <TermsOfServiceModal
          isOpen={showTermsOfService}
          onClose={() => setShowTermsOfService(false)}
        />
      )}
    </Dialog>
  );
};

export default SubscriptionManager;