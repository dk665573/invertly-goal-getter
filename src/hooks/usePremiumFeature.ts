import { useSubscription } from '@/contexts/SubscriptionContext';

export interface PremiumFeatureGate {
  hasAccess: boolean;
  showUpgrade: boolean;
  isLoading: boolean;
  planType: string;
}

export const usePremiumFeature = (featureName?: string): PremiumFeatureGate => {
  const { isSubscribed, isLoading, planType } = useSubscription();

  return {
    hasAccess: isSubscribed,
    showUpgrade: !isSubscribed && !isLoading,
    isLoading,
    planType
  };
};

export default usePremiumFeature;