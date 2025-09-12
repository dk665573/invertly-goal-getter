import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, Sparkles, Loader2, Smartphone } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { nativePurchaseService, NativeProduct } from '../services/nativePurchaseService';
import PrivacyPolicyModal from './PrivacyPolicyModal';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [nativeProducts, setNativeProducts] = useState<NativeProduct[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const { toast } = useToast();
  const { isSubscribed } = useSubscription();

  // Fetch native products and force refresh subscription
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

  // Listen for subscription changes and close modal when purchase completes
  useEffect(() => {
    if (isSubscribed && isLoading) {
      // Purchase completed successfully
      setIsLoading(false);
      setLoadingMessage('');
      
      toast({
        title: "Subscription Activated!",
        description: "Welcome to Pro! You now have access to all premium features.",
      });
      
      // Give user time to see success message before closing
      setTimeout(() => {
        onClose();
      }, 1500);
    }
  }, [isSubscribed, isLoading, onClose, toast]);

  const handlePurchase = async (productId: string) => {
    if (isLoading) return;
    
    console.log('🛒 Initiating purchase:', productId);
    setIsLoading(true);
    setLoadingMessage('Initiating purchase...');
    
    try {
      const result = await nativePurchaseService.purchaseProduct(productId);
      console.log('✅ Purchase initiated:', result);
      
      if (result.status === 'initiated') {
        // For real purchases, show status and let event handlers complete the flow
        setLoadingMessage('Complete purchase in Apple\'s purchase sheet...');
        // Don't close modal yet - wait for entitlement update
      } else if (result.testMode) {
        // Mock purchase completed immediately
        setLoadingMessage('Purchase completed!');
        toast({
          title: "Subscription Activated!",
          description: "Welcome to Pro! You now have access to all premium features.",
        });
        setTimeout(() => {
          onClose();
        }, 1500);
      }
    } catch (error: any) {
      console.error('❌ Purchase failed:', error);
      setIsLoading(false);
      setLoadingMessage('');
      
      if (error.message?.includes('cancelled')) {
        toast({
          title: "Purchase Cancelled",
          description: "Your subscription purchase was cancelled.",
          variant: "default"
        });
      } else {
        toast({
          title: "Purchase Failed",
          description: error.message || "Unable to complete purchase. Please try again.",
          variant: "destructive"
        });
      }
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
            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
              Invertly Pro — {product.duration === 'month' ? 'Monthly' : 'Annual'}
            </h3>
            <div className="mt-2">
              <div className="text-lg font-bold text-green-600 dark:text-green-400">
                3-day free trial
              </div>
              <div className={`text-sm ${
                product.duration === 'month' 
                  ? 'text-blue-600 dark:text-blue-400' 
                  : 'text-green-600 dark:text-green-400'
              }`}>
                3-day free trial, then {product.priceString}/{product.duration}. Auto-renews until canceled.
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Manage or cancel anytime in Subscriptions.
              </div>
            </div>
            {product.duration === 'year' && (
              <div className="text-xs text-green-600 dark:text-green-400 font-semibold bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full mt-2 inline-block">
                Save 70% • Best Value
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
              disabled={isLoading || loadingPrices}
              className={`w-full h-12 text-base font-semibold ${
                product.duration === 'month'
                  ? 'bg-blue-600 hover:bg-blue-700' 
                  : 'bg-green-600 hover:bg-green-700'
              } text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {(isLoading || loadingPrices) ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {loadingPrices ? 'Loading products...' : loadingMessage || 'Processing...'}
                </>
              ) : (
                `Start 3-Day Free Trial`
              )}
            </Button>
        </CardContent>
      </Card>
    ));
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleSkip}>
      <DialogContent className="max-w-[90vw] w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4">
        <DialogHeader className="text-center space-y-3">
          <div className="flex justify-center">
            <Crown className="w-8 h-8 text-yellow-500" />
          </div>
          <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Upgrade to Pro
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="text-center">
            <div className="w-12 h-12 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">
              Start your 3-day FREE trial!
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Unlock unlimited habits and premium features. Cancel anytime during trial.
            </p>
          </div>

          <div className="space-y-4">
            {renderProducts()}
          </div>

          <div className="text-center space-y-2">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Free trial auto-renews to paid subscription unless canceled • No hidden fees • Secure mobile payments
            </p>
            <div className="flex items-center justify-center gap-2 text-xs">
              <button
                onClick={() => setShowPrivacyPolicy(true)}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
              >
                Privacy Policy
              </button>
              <span className="text-gray-400">·</span>
              <button
                onClick={() => window.open('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/', '_blank')}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
              >
                Terms of Use
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
      
      {/* Privacy Policy Modal */}
      {showPrivacyPolicy && (
        <PrivacyPolicyModal
          isOpen={showPrivacyPolicy}
          onClose={() => setShowPrivacyPolicy(false)}
        />
      )}
    </Dialog>
  );
};

export default PaywallModal;