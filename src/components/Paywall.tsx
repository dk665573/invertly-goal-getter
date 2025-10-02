import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X } from 'lucide-react';

interface PaywallProps {
  isOpen: boolean;
  onClose: () => void;
  onSubscribe: () => void;
}

const Paywall = ({ isOpen, onClose, onSubscribe }: PaywallProps) => {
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

        <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-4">
          Cancel anytime. No hidden fees.
        </p>
      </DialogContent>
    </Dialog>
  );
};

export default Paywall;