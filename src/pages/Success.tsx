import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { supabase } from '@/integrations/supabase/client';

const Success = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = searchParams.get('session_id');
  const { refreshSubscription, isSubscribed, planType } = useSubscription();
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    // Trigger manual sync if we have a session ID and aren't subscribed yet
    if (sessionId && !isSubscribed && retryCount < 10) {
      const timeouts = [1000, 3000, 5000, 7000, 10000, 15000, 20000, 25000, 30000, 35000];
      
      const timeout = setTimeout(async () => {
        console.log(`Attempt ${retryCount + 1}: Triggering subscription sync...`);
        
        // First try to sync the subscription manually
        try {
          await supabase.functions.invoke('sync-subscription');
          console.log('Manual sync triggered');
        } catch (error) {
          console.error('Manual sync failed:', error);
        }
        
        // Then refresh subscription status
        await refreshSubscription();
        setRetryCount(prev => prev + 1);
        
        if (retryCount >= 9) {
          setIsRefreshing(false);
        }
      }, timeouts[retryCount] || 5000);

      return () => clearTimeout(timeout);
    } else if (isSubscribed) {
      setIsRefreshing(false);
    }
  }, [sessionId, refreshSubscription, isSubscribed, retryCount]);

  const handleContinue = () => {
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
      <Card className="max-w-md w-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-0 shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Payment Successful!
          </CardTitle>
        </CardHeader>
        
        <CardContent className="text-center space-y-4">
          {isRefreshing && !isSubscribed ? (
            <div className="flex items-center justify-center space-x-2 text-blue-600 dark:text-blue-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Activating your subscription...</span>
            </div>
          ) : isSubscribed ? (
            <div className="text-green-600 dark:text-green-400 font-semibold">
              ✅ Subscription activated! Welcome to {planType === 'month' ? 'Monthly' : 'Annual'} Premium!
            </div>
          ) : (
            <div className="text-amber-600 dark:text-amber-400">
              Payment successful! Subscription activation may take a few minutes.
            </div>
          )}
          
          <p className="text-gray-600 dark:text-gray-400">
            Thank you for subscribing to Invo Premium! {isSubscribed ? 'Your account has been upgraded and you now have access to all premium features.' : 'Your subscription will be activated shortly.'}
          </p>
          
          <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-4">
            <h3 className="font-semibold text-green-800 dark:text-green-200 mb-2">
              What's included:
            </h3>
            <ul className="text-sm text-green-700 dark:text-green-300 space-y-1">
              <li>✓ Unlimited habits</li>
              <li>✓ Smart notifications</li>
              <li>✓ Progress analytics</li>
              <li>✓ Priority support</li>
            </ul>
          </div>

          {sessionId && (
            <div className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-700 p-2 rounded">
              Session ID: {sessionId}
            </div>
          )}
          
          <Button 
            onClick={handleContinue}
            className="w-full bg-green-600 hover:bg-green-700 text-white"
          >
            Continue to Dashboard
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Success;