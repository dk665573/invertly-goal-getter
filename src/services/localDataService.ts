import { supabase } from '@/integrations/supabase/client';

export interface LocalGoalSession {
  id?: string;
  goal: string;
  failures: string[];
  successes: string[];
  date: string;
}

const LOCAL_HISTORY_KEY = 'inverso-history';

export const localDataService = {
  /**
   * Save goal session to both localStorage AND Supabase (with device_id column)
   */
  async saveGoalSession(session: LocalGoalSession, deviceId: string): Promise<string | null> {
    console.log('[LocalData] saveGoalSession called with deviceId:', deviceId);
    console.log('[LocalData] Session to save:', session);
    
    // 1. Save to localStorage
    const localHistory = this.getLocalGoals();
    console.log('[LocalData] Current local history length:', localHistory.length);
    
    const localId = crypto.randomUUID();
    const sessionWithMeta = {
      ...session,
      id: localId,
      date: session.date || new Date().toISOString()
    };
    localHistory.unshift(sessionWithMeta);
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(localHistory));
    console.log('[LocalData] Saved to localStorage, new length:', localHistory.length);

    // 2. Also save to Supabase with device_id (no user_id for anonymous)
    try {
      const { data, error } = await supabase.from('goal_sessions').insert({
        device_id: deviceId,
        goal: session.goal,
        failures: session.failures.filter(f => f.trim()),
        successes: session.successes.filter(s => s.trim()),
      } as any).select();
      
      if (error) {
        console.error('[LocalData] Supabase insert error:', error);
      } else {
        console.log('[LocalData] Saved to Supabase with device_id:', deviceId, 'data:', data);
      }
    } catch (e) {
      console.warn('[LocalData] Failed to save to Supabase:', e);
    }

    return localId;
  },

  getLocalGoals(): LocalGoalSession[] {
    try {
      const saved = localStorage.getItem(LOCAL_HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  },

  /**
   * When user signs in, migrate their anonymous data from device_id to real user_id
   */
  async migrateToUser(realUserId: string, deviceId: string): Promise<{ success: boolean; migratedGoals: number; migratedHabits: number }> {
    let migratedGoals = 0;
    let migratedHabits = 0;

    try {
      // Update goal_sessions
      const { data: goalData } = await supabase
        .from('goal_sessions')
        .update({ user_id: realUserId })
        .eq('user_id', deviceId)
        .select('id');
      
      migratedGoals = goalData?.length || 0;

      // Update habits
      const { data: habitData } = await supabase
        .from('habits')
        .update({ user_id: realUserId })
        .eq('user_id', deviceId)
        .select('id');

      migratedHabits = habitData?.length || 0;

      // Clear localStorage after migration
      localStorage.removeItem(LOCAL_HISTORY_KEY);
      localStorage.removeItem('inverso-habits');

      console.log('[LocalData] Migration complete:', { migratedGoals, migratedHabits });
      return { success: true, migratedGoals, migratedHabits };
    } catch (e) {
      console.error('[LocalData] Migration failed:', e);
      return { success: false, migratedGoals: 0, migratedHabits: 0 };
    }
  },

  clearLocalData(): void {
    localStorage.removeItem(LOCAL_HISTORY_KEY);
    localStorage.removeItem('inverso-habits');
  }
};
