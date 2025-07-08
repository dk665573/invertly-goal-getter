import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface AnalyticsEvent {
  event_type: string;
  event_data?: Record<string, any>;
  user_agent?: string;
  referrer?: string;
}

export const useAnalytics = () => {
  const [isLoading, setIsLoading] = useState(false);

  const trackEvent = async (event: AnalyticsEvent) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('user-analytics', {
        body: {
          event_type: event.event_type,
          event_data: event.event_data,
          user_agent: event.user_agent || navigator.userAgent,
          referrer: event.referrer || document.referrer,
        },
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Analytics tracking error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    trackEvent,
    isLoading,
  };
};