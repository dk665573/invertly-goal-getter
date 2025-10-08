import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X } from 'lucide-react';
import PrivacyPolicyModal from './PrivacyPolicyModal';
import TermsOfServiceModal from './TermsOfServiceModal';
import { useSubscription } from "@/contexts/SubscriptionContext";
import { logIAPEvent } from "@/services/iapLogger";

interface PaywallProps {
  isOpen: boolean;
  onClose: () => void;
  onSubscribe: () => void;
}

const Paywall = ({ isOpen, onClose, onSubscribe }: PaywallProps) => {
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showTermsOfService, setShowTermsOfService] = useState(false);
  const { refreshSubscription } = useSubscription();
  
  useEffect(() => {
    if (isOpen) {
      // Heartbeat + force a fresh subscription check when the paywall opens
      logIAPEvent('paywall_open', { path: window.location.pathname }).catch(() => {});
      refreshSubscription(true).catch((e) => console.warn('Paywall refreshSubscription failed', e));
    }
  }, [isOpen, refreshSubscription]);
  
  const premiumFeatures = [
    "Unlimited habits tracking",
    "Advanced analytics & insights", 
    "Custom habit categories",
    "Cloud sync across devices",
    "Premium themes & customization",
    "Priority customer support"
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent aria-describedby="paywall-desc" className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        <p id="paywall-desc" className="sr-only">Unlock all features and take your habit tracking to the next level.</p>
        <DialogHeader className="text-center space-y-4 mb-6">
          <div className="flex justify-center">
            <Crown className="w-12 h-12 text-yellow-500" />
          </div>
          <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Upgrade to Premium
          </DialogTitle>
          <p className="text-gray-600 dark:text-gray-400">
            Unlock all features and take your habit tracking to the next level
          </p>
        </DialogHeader>

        <Card className="border-2 border-yellow-500 bg-yellow-50 dark:bg-yellow-900/20 mb-6">
          <CardContent className="p-4">
            <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-3">
              Premium Features
            </h3>
            <div className="space-y-2">
              {premiumFeatures.map((feature, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    {feature}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <Button
            onClick={onSubscribe}
            className="w-full h-12 bg-yellow-600 hover:bg-yellow-700 text-white font-semibold text-lg"
          >
            <Crown className="w-5 h-5 mr-2" />
            Choose Your Plan
          </Button>
          
          <Button
            onClick={onClose}
            variant="ghost"
            className="w-full text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            Maybe Later
          </Button>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 space-y-3">
          <div className="text-center">
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Invertly Pro Subscription
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
              • Monthly Plan: $2.99/month<br />
              • Annual Plan: $9.99/year (Best Value - Save 70%)<br />
              • Auto-renews unless cancelled<br />
              • Cancel anytime, no hidden fees
            </p>
          </div>
          
          <div className="flex justify-center gap-4 text-xs">
            <button
              onClick={() => setShowPrivacyPolicy(true)}
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              Privacy Policy
            </button>
            <span className="text-gray-400">•</span>
            <button
              onClick={() => setShowTermsOfService(true)}
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              Terms of Use
            </button>
          </div>
        </div>
      </DialogContent>
      
      {showPrivacyPolicy && (
        <PrivacyPolicyModal
          isOpen={showPrivacyPolicy}
          onClose={() => setShowPrivacyPolicy(false)}
        />
      )}
      
      {showTermsOfService && (
        <TermsOfServiceModal
          isOpen={showTermsOfService}
          onClose={() => setShowTermsOfService(false)}
        />
      )}
    </Dialog>
  );
};

export default Paywall;
