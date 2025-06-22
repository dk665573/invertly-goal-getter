
import React from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { X, Check, Star } from 'lucide-react';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  if (!isOpen) return null;

  const features = [
    'Unlimited habit tracking',
    'Smart notifications',
    'Advanced analytics',
    'Custom habit schedules',
    'Export your data',
    'Priority support'
  ];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white rounded-3xl shadow-2xl">
        <CardHeader className="pb-4 text-center">
          <div className="flex items-center justify-between mb-4">
            <div></div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="p-2 h-auto"
            >
              <X size={20} />
            </Button>
          </div>
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full flex items-center justify-center mb-4">
            <Star className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-800 mb-2">
            Upgrade to Premium
          </CardTitle>
          <p className="text-gray-600">
            Unlock all features and supercharge your habit building journey
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl border border-blue-100">
            <div className="text-center mb-4">
              <div className="text-3xl font-bold text-gray-800">$9.99</div>
              <div className="text-sm text-gray-600">per month</div>
            </div>
            
            <div className="space-y-3">
              {features.map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
                    <Check size={12} className="text-green-600" />
                  </div>
                  <span className="text-sm text-gray-700">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Button
              onClick={onUpgrade}
              className="w-full h-12 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-xl font-semibold"
            >
              Upgrade Now
            </Button>
            
            <Button
              onClick={onClose}
              variant="ghost"
              className="w-full h-12 text-gray-600 hover:text-gray-800 rounded-xl"
            >
              Continue with Free Version
            </Button>
          </div>

          <div className="text-center text-xs text-gray-500">
            Cancel anytime • 7-day free trial
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PaywallModal;
