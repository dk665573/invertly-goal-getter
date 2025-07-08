import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface ZapierTriggerData {
  webhook_url: string;
  event_type: string;
  data?: Record<string, any>;
}

export const useZapier = () => {
  const [isLoading, setIsLoading] = useState(false);

  const triggerWebhook = async (triggerData: ZapierTriggerData) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('zapier-webhook', {
        body: {
          webhook_url: triggerData.webhook_url,
          event_type: triggerData.event_type,
          data: triggerData.data || {},
        },
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Zapier webhook trigger error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    triggerWebhook,
    isLoading,
  };
};