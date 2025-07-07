import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

const EmailConfirmed = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    toast({
      title: "Email confirmed!",
      description: "Your email has been successfully verified.",
    });
  }, [toast]);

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
            Email Confirmed!
          </CardTitle>
        </CardHeader>
        
        <CardContent className="text-center space-y-4">
          <div className="text-green-600 dark:text-green-400 font-semibold">
            ✅ Your email has been successfully verified!
          </div>
          
          <p className="text-gray-600 dark:text-gray-400">
            Thank you for confirming your email address. Your account is now fully activated and you can access all features.
          </p>
          
          <Button 
            onClick={handleContinue}
            className="w-full bg-green-600 hover:bg-green-700 text-white rounded-xl py-3 h-auto"
          >
            Continue to App
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default EmailConfirmed;