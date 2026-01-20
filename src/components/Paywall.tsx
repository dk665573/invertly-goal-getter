import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check } from 'lucide-react';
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
      <DialogContent aria-describedby="paywall-desc" className="max-w-md w-full bg-card border-border rounded-xl shadow-2xl p-6">
        <p id="paywall-desc" className="sr-only">Unlock all features and take your habit tracking to the next level.</p>
        <DialogHeader className="text-center space-y-4 mb-6">
          <div className="flex justify-center">
            <div className="p-3 rounded-full bg-primary/10 border border-primary/20">
              <Crown className="w-10 h-10 text-primary" />
            </div>
          </div>
          <DialogTitle className="text-2xl font-light tracking-tight text-foreground">
            Upgrade to Pro
          </DialogTitle>
          <p className="text-muted-foreground text-sm">
            Unlock all features and take your habit tracking to the next level
          </p>
        </DialogHeader>

        <Card className="border border-primary/20 bg-primary/5 mb-6">
          <CardContent className="p-4">
            <h3 className="font-medium text-foreground mb-3 text-sm uppercase tracking-wide">
              Premium Features
            </h3>
            <div className="space-y-2.5">
              {premiumFeatures.map((feature, index) => (
                <div key={index} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="text-sm text-foreground/80">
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
            className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-base rounded-xl"
          >
            <Crown className="w-5 h-5 mr-2" />
            Choose Your Plan
          </Button>
          
          <Button
            onClick={onClose}
            variant="ghost"
            className="w-full text-muted-foreground hover:text-foreground hover:bg-muted/50"
          >
            Maybe Later
          </Button>
        </div>

        <div className="mt-6 pt-4 border-t border-border space-y-3">
          <div className="text-center">
            <p className="text-xs font-medium text-foreground/70 mb-2 uppercase tracking-wide">
              Inverso Pro Subscription
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              • Monthly Plan: $2.99/month<br />
              • Annual Plan: $9.99/year (Best Value - Save 70%)<br />
              • Auto-renews unless cancelled<br />
              • Cancel anytime, no hidden fees
            </p>
          </div>
          
          <div className="flex justify-center gap-4 text-xs">
            <button
              onClick={() => setShowPrivacyPolicy(true)}
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Privacy Policy
            </button>
            <span className="text-muted-foreground/50">•</span>
            <button
              onClick={() => setShowTermsOfService(true)}
              className="text-muted-foreground hover:text-primary transition-colors"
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