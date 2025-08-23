import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, Sparkles, Loader2, Smartphone } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { nativePurchaseService, NativeProduct } from '../services/nativePurchaseService';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [nativeProducts, setNativeProducts] = useState<NativeProduct[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const { toast } = useToast();

  // Fetch native products
  useEffect(() => {
    const fetchProducts = async () => {
      console.log('🔍 PAYWALL: Fetching native products...');
      setLoadingPrices(true);
      try {
        await nativePurchaseService.initialize();
        const products = await nativePurchaseService.getProducts();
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
      const result = await nativePurchaseService.purchaseProduct(productId);
      
      if (result.receipt) {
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
            Native purchases not configured. Please check your app settings.
          </p>
          <Button onClick={handleSkip} variant="outline">
            Continue with Free Version
          </Button>
        </div>
      );
    }

    // Sort products to show annual first (higher conversion)
    const sortedProducts = [...nativeProducts].sort((a, b) => {
      if (a.duration === 'year' && b.duration === 'month') return -1;
      if (a.duration === 'month' && b.duration === 'year') return 1;
      return 0;
    });

    return sortedProducts.map((product, index) => {
      const isRecommended = product.duration === 'year';
      const isPopular = index === 0; // First item (annual)
      
      return (
        <Card 
          key={product.identifier} 
          className={`relative transition-all duration-300 hover:scale-[1.02] ${
            isRecommended 
              ? 'border-2 border-gradient-to-r from-purple-500 to-pink-500 ring-2 ring-purple-200 dark:ring-purple-800 shadow-xl' 
              : 'border border-gray-200 dark:border-gray-700 hover:border-gray-300'
          }`}
        >
          {isRecommended && (
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
              <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-1 rounded-full text-xs font-bold shadow-lg animate-pulse">
                ⭐ MOST POPULAR ⭐
              </div>
            </div>
          )}
          
          <CardContent className={`p-6 ${isRecommended ? 'bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20' : ''}`}>
            <div className="text-center mb-4">
              <h3 className={`text-xl font-bold ${isRecommended ? 'text-purple-900 dark:text-purple-100' : 'text-gray-900 dark:text-gray-100'}`}>
                {product.title}
              </h3>
              
              <div className="mt-3">
                <div className={`text-2xl font-bold ${isRecommended ? 'text-purple-600 dark:text-purple-400' : 'text-green-600 dark:text-green-400'}`}>
                  FREE for 3 days
                </div>
                <div className={`text-lg font-semibold mt-1 ${
                  product.duration === 'month' 
                    ? 'text-blue-600 dark:text-blue-400' 
                    : 'text-purple-600 dark:text-purple-400'
                }`}>
                  Then {product.priceString}/{product.duration}
                </div>
                
                {product.duration === 'year' && (
                  <div className="mt-2 space-y-1">
                    <div className="text-sm font-semibold text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30 px-4 py-1 rounded-full inline-block">
                      Save 70% vs Monthly
                    </div>
                    <div className="text-xs text-gray-500 line-through">
                      Was $35.88/year
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className={`space-y-3 mb-6 ${isRecommended ? 'bg-white/50 dark:bg-gray-800/50 rounded-lg p-4' : ''}`}>
              {[
                { icon: Check, text: "Unlimited habits & goals", highlight: true },
                { icon: Sparkles, text: "AI-powered insights", highlight: isRecommended },
                { icon: Check, text: "Advanced analytics & reports" },
                { icon: Check, text: "Priority support & updates" },
                ...(isRecommended ? [{ icon: Crown, text: "Exclusive premium features", highlight: true }] : [])
              ].map((feature, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <feature.icon className={`w-5 h-5 flex-shrink-0 ${
                    feature.highlight 
                      ? 'text-purple-600 dark:text-purple-400' 
                      : 'text-green-500'
                  }`} />
                  <span className={`text-sm font-medium ${
                    feature.highlight 
                      ? 'text-purple-800 dark:text-purple-200' 
                      : 'text-gray-700 dark:text-gray-300'
                  }`}>
                    {feature.text}
                  </span>
                </div>
              ))}
            </div>
            
            <Button
              onClick={() => handlePurchase(product.identifier)}
              disabled={isProcessing}
              size="lg"
              className={`w-full h-14 text-lg font-bold rounded-xl transition-all duration-300 transform hover:scale-105 ${
                isRecommended
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 shadow-lg hover:shadow-xl' 
                  : 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700'
              } text-white border-0`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Start Free Trial
                  {isRecommended && <Crown className="w-5 h-5" />}
                </span>
              )}
            </Button>
            
            {isRecommended && (
              <div className="text-center mt-3">
                <div className="text-xs text-purple-600 dark:text-purple-400 font-medium animate-pulse">
                  🔥 Limited time: Best value plan
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      );
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleSkip}>
      <DialogContent className="max-w-[90vw] w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4">
        <DialogHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="relative">
              <Crown className="w-12 h-12 text-yellow-500 animate-pulse" />
              <Sparkles className="w-4 h-4 text-yellow-400 absolute -top-1 -right-1 animate-bounce" />
            </div>
          </div>
          <div className="space-y-2">
            <DialogTitle className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Unlock Your Full Potential
            </DialogTitle>
            <div className="flex items-center justify-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 font-medium">
              <Sparkles className="w-4 h-4" />
              <span>Join 10,000+ users achieving their goals</span>
            </div>
          </div>
        </DialogHeader>
        
        <div className="space-y-6">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-red-100 to-orange-100 dark:from-red-900/30 dark:to-orange-900/30 px-4 py-2 rounded-full mb-4 border border-red-200 dark:border-red-700">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium text-red-700 dark:text-red-300">
                ⏱️ Limited time offer - Try free for 3 days
              </span>
            </div>
            
            <div className="w-16 h-16 bg-gradient-to-br from-purple-500 via-pink-500 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            
            <h3 className="text-2xl font-bold mb-3 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Transform Your Life in 3 Days
            </h3>
            
            <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
              Join thousands who've achieved their goals with our premium features. 
              <span className="font-semibold text-purple-600 dark:text-purple-400"> Start your journey risk-free.</span>
            </p>
          </div>

          <div className="space-y-6">
            {renderProducts()}
          </div>

          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-4 text-xs text-gray-500 dark:text-gray-400">
              <div className="flex items-center gap-1">
                <Check className="w-3 h-3 text-green-500" />
                <span>Cancel anytime</span>
              </div>
              <div className="flex items-center gap-1">
                <Check className="w-3 h-3 text-green-500" />
                <span>No hidden fees</span>
              </div>
              <div className="flex items-center gap-1">
                <Check className="w-3 h-3 text-green-500" />
                <span>Secure payments</span>
              </div>
            </div>
            
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Free trial auto-renews unless canceled 24 hours before trial ends
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaywallModal;