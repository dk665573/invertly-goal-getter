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
  const { refreshSubscription } = useSubscription();

  useEffect(() => {
    
    if (sessionId) {
      refreshSubscription();
    }
  }, [sessionId, refreshSubscription]);

  const handleContinue = () => {
    navigate('/');
  };

  return (
    <div className="min-h-dvh bg-gradient-to-br from-green-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center safe-area-all">
      <div className="p-4 w-full max-w-md mx-auto">
      <Card className="w-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-0 shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Payment Successful!
          </CardTitle>
        </CardHeader>
        
        <CardContent className="text-center space-y-4">
          <div className="text-green-600 dark:text-green-400 font-semibold">
            ✅ Subscription activated! Welcome to Premium!
          </div>
          
          <p className="text-gray-600 dark:text-gray-400">
            Thank you for subscribing to Inverso Premium! Your account has been upgraded and you now have access to all premium features.
          </p>
          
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
    </div>
  );
};

export default Success;