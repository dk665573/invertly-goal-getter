
import React from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { X, Check, Star, Sparkles } from 'lucide-react';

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
      <Card className="w-full max-w-md bg-white rounded-3xl shadow-2xl border-0 overflow-hidden">
        <CardHeader className="pb-6 text-center relative bg-gradient-to-br from-yellow-50 to-orange-50">
          <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/5 to-orange-500/5"></div>
          <div className="relative">
            <div className="flex items-center justify-between mb-6">
              <div></div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="p-2 h-auto hover:bg-white/80 rounded-xl"
              >
                <X size={20} />
              </Button>
            </div>
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-yellow-500/25">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900 mb-3">
              Upgrade to Premium
            </CardTitle>
            <p className="text-gray-600 leading-relaxed">
              Unlock all features and supercharge your habit building journey
            </p>
          </div>
        </CardHeader>
        <CardContent className="space-y-8 p-8">
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-2xl border border-blue-100/50">
            <div className="text-center mb-6">
              <div className="text-3xl font-bold text-gray-900">$9.99</div>
              <div className="text-sm text-gray-600">per month</div>
            </div>
            
            <div className="space-y-4">
              {features.map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Check size={14} className="text-green-600" />
                  </div>
                  <span className="text-sm text-gray-700">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <Button
              onClick={onUpgrade}
              className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-semibold shadow-lg shadow-blue-500/25 transition-all"
            >
              Start Free Trial
            </Button>
            
            <Button
              onClick={onClose}
              variant="ghost"
              className="w-full h-12 text-gray-600 hover:text-gray-800 hover:bg-gray-50 rounded-2xl transition-all"
            >
              Continue with Free Version
            </Button>
          </div>

          <div className="text-center text-xs text-gray-500">
            7-day free trial • Cancel anytime • No commitment
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PaywallModal;
