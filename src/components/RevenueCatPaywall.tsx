import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, Loader2 } from 'lucide-react';
import { revenueCatServiceEnhanced as revenueCatService } from '@/services/revenueCatServiceEnhanced';
import { useToast } from '@/hooks/use-toast';
import { iapLogger } from '@/services/iapLogger';

interface RevenueCatPaywallProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const RevenueCatPaywall: React.FC<RevenueCatPaywallProps> = ({ isOpen, onClose, onSuccess }) => {
  const [offerings, setOfferings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    console.log('[Paywall] Component mounted, isOpen:', isOpen);
    if (isOpen) {
      console.log('[Paywall] Opening - will load offerings');
      loadOfferings();
    }
  }, [isOpen]);

  const loadOfferings = async () => {
    console.log('[Paywall] loadOfferings() ENTRY');
    let timeoutId: NodeJS.Timeout | null = null;
    
    try {
      setLoading(true);
      console.log('[Paywall] Loading state set to TRUE');
      
      // Add a safety timeout that triggers after 20 seconds
      timeoutId = setTimeout(() => {
        console.error('[Paywall] TIMEOUT: Still loading after 20 seconds');
        setLoading(false);
        setOfferings(null);
        toast({
          title: "Loading timed out",
          description: "Please check your connection and try again",
          variant: "destructive"
        });
      }, 20000);
      
      console.log('[Paywall] Logging product_load start...');
      await iapLogger.productLoad({ action: 'load_start' });
      console.log('[Paywall] product_load logged');
      
      console.log('[Paywall] Checking RC initialization status...');
      const isInitialized = revenueCatService.getInitializationStatus();
      console.log('[Paywall] RC initialized:', isInitialized);
      
      if (!isInitialized) {
        throw new Error('RevenueCat not initialized. Please restart the app.');
      }

      console.log('[Paywall] Calling getOfferings()...');
      const startTime = Date.now();
      const result = await revenueCatService.getOfferings();
      const loadTime = Date.now() - startTime;
      console.log('[Paywall] getOfferings() returned in', loadTime, 'ms:', result);
      
      clearTimeout(timeoutId);
      timeoutId = null;
      
      setOfferings(result);
      await iapLogger.productLoad({ 
        action: 'load_success', 
        hasOfferings: !!result,
        packageCount: result?.current?.availablePackages?.length || 0,
        loadTimeMs: loadTime
      });

      if (!result?.current?.availablePackages?.length) {
        throw new Error('No subscription packages available. Please check RevenueCat dashboard configuration.');
      }
      
      console.log('[Paywall] Offerings loaded successfully');
    } catch (error) {
      console.error('[Paywall] ERROR in loadOfferings:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      
      await iapLogger.purchaseError({ 
        error: errorMessage,
        stage: 'load_offerings',
        isTimeout: errorMessage.includes('timed out')
      });

      let userMessage = "Failed to load subscription options";
      let description = errorMessage;

      // Provide specific guidance based on error type
      if (errorMessage.includes('timed out')) {
        userMessage = "Connection timeout";
        description = "Loading took too long. Please check your internet connection and try again.";
      } else if (errorMessage.includes('not initialized')) {
        userMessage = "Service not ready";
        description = "Please restart the app and try again.";
      } else if (errorMessage.includes('No subscription packages')) {
        userMessage = "No subscriptions available";
        description = "Subscription options are being configured. Please try again later.";
      }

      toast({
        title: userMessage,
        description,
        variant: "destructive"
      });
      
      setOfferings(null);
    } finally {
      console.log('[Paywall] Setting loading to FALSE');
      setLoading(false);
    }
  };

  const handlePurchase = async (packageToPurchase: any) => {
    try {
      setPurchasing(true);
      await iapLogger.purchaseStart({ 
        productId: packageToPurchase.product?.identifier,
        price: packageToPurchase.product?.priceString
      });
      
      const result = await revenueCatService.purchasePackage(packageToPurchase);
      
      if (result.success) {
        await iapLogger.purchaseVerified({ 
          productId: packageToPurchase.product?.identifier,
          hasEntitlements: revenueCatService.getActiveSubscriptions().length > 0
        });
        toast({
          title: "Success!",
          description: "You're now a Pro member 🎉",
        });
        onSuccess?.();
        onClose();
      } else if (result.error?.userCancelled) {
        await iapLogger.purchaseCancelled({ 
          productId: packageToPurchase.product?.identifier
        });
      } else {
        throw result.error;
      }
    } catch (error: any) {
      console.error('Purchase failed:', error);
      await iapLogger.purchaseError({ 
        error: error.message || 'Unknown error',
        stage: 'purchase',
        productId: packageToPurchase.product?.identifier
      });
      toast({
        title: "Purchase Failed",
        description: error.message || "Something went wrong",
        variant: "destructive"
      });
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    try {
      setPurchasing(true);
      await iapLogger.restoreStart();
      const result = await revenueCatService.restorePurchases();
      
      if (result.success) {
        const hasActive = revenueCatService.getActiveSubscriptions().length > 0;
        await iapLogger.restoreComplete({ 
          hasActiveSubscriptions: hasActive,
          subscriptionCount: revenueCatService.getActiveSubscriptions().length
        });
        
        if (hasActive) {
          toast({
            title: "Restored!",
            description: "Your subscription has been restored",
          });
          onSuccess?.();
          onClose();
        } else {
          toast({
            title: "No Purchases Found",
            description: "We couldn't find any active subscriptions",
            variant: "destructive"
          });
        }
      }
    } catch (error: any) {
      await iapLogger.purchaseError({ 
        error: error.message || 'Unknown error',
        stage: 'restore'
      });
      toast({
        title: "Restore Failed",
        description: error.message || "Something went wrong",
        variant: "destructive"
      });
    } finally {
      setPurchasing(false);
    }
  };

  const premiumFeatures = [
    "Unlimited habits tracking",
    "Unlimited goal sessions",
    "Advanced analytics",
    "Custom habit reminders",
    "Priority support",
    "Ad-free experience"
  ];

  if (!revenueCatService.isNativePlatform()) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upgrade to Pro</DialogTitle>
          </DialogHeader>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground mb-4">
              Native subscriptions are only available on iOS and Android apps.
            </p>
            <Button onClick={onClose} className="w-full">
              Close
            </Button>
          </CardContent>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Crown className="text-primary" />
            Upgrade to Pro
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-primary" size={48} />
          </div>
        ) : offerings?.current ? (
          <div className="space-y-6">
            <Card className="border-primary/20">
              <CardContent className="p-6">
                <h3 className="font-semibold text-lg mb-4">Premium Features</h3>
                <ul className="space-y-3">
                  {premiumFeatures.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <Check className="text-primary mt-0.5 flex-shrink-0" size={20} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {offerings.current.availablePackages?.map((pkg: any) => (
              <Card key={pkg.identifier} className="border-2 border-primary">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-bold text-lg">{pkg.packageType}</h4>
                      <p className="text-sm text-muted-foreground">
                        {pkg.product.priceString} / {pkg.product.subscriptionPeriod}
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => handlePurchase(pkg)}
                    disabled={purchasing}
                    className="w-full"
                  >
                    {purchasing ? (
                      <>
                        <Loader2 className="animate-spin mr-2" size={16} />
                        Processing...
                      </>
                    ) : (
                      `Subscribe ${pkg.product.priceString}`
                    )}
                  </Button>
                </CardContent>
              </Card>
            ))}

            <div className="space-y-2">
              <Button
                variant="ghost"
                onClick={handleRestore}
                disabled={purchasing}
                className="w-full"
              >
                Restore Purchases
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Subscriptions automatically renew. Cancel anytime from your App Store account.
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 space-y-4">
            <X className="mx-auto text-destructive" size={48} />
            <div>
              <p className="text-muted-foreground mb-2">
                Unable to load subscription options
              </p>
              <p className="text-sm text-muted-foreground">
                Please check your connection and try again
              </p>
            </div>
            <div className="space-y-2">
              <Button onClick={loadOfferings} variant="default" className="w-full">
                Retry
              </Button>
              <Button onClick={onClose} variant="outline" className="w-full">
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RevenueCatPaywall;
