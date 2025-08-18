import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, Sparkles, Loader2, Smartphone } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { revenueCatService, RevenueCatProduct } from "@/services/revenueCatService";

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [nativeProducts, setNativeProducts] = useState<RevenueCatProduct[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const { toast } = useToast();

  // Fetch RevenueCat products
  useEffect(() => {
    const fetchProducts = async () => {
      console.log('🔍 PAYWALL: Fetching RevenueCat products...');
      setLoadingPrices(true);
      try {
        await revenueCatService.initialize();
        const products = await revenueCatService.getOfferings();
        console.log('🔍 PAYWALL: Products loaded:', products);
        setNativeProducts(products);
      } catch (error) {
        console.error('🔍 PAYWALL ERROR: Failed to load products:', error);
        toast({
          title: "Error",
          description: "Failed to load subscription options. Please restart the app and try again.",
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

  const handleSkip = () => {
    console.log('Paywall: User skipped upgrade');
    onClose();
  };

  const renderProducts = () => {
    if (loadingPrices) {
      return (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
          <span className="text-sm text-muted-foreground">Loading subscription options...</span>
        </div>
      );
    }

    if (!nativeProducts || nativeProducts.length === 0) {
      return (
        <div className="text-center py-8 space-y-4">
          <p className="text-muted-foreground">No subscription options available.</p>
          <p className="text-xs text-red-500">
            RevenueCat products not configured. Please check your app settings.
          </p>
          <Button onClick={handleSkip} variant="outline">
            Continue with Free Version
          </Button>
        </div>
      );
    }

    return nativeProducts.map((product) => (
      <Card 
        key={product.identifier} 
        className={`border-2 ${
          product.duration === 'month' 
            ? 'border-blue-500' 
            : 'border-green-500'
        }`}
      >
        <CardContent className="p-4">
          <div className="text-center mb-3">
            <div className="flex items-center justify-center gap-1 mb-2">
              <Smartphone className="w-4 h-4 text-primary" />
              <span className="text-xs text-primary font-medium">Native Mobile Subscription</span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
              {product.title}
            </h3>
            <div className={`text-2xl font-bold mt-2 ${
              product.duration === 'month' 
                ? 'text-blue-600 dark:text-blue-400' 
                : 'text-green-600 dark:text-green-400'
            }`}>
              {product.priceString}
            </div>
            {product.duration === 'year' && (
              <div className="text-xs text-green-600 dark:text-green-400 font-semibold bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full mt-2 inline-block">
                Save 72% • Best Value
              </div>
            )}
          </div>
          <ul className="space-y-2 mb-4">
            <li className="flex items-center gap-3">
              <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Unlimited habits and goals</span>
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Smart notifications</span>
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Progress analytics</span>
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Priority support</span>
            </li>
          </ul>
          <Button
            onClick={() => handlePurchase(product.identifier)}
            disabled={isProcessing}
            className={`w-full h-12 text-base font-semibold ${
              product.duration === 'month'
                ? 'bg-blue-600 hover:bg-blue-700' 
                : 'bg-green-600 hover:bg-green-700'
            } text-white rounded-lg`}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              `Subscribe ${product.duration === 'month' ? 'Monthly' : 'Annually'}`
            )}
          </Button>
        </CardContent>
      </Card>
    ));
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleSkip}>
      <DialogContent className="max-w-[90vw] w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4">
        <DialogHeader className="text-center space-y-2">
          <div className="flex justify-center">
            <Crown className="w-8 h-8 text-yellow-500" />
          </div>
          <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Upgrade to Pro
          </DialogTitle>
          <p className="text-sm text-primary font-medium">
            Native mobile subscription
          </p>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="text-center">
            <div className="w-12 h-12 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">
              Unlock unlimited habits and premium features!
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Transform your goal achievement with our premium mobile experience
            </p>
          </div>

          <div className="space-y-4">
            {renderProducts()}
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
            Cancel anytime • No hidden fees • Secure mobile payments
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaywallModal;