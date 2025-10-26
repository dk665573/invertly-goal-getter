import { supabase } from '@/integrations/supabase/client';
import { BUILD_INFO } from '@/config/buildInfo';

export interface IAPLogEvent {
  event_type: string;
  event_data?: Record<string, any>;
  user_agent?: string;
  referrer?: string;
}

/**
 * Log IAP events to database via user-analytics edge function
 * This allows us to track IAP flow events from native devices
 */
export const logIAPEvent = async (eventType: string, eventData?: Record<string, any>) => {
  // ALWAYS log to console first (can't be blocked)
  const logPrefix = `📊 [IAP-${eventType}]`;
  console.log(`${logPrefix} START:`, eventData);
  
  try {
    const { data, error } = await supabase.functions.invoke('user-analytics', {
      body: {
        event_type: `iap_${eventType}`,
        event_data: {
          ...eventData,
          timestamp: new Date().toISOString(),
          source: 'native_iap_service',
          buildInfo: BUILD_INFO
        },
        user_agent: navigator.userAgent,
        referrer: window.location.href
      }
    });

    if (error) {
      console.error(`${logPrefix} SUPABASE-ERROR:`, error);
      // Don't throw - allow operation to continue
    } else {
      console.log(`${logPrefix} SUCCESS`);
    }
  } catch (error) {
    // Log error but don't propagate - app should continue working even if analytics fail
    console.error(`${logPrefix} EXCEPTION:`, error);
  }
};

// Convenience methods for common IAP events
export const iapLogger = {
  init: (data?: Record<string, any>) => logIAPEvent('init', data),
  productLoad: (data?: Record<string, any>) => logIAPEvent('product_load', data),
  purchaseStart: (data?: Record<string, any>) => logIAPEvent('purchase_start', data),
  purchaseApproved: (data?: Record<string, any>) => logIAPEvent('purchase_approved', data),
  purchaseVerified: (data?: Record<string, any>) => logIAPEvent('purchase_verified', data),
  purchaseError: (data?: Record<string, any>) => logIAPEvent('purchase_error', data),
  purchaseCancelled: (data?: Record<string, any>) => logIAPEvent('purchase_cancelled', data),
  restoreStart: (data?: Record<string, any>) => logIAPEvent('restore_start', data),
  restoreComplete: (data?: Record<string, any>) => logIAPEvent('restore_complete', data),
  validatorCall: (data?: Record<string, any>) => logIAPEvent('validator_call', data),
  validatorResponse: (data?: Record<string, any>) => logIAPEvent('validator_response', data)
};