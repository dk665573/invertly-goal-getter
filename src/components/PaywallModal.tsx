import React from "react";
import RevenueCatPaywall from "./RevenueCatPaywall";
import { useSubscription } from "@/contexts/SubscriptionContext";

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

const PaywallModal = ({ isOpen, onClose, onUpgrade }: PaywallModalProps) => {
  const { refreshSubscription } = useSubscription();

  const handleSuccess = async () => {
    await refreshSubscription(true);
    onUpgrade();
  };

  return (
    <RevenueCatPaywall
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={handleSuccess}
    />
  );
};

export default PaywallModal;
