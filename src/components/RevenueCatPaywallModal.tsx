import React from 'react';
import RevenueCatPaywall from './RevenueCatPaywall';
import { useSubscription } from '@/contexts/SubscriptionContext';

interface RevenueCatPaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const RevenueCatPaywallModal: React.FC<RevenueCatPaywallModalProps> = ({ isOpen, onClose }) => {
  const { refreshSubscription } = useSubscription();

  const handleSuccess = async () => {
    // Force refresh subscription status after successful purchase
    await refreshSubscription(true);
  };

  return (
    <RevenueCatPaywall
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={handleSuccess}
    />
  );
};

export default RevenueCatPaywallModal;
