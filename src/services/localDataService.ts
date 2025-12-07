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
   * Save goal session to both localStorage AND Supabase (with device_id as user_id)
   */
  async saveGoalSession(session: LocalGoalSession, deviceId: string): Promise<string | null> {
    // 1. Save to localStorage
    const localHistory = this.getLocalGoals();
    const localId = crypto.randomUUID();
    const sessionWithMeta = {
      ...session,
      id: localId,
      date: session.date || new Date().toISOString()
    };
    localHistory.unshift(sessionWithMeta);
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(localHistory));

    // 2. Also save to Supabase with device_id as user_id
    try {
      await supabase.from('goal_sessions').insert({
        user_id: deviceId,
        goal: session.goal,
        failures: session.failures.filter(f => f.trim()),
        successes: session.successes.filter(s => s.trim()),
      });
      console.log('[LocalData] Saved to Supabase with deviceId:', deviceId);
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
