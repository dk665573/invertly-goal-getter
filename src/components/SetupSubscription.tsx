import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const SetupSubscription = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);
  const [priceIds, setPriceIds] = useState<{monthly: string, annual: string} | null>(null);
  const { toast } = useToast();

  const handleSetup = async () => {
    setIsLoading(true);
    try {
      console.log('Setting up Stripe products and prices...');
      
      const { data, error } = await supabase.functions.invoke('setup-products');

      console.log('Setup response:', { data, error });

      if (error) {
        console.error('Setup error:', error);
        toast({
          title: "Setup failed",
          description: error.message || "Failed to setup products. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (data?.success) {
        setPriceIds({
          monthly: data.products.monthly.priceId,
          annual: data.products.annual.priceId
        });
        setSetupComplete(true);
        toast({
          title: "Setup Complete!",
          description: "Stripe products and prices have been created successfully.",
        });
        console.log('Setup complete, price IDs:', data.products);
      }
    } catch (error) {
      console.error('Error during setup:', error);
      toast({
        title: "Connection Error",
        description: "Unable to setup products. Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (setupComplete && priceIds) {
    return (
      <Card className="border-green-200 bg-green-50 dark:bg-green-900/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-700 dark:text-green-300">
            <CheckCircle className="w-5 h-5" />
            Setup Complete!
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-green-600 dark:text-green-400">
            Stripe products and prices have been created successfully.
          </p>
          <div className="bg-green-100 dark:bg-green-900/40 p-3 rounded-lg">
            <p className="text-sm font-medium text-green-800 dark:text-green-200">Price IDs created:</p>
            <ul className="text-xs text-green-700 dark:text-green-300 mt-1 space-y-1">
              <li>Monthly: <code className="bg-green-200 dark:bg-green-800 px-1 rounded">{priceIds.monthly}</code></li>
              <li>Annual: <code className="bg-green-200 dark:bg-green-800 px-1 rounded">{priceIds.annual}</code></li>
            </ul>
          </div>
          <p className="text-sm text-green-600 dark:text-green-400">
            You can now test subscriptions! Refresh the page to see the changes.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
          <AlertCircle className="w-5 h-5" />
          Subscription Setup Required
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-amber-600 dark:text-amber-400">
          Your Stripe products and prices need to be set up before subscriptions can work.
        </p>
        <div className="bg-amber-100 dark:bg-amber-900/40 p-3 rounded-lg">
          <p className="text-sm text-amber-700 dark:text-amber-300">
            This will create:
          </p>
          <ul className="text-sm text-amber-700 dark:text-amber-300 mt-1 space-y-1">
            <li>• Monthly Premium product ($2.99/month)</li>
            <li>• Annual Premium product ($9.99/year)</li>
            <li>• Corresponding price IDs in Stripe</li>
          </ul>
        </div>
        <Button
          onClick={handleSetup}
          disabled={isLoading}
          className="w-full bg-amber-600 hover:bg-amber-700 text-white"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Setting up...
            </>
          ) : (
            <>
              <Settings className="w-4 h-4 mr-2" />
              Setup Stripe Products
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};

export default SetupSubscription;