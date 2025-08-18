import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, Sparkles, Loader2, Smartphone } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isNativePlatform } from "@/services/platformDetection";
import { revenueCatService, RevenueCatProduct } from "@/services/revenueCatService";

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [prices, setPrices] = useState<any[]>([]);
  const [nativeProducts, setNativeProducts] = useState<RevenueCatProduct[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const { toast } = useToast();
  const isNative = isNativePlatform();

  // Debug logging
  useEffect(() => {
    if (isOpen) {
      console.log('🔍 PAYWALL DEBUG: Modal opened');
      console.log('Platform detected:', isNative ? 'Native' : 'Web');
      console.log('Loading prices:', loadingPrices);
      console.log('Current prices:', prices);
      console.log('Current native products:', nativeProducts);
    }
  }, [isOpen, isNative, loadingPrices, prices, nativeProducts]);

  // Fetch available prices/products based on platform
  useEffect(() => {
    const fetchPrices = async () => {
      console.log('🔍 PAYWALL: Starting to fetch prices/products...');
      try {
        if (isNative) {
          console.log('🔍 PAYWALL: Fetching native RevenueCat products...');
          await revenueCatService.initialize();
          const products = await revenueCatService.getOfferings();
          setNativeProducts(products);
          console.log('🔍 PAYWALL: Native products loaded:', products);
        } else {
          console.log('🔍 PAYWALL: Fetching web Stripe prices...');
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
            console.error('🔍 PAYWALL ERROR: Error fetching prices:', error);
          } else {
            setPrices(data || []);
            console.log('🔍 PAYWALL: Web prices loaded:', data);
          }
        }
      } catch (error) {
        console.error('🔍 PAYWALL ERROR: Error fetching prices/products:', error);
      } finally {
        console.log('🔍 PAYWALL: Finished loading, setting loadingPrices to false');
        setLoadingPrices(false);
      }
    };

    if (isOpen) {
      console.log('🔍 PAYWALL: Modal is open, starting fetch process');
      fetchPrices();
    }
  }, [isOpen, isNative]);

  const handleNativePurchase = async (productId: string) => {
    console.log('=== NATIVE PURCHASE STARTED ===');
    console.log('Product ID:', productId);
    
    setIsProcessing(true);
    try {
      const customerInfo = await revenueCatService.purchaseProduct(productId);
      const isActive = revenueCatService.isSubscriptionActive(customerInfo);
      
      if (isActive) {
        toast({
          title: "Subscription activated!",
          description: "Welcome to Pro! Your subscription is now active.",
        });
        onClose();
        onUpgrade();
      } else {
        toast({
          title: "Purchase completed",
          description: "Please restart the app to see your subscription.",
        });
      }
    } catch (error: any) {
      console.error('Native purchase error:', error);
      toast({
        title: "Purchase failed",
        description: error.message || "Failed to complete purchase. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStripeCheckout = async (priceId: string) => {
    console.log('=== STRIPE CHECKOUT STARTED ===');
    console.log('Price ID:', priceId);
    
    setIsProcessing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({
          title: "Authentication required",
          description: "Please sign in to upgrade your subscription.",
          variant: "destructive",
        });
        return;
      }

      const { data, error } = await supabase.functions.invoke('create-subscription', {
        body: { priceId },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        console.error('Stripe checkout error:', error);
        toast({
          title: "Subscription failed",
          description: error.message || "Failed to create subscription. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Complete your subscription in the new tab that just opened.",
        });
        onClose();
        onUpgrade();
      }
    } catch (error) {
      console.error('Stripe error:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to payment system. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSkip = () => {
    console.log('Paywall: User skipped upgrade');
    onClose();
  };

  const handlePurchase = async (id: string) => {
    if (isNative) {
      return handleNativePurchase(id);
    } else {
      return handleStripeCheckout(id);
    }
  };

  const renderProducts = () => {
    if (isNative) {
      return nativeProducts.map((product) => (
        <Card 
          key={product.identifier} 
          className={`border-2 ${
            product.duration === 'month' 
              ? 'border-blue-500' 
              : 'border-green-500'
          }`}
        >
          <CardContent className="p-3">
            <div className="text-center mb-2">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Smartphone className="w-3 h-3 text-primary" />
                <span className="text-xs text-primary font-medium">Native Purchase</span>
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                {product.title}
              </h3>
              <div className={`text-xl font-bold mt-1 ${
                product.duration === 'month' 
                  ? 'text-blue-600 dark:text-blue-400' 
                  : 'text-green-600 dark:text-green-400'
              }`}>
                {product.priceString}
              </div>
              {product.duration === 'year' && (
                <div className="text-xs text-green-600 dark:text-green-400 font-semibold bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded-full mt-1 inline-block">
                  Save 72% • Best Value
                </div>
              )}
            </div>
            <ul className="space-y-1 mb-3">
              <li className="flex items-center gap-2">
                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Unlimited habits</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Smart notifications</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Progress analytics</span>
              </li>
            </ul>
            <Button
              onClick={() => handlePurchase(product.identifier)}
              disabled={isProcessing}
              className={`w-full py-2 text-sm ${
                product.duration === 'month'
                  ? 'bg-blue-600 hover:bg-blue-700' 
                  : 'bg-green-600 hover:bg-green-700'
              } text-white rounded-lg`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                `Subscribe ${product.duration === 'month' ? 'Monthly' : 'Annually'}`
              )}
            </Button>
          </CardContent>
        </Card>
      ));
    } else {
      return prices.map((price) => (
        <Card 
          key={price.id} 
          className={`border-2 ${
            price.interval === 'month' 
              ? 'border-blue-500' 
              : 'border-green-500'
          }`}
        >
          <CardContent className="p-3">
            <div className="text-center mb-2">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                {price.products?.name || `${price.interval === 'month' ? 'Monthly' : 'Annual'} Pro`}
              </h3>
              <div className={`text-xl font-bold mt-1 ${
                price.interval === 'month' 
                  ? 'text-blue-600 dark:text-blue-400' 
                  : 'text-green-600 dark:text-green-400'
              }`}>
                ${(price.unit_amount / 100).toFixed(2)}
                <span className="text-sm font-normal text-gray-500">
                  /{price.interval}
                </span>
              </div>
              {price.interval === 'year' && (
                <div className="text-xs text-green-600 dark:text-green-400 font-semibold bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded-full mt-1 inline-block">
                  Save 72% • Just $0.83/month
                </div>
              )}
            </div>
            <ul className="space-y-1 mb-3">
              <li className="flex items-center gap-2">
                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Unlimited habits</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Smart notifications</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Progress analytics</span>
              </li>
            </ul>
            <Button
              onClick={() => handlePurchase(price.id)}
              disabled={isProcessing}
              className={`w-full py-2 text-sm ${
                price.interval === 'month'
                  ? 'bg-blue-600 hover:bg-blue-700' 
                  : 'bg-green-600 hover:bg-green-700'
              } text-white rounded-lg`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                `Choose ${price.interval === 'month' ? 'Monthly' : 'Annual'}`
              )}
            </Button>
          </CardContent>
        </Card>
      ));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleSkip}>
      <DialogContent className="sm:max-w-md max-w-[85vw] max-h-[85vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg p-3 gap-1 m-1">
        <DialogHeader className="text-center space-y-1">
          <div className="flex justify-center">
            <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-500" />
          </div>
          <DialogTitle className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">
            Upgrade to Pro
          </DialogTitle>
          {isNative && (
            <p className="text-xs text-primary font-medium">
              Native mobile subscription
            </p>
          )}
        </DialogHeader>
        
        <div className="space-y-2">
          <div className="text-center">
            <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Unlock unlimited habits and premium features!
            </p>
          </div>

          {loadingPrices ? (
            <div className="flex items-center justify-center py-3">
              <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
              <span className="ml-2 text-sm text-gray-500">Loading plans...</span>
            </div>
          ) : (
            <div className="grid gap-2">
              {renderProducts()}
            </div>
          )}

          <p className="text-xs text-gray-500 dark:text-gray-400 text-center px-4">
            Cancel anytime • No hidden fees
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaywallModal;