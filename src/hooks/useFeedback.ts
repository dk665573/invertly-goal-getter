import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface FeedbackData {
  type: 'bug' | 'feature' | 'general' | 'rating';
  rating?: number;
  message: string;
  page_url?: string;
  device_info?: Record<string, any>;
}

export const useFeedback = () => {
  const [isLoading, setIsLoading] = useState(false);

  const submitFeedback = async (feedback: FeedbackData) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('user-feedback', {
        body: {
          type: feedback.type,
          rating: feedback.rating,
          message: feedback.message,
          page_url: feedback.page_url || window.location.href,
          device_info: feedback.device_info || {
            user_agent: navigator.userAgent,
            screen_resolution: `${screen.width}x${screen.height}`,
            viewport: `${window.innerWidth}x${window.innerHeight}`,
          },
        },
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Feedback submission error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    submitFeedback,
    isLoading,
  };
};