import { supabase } from '@/integrations/supabase/client';
import { Capacitor } from '@capacitor/core';

const DEVICE_ID_KEY = 'inverso_device_id';

export const deviceIdService = {
  async getOrCreateDeviceId(): Promise<string> {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_ID_KEY, id);
      
      // Save to Supabase for analytics
      try {
        const platform = Capacitor.getPlatform(); // 'web', 'ios', 'android'
        await supabase.from('device_ids').insert({
          device_id: id,
          platform,
        });
        console.log('[DeviceId] Created and saved to Supabase:', id, 'platform:', platform);
      } catch (e) {
        console.warn('[DeviceId] Failed to save to Supabase:', e);
      }
    }
    return id;
  },

  getDeviceId(): string | null {
    return localStorage.getItem(DEVICE_ID_KEY);
  },

  /**
   * Link device_id to authenticated user - triggers migration of goal_sessions/habits
   */
  async linkToUser(userId: string): Promise<boolean> {
    const deviceId = this.getDeviceId();
    if (!deviceId) {
      console.log('[DeviceId] No device_id to link');
      return false;
    }

    try {
      const { error } = await supabase
        .from('device_ids')
        .update({ user_id: userId })
        .eq('device_id', deviceId);

      if (error) {
        console.error('[DeviceId] Failed to link user:', error);
        return false;
      }

      console.log('[DeviceId] Linked device', deviceId, 'to user', userId);
      return true;
    } catch (e) {
      console.error('[DeviceId] Error linking user:', e);
      return false;
    }
  },

  clearDeviceId(): void {
    localStorage.removeItem(DEVICE_ID_KEY);
  }
};
