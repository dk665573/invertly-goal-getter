
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, Sparkles, Loader2 } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [prices, setPrices] = useState<any[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const { toast } = useToast();

  // Fetch available prices
  useEffect(() => {
    const fetchPrices = async () => {
      try {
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
          console.error('Error fetching prices:', error);
        } else {
          setPrices(data || []);
          console.log('PaywallModal loaded prices:', data);
          console.log('Price IDs available:', data?.map(p => ({ id: p.id, interval: p.interval, amount: p.unit_amount })));
        }
      } catch (error) {
        console.error('Error fetching prices:', error);
      } finally {
        setLoadingPrices(false);
      }
    };

    console.log('PaywallModal useEffect triggered, isOpen:', isOpen);
    if (isOpen) {
      console.log('Fetching prices...');
      fetchPrices();
    }
  }, [isOpen]);

  const handleStripeCheckout = async (priceId: string) => {
    console.log('=== PAYWALL MODAL: handleStripeCheckout CALLED ===');
    console.log('Price ID received:', priceId);
    console.log('isProcessing before:', isProcessing);
    
    setIsProcessing(true);
    console.log('isProcessing after setIsProcessing(true):', true);
    
    try {
      console.log('=== PAYWALL MODAL: STARTING SUBSCRIPTION CREATION ===');
      console.log('Price ID:', priceId);
      
      const { data: { session } } = await supabase.auth.getSession();
      console.log('Session check:', { hasSession: !!session, userEmail: session?.user?.email });
      
      if (!session) {
        console.error('No session found in PaywallModal');
        toast({
          title: "Authentication required",
          description: "Please sign in to upgrade your subscription.",
          variant: "destructive",
        });
        return;
      }

      console.log('About to call create-subscription function...');
      console.log('Request payload:', { priceId });
      console.log('Supabase URL:', (supabase as any).supabaseUrl);
      console.log('Session token exists:', !!session.access_token);
      
      const { data, error } = await supabase.functions.invoke('create-subscription', {
        body: { priceId },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      
      console.log('Raw response data:', data);
      console.log('Raw error:', error);
      console.log('Error details:', error ? JSON.stringify(error, null, 2) : 'No error object');

      console.log('=== PAYWALL MODAL: SUBSCRIPTION RESPONSE ===');
      console.log('Data:', data);
      console.log('Error:', error);

      if (error) {
        console.error('Subscription creation error:', error);
        toast({
          title: "Subscription failed",
          description: error.message || "Failed to create subscription. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (data?.url) {
        console.log('Opening checkout URL:', data.url);
        window.open(data.url, '_blank');
        toast({
          title: "Redirecting to Stripe",
          description: "Complete your subscription in the new tab that just opened.",
        });
        
        onClose();
        onUpgrade();
      } else {
        console.error('No checkout URL received in response');
        toast({
          title: "Error",
          description: "Unable to start subscription process. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error in PaywallModal handleStripeCheckout:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to payment system. Please check your internet connection and try again.",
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

  return (
    <Dialog open={isOpen} onOpenChange={handleSkip}>
      <DialogContent className="sm:max-w-lg max-w-[95vw] max-h-[95vh] overflow-y-auto bg-white dark:bg-gray-800 border-0 rounded-2xl shadow-2xl m-4">{" "}
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Crown className="w-6 h-6 text-yellow-500" />
              Upgrade to Pro
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkip}
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="space-y-4 sm:space-y-6 px-2 sm:px-0">
          <div className="text-center">
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4">
              <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 px-2">
              Unlock unlimited habits and premium features to supercharge your success!
            </p>
          </div>

          {loadingPrices ? (
            <div className="flex items-center justify-center py-6 sm:py-8">
              <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin text-gray-400" />
              <span className="ml-2 text-sm sm:text-base text-gray-500">Loading plans...</span>
            </div>
          ) : (
            <div className="grid gap-3 sm:gap-4">
              {prices.map((price) => (
                <Card 
                  key={price.id} 
                  className={`border-2 relative overflow-hidden ${
                    price.interval === 'month' 
                      ? 'border-blue-500' 
                      : 'border-green-500'
                  }`}
                >
                  <div className={`absolute top-0 right-0 text-white px-2 sm:px-3 py-1 text-xs font-semibold rounded-bl-lg ${
                    price.interval === 'month' ? 'bg-blue-500' : 'bg-green-500'
                  }`}>
                    {price.interval === 'month' ? 'POPULAR' : 'BEST VALUE'}
                  </div>
                  <CardContent className="p-4 sm:p-6">
                    <div className="text-center mb-3 sm:mb-4">
                      <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-gray-100">
                        {price.products?.name || `${price.interval === 'month' ? 'Monthly' : 'Annual'} Pro`}
                      </h3>
                      <div className={`text-2xl sm:text-3xl font-bold mt-1 sm:mt-2 ${
                        price.interval === 'month' 
                          ? 'text-blue-600 dark:text-blue-400' 
                          : 'text-green-600 dark:text-green-400'
                      }`}>
                        ${(price.unit_amount / 100).toFixed(2)}
                        <span className="text-sm sm:text-base font-normal text-gray-500">
                          /{price.interval}
                        </span>
                      </div>
                      {price.interval === 'year' && (
                        <div className="text-xs sm:text-sm text-green-600 dark:text-green-400 font-semibold bg-green-50 dark:bg-green-900/20 px-2 sm:px-3 py-1 rounded-full mt-1 sm:mt-2 inline-block">
                          Save 72% • Just $0.83/month
                        </div>
                      )}
                    </div>
                    <ul className="space-y-2 sm:space-y-3 mb-3 sm:mb-4">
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
                      {price.interval === 'year' && (
                        <li className="flex items-center gap-2">
                          <Check className="w-3 h-3 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                          <span className="text-sm sm:text-base text-gray-700 dark:text-gray-300">Priority support</span>
                        </li>
                      )}
                    </ul>
                    <Button
                      onClick={() => {
                        console.log('=== PAYWALL MODAL: BUTTON CLICKED ===');
                        console.log('Price ID:', price.id);
                        console.log('Is Processing:', isProcessing);
                        handleStripeCheckout(price.id);
                      }}
                      disabled={isProcessing}
                      className={`w-full py-2 sm:py-3 text-sm sm:text-base ${
                        price.interval === 'month'
                          ? 'bg-blue-600 hover:bg-blue-700' 
                          : 'bg-green-600 hover:bg-green-700'
                      } text-white rounded-xl`}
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
              ))}
            </div>
          )}

          <Button
            variant="outline"
            onClick={handleSkip}
            disabled={isProcessing}
            className="w-full border-gray-300 dark:border-gray-600 rounded-xl py-2 sm:py-3 h-auto text-sm sm:text-base"
          >
            Skip for Now
          </Button>

          <p className="text-xs text-gray-500 dark:text-gray-400 text-center px-4">
            Cancel anytime • No hidden fees
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaywallModal;
