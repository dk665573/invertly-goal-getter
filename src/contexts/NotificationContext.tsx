import React, { createContext, useContext, useCallback, useRef, useState, useEffect } from 'react';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { convertTo24Hour } from '@/components/habit-tracker/utils';
import { Habit } from '@/components/habit-tracker/types';
import { supabase } from '@/integrations/supabase/client';

interface NotificationContextType {
  scheduleHabitNotification: (habit: Habit, notificationTime: string, occurrenceId?: string) => Promise<void>;
  cancelHabitNotifications: (habitId: string) => Promise<void>;
  cancelAllNotifications: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
  isInitialized: boolean;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export const useNativeNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNativeNotifications must be used within NotificationProvider');
  }
  return context;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const notificationIds = useRef<Map<string, number[]>>(new Map());
  const occurrenceToNotificationMap = useRef<Map<string, number>>(new Map());
  const nextId = useRef(1);

  const initialize = useCallback(async (): Promise<void> => {
    if (isInitialized) return;

    if (!Capacitor.isNativePlatform()) {
      setIsInitialized(true);
      return;
    }

    try {
      // ANDROID: Create enhanced notification channel with high priority
      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({
          id: 'habit-reminders',
          name: 'Habit Reminders',
          description: 'Daily reminders for your habits - high priority for reliable delivery',
          importance: 5, // IMPORTANCE_HIGH
          visibility: 1, // VISIBILITY_PUBLIC
          sound: 'default',
          vibration: true,
          lights: true,
          lightColor: '#3B82F6'
        });
      }
      
      // Set up notification tap handlers
      await setupNotificationHandlers();
      
      setIsInitialized(true);
    } catch (error) {
      console.error('❌ Error initializing native notifications:', error);
      throw error;
    }
  }, [isInitialized]);

  const setupNotificationHandlers = useCallback(async () => {
    await LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
      const data = notification.notification.extra;
      if (data?.habitId) {
        // Handle notification tap
        window.location.href = '/';
      }
    });
  }, []);

  const logToSupabase = useCallback(async (logType: string, message: string, habitId?: string, metadata?: any) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      await supabase.from('notification_logs').insert({
        user_id: session.user.id,
        habit_id: habitId || null,
        log_type: logType,
        message: message,
        metadata: metadata || {}
      });
    } catch (error) {
      console.error('Failed to log to Supabase:', error);
    }
  }, []);

  const parseNotificationTime = useCallback((timeString: string) => {
    const time24 = convertTo24Hour(timeString);
    const [hoursStr, minutesStr] = time24.split(':');
    return { 
      hour24: parseInt(hoursStr, 10), 
      minutes: parseInt(minutesStr, 10) 
    };
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    await initialize();
    
    if (!Capacitor.isNativePlatform()) {
      // Fallback to web notifications
      if (!('Notification' in window)) return false;
      if (Notification.permission === 'granted') return true;
      if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        return permission === 'granted';
      }
      return false;
    }

    try {
      const currentPermissions = await LocalNotifications.checkPermissions();
      
      if (currentPermissions.display === 'granted') {
        return true;
      }

      const requestResult = await LocalNotifications.requestPermissions();
      return requestResult.display === 'granted';
    } catch (error) {
      console.error('Error checking notification permissions:', error);
      return false;
    }
  }, [initialize]);

  const scheduleHabitNotification = useCallback(async (habit: Habit, notificationTime: string, occurrenceId?: string): Promise<void> => {
    try {
      await initialize();
    } catch (initError) {
      console.error(`❌ Failed to initialize service:`, initError);
      throw initError;
    }
    
    // Generate unique notification ID based on habit and current timestamp
    const timestamp = Date.now();
    const habitIdHash = habit.id.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    const notificationId = Math.abs(habitIdHash) % 100000 + Math.floor(timestamp / 1000) % 100000;
    
    // Store mapping for cancellation
    if (occurrenceId) {
      occurrenceToNotificationMap.current.set(occurrenceId, notificationId);
    }
    
    // Track notification ID by habit ID
    const existingIds = notificationIds.current.get(habit.id) || [];
    if (!existingIds.includes(notificationId)) {
      existingIds.push(notificationId);
      notificationIds.current.set(habit.id, existingIds);
    }
    
    // Check if notification already exists
    if (Capacitor.isNativePlatform()) {
      try {
        const pendingNotifications = await LocalNotifications.getPending();
        const existingNotification = pendingNotifications.notifications.find(n => n.id === notificationId);
        
        if (existingNotification) {
          return;
        }
      } catch (error) {
        console.warn('Could not check pending notifications:', error);
      }
    }
    
    const hasPermission = await requestPermission();
    if (!hasPermission) {
      console.warn(`⚠️ No notification permission for: ${habit.title}, but continuing for debugging`);
    }

    // Parse notification time
    const { hour24, minutes } = parseNotificationTime(notificationTime);

    // Create notification date in local timezone
    const dueDateParts = habit.next_due_date.split('-');
    const year = parseInt(dueDateParts[0]);
    const month = parseInt(dueDateParts[1]) - 1;
    const day = parseInt(dueDateParts[2]);
    
    const notificationDate = new Date(year, month, day, hour24, minutes, 0, 0);
    
    // Check if notification time is in the past and reschedule if needed
    const now = new Date();
    if (notificationDate <= now) {
      let nextOccurrence = new Date(notificationDate);
      
      switch (habit.frequency) {
        case 'daily':
          nextOccurrence.setDate(nextOccurrence.getDate() + 1);
          break;
        case 'weekly':
          nextOccurrence.setDate(nextOccurrence.getDate() + 7);
          break;
        case 'monthly':
          nextOccurrence.setMonth(nextOccurrence.getMonth() + 1);
          break;
        case 'quarterly':
          nextOccurrence.setMonth(nextOccurrence.getMonth() + 3);
          break;
        default:
          nextOccurrence.setDate(nextOccurrence.getDate() + 1);
      }
      
      // Ensure we're not scheduling too far in the future
      const maxFutureTime = new Date();
      maxFutureTime.setMonth(maxFutureTime.getMonth() + 3);
      
      if (nextOccurrence > maxFutureTime) {
        await logToSupabase('error', 'Next occurrence too far in future', habit.id, {
          frequency: habit.frequency,
          next_occurrence: nextOccurrence.toISOString(),
          max_allowed: maxFutureTime.toISOString()
        });
        return;
      }
      
      notificationDate.setTime(nextOccurrence.getTime());
      
      await logToSupabase('schedule', `Rescheduled past notification to next occurrence`, habit.id, {
        original_time: now.toISOString(),
        new_time: notificationDate.toISOString(),
        frequency: habit.frequency
      });
    }

    if (Capacitor.isNativePlatform()) {
      const motivationalMessages = [
        "Let's lock it in! 🔒",
        "Build the streak! 🔥",
        "Let's go! 💪",
        "One step closer. 🚶‍♀️",
        "Make it stick! 🧠",
        "You've got this! 🙌",
        "Habit mode: ON. ✅",
        "Stack that win! 🧱",
        "Keep building! 🔧",
        "Start strong! 🚀"
      ];
      
      const randomMessage = motivationalMessages[Math.floor(Math.random() * motivationalMessages.length)];
      
      const notificationConfig: any = {
        title: habit.title,
        body: randomMessage,
        id: notificationId,
        schedule: {
          at: notificationDate,
          repeats: false,
          allowWhileIdle: true,
        },
        sound: 'default',
        actionTypeId: 'HABIT_REMINDER',
        data: {
          habitId: habit.id,
          occurrenceId: occurrenceId || notificationId.toString(),
          scheduledFor: notificationDate.toISOString()
        }
      };

      try {
        await LocalNotifications.schedule({
          notifications: [notificationConfig]
        });
        
        await logToSupabase('schedule', `Successfully scheduled notification`, habit.id, {
          notification_id: notificationId,
          scheduled_for: notificationDate.toISOString(),
          platform: 'native'
        });
        
      } catch (error) {
        console.error(`❌ Error scheduling notification for "${habit.title}":`, error);
        
        await logToSupabase('error', `Failed to schedule notification: ${error.message}`, habit.id, {
          error: error.message,
          stack: error.stack
        });
        
        throw error;
      }
    }
  }, [initialize, requestPermission, parseNotificationTime, logToSupabase]);

  const cancelHabitNotifications = useCallback(async (habitId: string): Promise<void> => {
    const idsToCancel = notificationIds.current.get(habitId) || [];
    
    if (idsToCancel.length === 0) {
      return;
    }

    if (Capacitor.isNativePlatform()) {
      try {
        await LocalNotifications.cancel({
          notifications: idsToCancel.map(id => ({ id }))
        });
      } catch (error) {
        console.error('Error canceling notifications:', error);
      }
    }
    
    // Clean up tracking
    notificationIds.current.delete(habitId);
    
    // Clean up occurrence mappings
    for (const [occurrenceId, notificationId] of occurrenceToNotificationMap.current.entries()) {
      if (idsToCancel.includes(notificationId)) {
        occurrenceToNotificationMap.current.delete(occurrenceId);
      }
    }
  }, []);

  const cancelAllNotifications = useCallback(async (): Promise<void> => {
    if (Capacitor.isNativePlatform()) {
      try {
        const pendingNotifications = await LocalNotifications.getPending();
        await LocalNotifications.cancel({
          notifications: pendingNotifications.notifications.map(n => ({ id: n.id }))
        });
      } catch (error) {
        console.error('Error canceling all notifications:', error);
      }
    }
    
    // Clear all tracking
    notificationIds.current.clear();
    occurrenceToNotificationMap.current.clear();
  }, []);

  // Initialize on mount
  useEffect(() => {
    initialize();
  }, [initialize]);

  const value: NotificationContextType = {
    scheduleHabitNotification,
    cancelHabitNotifications,
    cancelAllNotifications,
    requestPermission,
    isInitialized
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};