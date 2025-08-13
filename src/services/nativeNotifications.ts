
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { convertTo24Hour } from '@/components/habit-tracker/utils';
import { Habit } from '@/components/habit-tracker/types';
import { supabase } from '@/integrations/supabase/client';

export class NativeNotificationService {
  private static instance: NativeNotificationService;
  private notificationIds: Map<string, number[]> = new Map();
  private nextId = 1;
  private isInitialized = false;

  static getInstance(): NativeNotificationService {
    if (!NativeNotificationService.instance) {
      NativeNotificationService.instance = new NativeNotificationService();
    }
    return NativeNotificationService.instance;
  }

  private async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    console.log('🔔 [INIT] Starting notification service initialization...');
    console.log('🔔 [INIT] Platform:', Capacitor.getPlatform());
    console.log('🔔 [INIT] Is Native Platform:', Capacitor.isNativePlatform());

    if (!Capacitor.isNativePlatform()) {
      console.log('🔔 [INIT] Web platform detected - skipping native initialization');
      this.isInitialized = true;
      return;
    }

    try {
      // ANDROID FIX: Create enhanced notification channel with high priority
      if (Capacitor.getPlatform() === 'android') {
        console.log('🤖 [ANDROID] Creating notification channel...');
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
        
        console.log('🤖 Android notification channel created with high priority settings');
      }
      
      // Set up notification tap handlers
      await this.setupNotificationHandlers();
      
      this.isInitialized = true;
      console.log('✅ Native notifications initialized successfully');
      
      // ANDROID: Log important setup information
      if (Capacitor.getPlatform() === 'android') {
        console.log('🤖 Android Notification Setup Complete');
        console.log('🤖 Channel: habit-reminders (High Priority)');
        console.log('🤖 Permissions needed: POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM');
        console.log('🤖 For reliable delivery, disable battery optimization for this app');
      }
    } catch (error) {
      console.error('❌ Error initializing native notifications:', error);
      throw error;
    }
  }

  async requestPermission(): Promise<boolean> {
    await this.initialize();
    
    if (!Capacitor.isNativePlatform()) {
      // Fallback to web notifications for browser/PWA
      if (!('Notification' in window)) {
        console.log('This browser does not support notifications');
        return false;
      }

      if (Notification.permission === 'granted') {
        return true;
      }

      if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        return permission === 'granted';
      }

      return false;
    }

    try {
      // Check current permissions first
      const currentPermissions = await LocalNotifications.checkPermissions();
      console.log('🔔 Current notification permissions:', currentPermissions);
      console.log('🔔 Permission display status:', currentPermissions.display);
      
      if (currentPermissions.display === 'granted') {
        console.log('✅ Notification permissions already granted');
        // ANDROID FIX: Also request battery optimization bypass for reliable notifications
        if (Capacitor.getPlatform() === 'android') {
          await this.requestAndroidBatteryOptimizationBypass();
        }
        return true;
      }

      // Request permissions if not granted
      console.log('🔔 Requesting notification permissions...');
      const permission = await LocalNotifications.requestPermissions();
      console.log('🔔 Permission request result:', permission);
      console.log('🔔 Display permission after request:', permission.display);
      
      const isGranted = permission.display === 'granted';
      console.log('🔔 Final permission status:', isGranted ? 'GRANTED' : 'DENIED');
      
      // ANDROID FIX: Request battery optimization bypass after permission is granted
      if (isGranted && Capacitor.getPlatform() === 'android') {
        await this.requestAndroidBatteryOptimizationBypass();
      }
      
      return isGranted;
    } catch (error) {
      console.error('❌ Error requesting notification permissions:', error);
      return false;
    }
  }

  // ANDROID FIX: Request battery optimization bypass for reliable background notifications
  private async requestAndroidBatteryOptimizationBypass(): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') return;
    
    try {
      // This will be handled by native Android code - we'll log the intent
      console.log('🔋 Android: Requesting battery optimization bypass for reliable notifications');
      console.log('🔋 Note: User may need to manually disable battery optimization in device settings');
      
      // Note: In a real app, you would use a Capacitor plugin to show the battery optimization settings
      // For now, we'll log instructions for the user
      console.log('📱 Android Users: To ensure notifications work reliably:');
      console.log('📱 1. Go to Settings > Battery > Battery Optimization');
      console.log('📱 2. Find your app and select "Don\'t optimize"');
      console.log('📱 3. Or disable "Adaptive Battery" for this app');
      
    } catch (error) {
      console.error('Error requesting battery optimization bypass:', error);
    }
  }

  // Log notification events to Supabase for debugging
  private async logToSupabase(logType: 'schedule' | 'cancel' | 'trigger' | 'error' | 'debug', message: string, habitId?: string, metadata?: any): Promise<void> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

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
  }

  // Schedule notification for specific habit occurrence
  async scheduleHabitNotification(habit: Habit, notificationTime: string, occurrenceId?: string): Promise<void> {
    console.log(`🔔 [SCHEDULE] ===== SCHEDULING NOTIFICATION =====`);
    console.log(`🔔 [SCHEDULE] Habit title: "${habit.title}"`);
    console.log(`🔔 [SCHEDULE] Habit ID: ${habit.id}`);
    console.log(`🔔 [SCHEDULE] Notification time: ${notificationTime}`);
    console.log(`🔔 [SCHEDULE] Next due date: ${habit.next_due_date}`);
    console.log(`🔔 [SCHEDULE] Occurrence ID: ${occurrenceId || 'none'}`);
    
    try {
      console.log(`🔔 [SCHEDULE] Initializing service...`);
      await this.initialize();
      console.log(`🔔 [SCHEDULE] Service initialized successfully`);
    } catch (initError) {
      console.error(`❌ [SCHEDULE] Failed to initialize service:`, initError);
      throw initError;
    }
    
    // Generate notification ID based on occurrenceId if provided, otherwise use habit ID
    let notificationId: number;
    if (occurrenceId) {
      // Use occurrence ID to generate consistent notification ID for this specific occurrence
      notificationId = this.generateNotificationIdFromString(occurrenceId);
      console.log(`🔔 [SCHEDULE] Generated notification ID from occurrence ID: ${notificationId} (from ${occurrenceId})`);
    } else {
      // Fallback to habit ID-based generation for backward compatibility
      notificationId = this.generateNotificationIdFromString(habit.id);
      console.log(`🔔 [SCHEDULE] Generated notification ID from habit ID: ${notificationId} (from ${habit.id})`);
    }
    
    // 🔥 CRITICAL FIX: Track notification ID by habit ID for reliable cancellation
    const existingIds = this.notificationIds.get(habit.id) || [];
    if (!existingIds.includes(notificationId)) {
      existingIds.push(notificationId);
      this.notificationIds.set(habit.id, existingIds);
      console.log(`🔔 [SCHEDULE] Tracking notification ID ${notificationId} for habit ID: ${habit.id}`);
    }
    
    // Check if this specific occurrence notification is already scheduled
    if (Capacitor.isNativePlatform()) {
      try {
        const pendingNotifications = await LocalNotifications.getPending();
        const existingNotification = pendingNotifications.notifications.find(n => n.id === notificationId);
        
        if (existingNotification) {
          console.log(`⏭️ [SCHEDULE] Notification already exists for ID: ${notificationId}, skipping`);
          return;
        }
        console.log(`🔔 [SCHEDULE] No existing notification found for ID: ${notificationId}, proceeding`);
      } catch (error) {
        console.warn('🔔 [SCHEDULE] Could not check pending notifications:', error);
      }
    }
    
    const hasPermission = await this.requestPermission();
    console.log(`🔔 [SCHEDULE] Permission status for "${habit.title}": ${hasPermission}`);
    
    if (!hasPermission) {
      console.warn(`⚠️ [SCHEDULE] No notification permission for: ${habit.title}, but continuing for debugging`);
      // Don't throw error - let's see if we can still schedule for debugging
    }

    // Parse notification time
    const { hour24, minutes } = this.parseNotificationTime(notificationTime);
    console.log(`🔔 [SCHEDULE] Parsed time: ${hour24}:${minutes.toString().padStart(2, '0')} (24-hour format)`);

    // Use the habit's next_due_date to create the notification date in local timezone
    const dueDateParts = habit.next_due_date.split('-');
    const year = parseInt(dueDateParts[0]);
    const month = parseInt(dueDateParts[1]) - 1; // JavaScript months are 0-indexed
    const day = parseInt(dueDateParts[2]);
    
    // Create date in local timezone
    const notificationDate = new Date(year, month, day, hour24, minutes, 0, 0);
    
    console.log(`🔔 [SCHEDULE] Date components: year=${year}, month=${month+1}, day=${day}, hour=${hour24}, minutes=${minutes}`);
    console.log(`🔔 [SCHEDULE] Scheduling notification for due date: ${habit.next_due_date} at ${hour24}:${minutes.toString().padStart(2, '0')}`);
    console.log(`🔔 [SCHEDULE] Final notification time (local): ${notificationDate.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Final notification time (ISO): ${notificationDate.toISOString()}`);
    
    // Check if notification time is in the past
    const now = new Date();
    const timeDiff = notificationDate.getTime() - now.getTime();
    
    console.log(`🔔 [SCHEDULE] Current time (local): ${now.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Current time (ISO): ${now.toISOString()}`);
    console.log(`🔔 [SCHEDULE] Scheduled time (local): ${notificationDate.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Scheduled time (ISO): ${notificationDate.toISOString()}`);
    console.log(`🔔 [SCHEDULE] Time difference: ${Math.round(timeDiff / (1000 * 60))} minutes`);
    
    // Log to Supabase for debugging
    await this.logToSupabase('debug', `Notification scheduling attempt`, habit.id, {
      habit_title: habit.title,
      notification_time: notificationTime,
      parsed_hour: hour24,
      parsed_minutes: minutes,
      next_due_date: habit.next_due_date,
      current_time_local: now.toLocaleString(),
      current_time_iso: now.toISOString(),
      scheduled_time_local: notificationDate.toLocaleString(),
      scheduled_time_iso: notificationDate.toISOString(),
      time_diff_minutes: Math.round(timeDiff / (1000 * 60)),
      is_past: notificationDate <= now
    });
    
    if (notificationDate <= now) {
      console.log(`⚠️ [SCHEDULE] Notification time ${notificationDate.toLocaleString()} is in the past`);
      
      // Calculate next occurrence based on frequency
      let nextOccurrence = new Date(notificationDate);
      const originalTime = nextOccurrence.toISOString();
      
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
      
      // Ensure we're not scheduling too far in the future (max 3 months)
      const maxFutureTime = new Date();
      maxFutureTime.setMonth(maxFutureTime.getMonth() + 3);
      
      if (nextOccurrence > maxFutureTime) {
        await this.logToSupabase('error', 'Next occurrence too far in future', habit.id, {
          frequency: habit.frequency,
          next_occurrence: nextOccurrence.toISOString(),
          max_allowed: maxFutureTime.toISOString()
        });
        console.log(`🔔 [SCHEDULE] Next occurrence too far in future, skipping`);
        return;
      }
      
      // Update the notification date to the next occurrence
      notificationDate.setTime(nextOccurrence.getTime());
      
      console.log(`🔄 [RESCHEDULE] Moved ${habit.frequency} habit to next occurrence: ${notificationDate.toLocaleString()}`);
      await this.logToSupabase('schedule', `Rescheduled past notification to next occurrence`, habit.id, {
        original_time: originalTime,
        new_time: notificationDate.toISOString(),
        frequency: habit.frequency
      });
    } else {
      console.log(`✅ [SCHEDULE] Notification time is in the future, proceeding with scheduling`);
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
        
        console.log(`✅ [SCHEDULE] Successfully scheduled notification ${notificationId} for "${habit.title}" at ${notificationDate.toLocaleString()}`);
        
        // Log successful scheduling to Supabase
        await this.logToSupabase('schedule', `Successfully scheduled notification`, habit.id, {
          notification_id: notificationId,
          scheduled_for: notificationDate.toISOString(),
          platform: 'native'
        });
        
      } catch (error) {
        console.error(`❌ [SCHEDULE] Error scheduling notification for "${habit.title}":`, error);
        
        // Log error to Supabase
        await this.logToSupabase('error', `Failed to schedule notification: ${error.message}`, habit.id, {
          error: error.message,
          stack: error.stack
        });
        
        throw error;
      }
    } else {
      // Web fallback
      await this.scheduleWebNotification(habit.title, notificationDate);
    }
  }

  // Reschedule notification when occurrence is rescheduled
  async rescheduleHabitNotification(habit: Habit, oldOccurrenceId: string, newOccurrenceId: string, newNotificationTime: string): Promise<void> {
    console.log(`🔄 [RESCHEDULE] Rescheduling notification from occurrence ${oldOccurrenceId} to ${newOccurrenceId}`);
    
    // Cancel old notification
    await this.cancelHabitNotificationByOccurrenceId(oldOccurrenceId);
    
    // Schedule new notification
    await this.scheduleHabitNotification(habit, newNotificationTime, newOccurrenceId);
    
    console.log(`✅ [RESCHEDULE] Successfully rescheduled notification for ${habit.title}`);
  }

  // Helper method to parse notification time
  private parseNotificationTime(notificationTime: string): { hour24: number; minutes: number } {
    console.log(`🕐 [PARSE] Input notification time: "${notificationTime}"`);
    
    const normalizedTime = notificationTime.trim().toUpperCase();
    console.log(`🕐 [PARSE] Normalized time: "${normalizedTime}"`);
    
    let hour24: number;
    let minutes: number;
    
    if (normalizedTime.includes('AM') || normalizedTime.includes('PM')) {
      console.log(`🕐 [PARSE] Detected 12-hour format, converting to 24-hour`);
      const time24 = convertTo24Hour(normalizedTime);
      console.log(`🕐 [PARSE] Converted to 24-hour: "${time24}"`);
      const [hours, mins] = time24.split(':').map(Number);
      hour24 = hours;
      minutes = mins;
      console.log(`🕐 [PARSE] Parsed from 12-hour: hour=${hour24}, minutes=${minutes}`);
    } else {
      console.log(`🕐 [PARSE] Detected 24-hour format, parsing directly`);
      const timeParts = normalizedTime.split(':');
      hour24 = parseInt(timeParts[0], 10);
      minutes = parseInt(timeParts[1], 10);
      console.log(`🕐 [PARSE] Parsed from 24-hour: hour=${hour24}, minutes=${minutes}`);
    }

    if (isNaN(hour24) || isNaN(minutes) || hour24 < 0 || hour24 > 23 || minutes < 0 || minutes > 59) {
      console.error(`🕐 [PARSE] Invalid time format: ${notificationTime}, parsed as hour=${hour24}, minutes=${minutes}`);
      throw new Error(`Invalid time format: ${notificationTime}`);
    }

    console.log(`🕐 [PARSE] Final result: ${hour24}:${minutes.toString().padStart(2, '0')}`);
    return { hour24, minutes };
  }

  private scheduleWebNotification(habitTitle: string, notificationDate: Date): void {
    const timeUntilNotification = notificationDate.getTime() - Date.now();

    if (timeUntilNotification > 0) {
      setTimeout(() => {
        if (Notification.permission === 'granted') {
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
          
          new Notification(habitTitle, {
            body: randomMessage,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            tag: `habit-${habitTitle}`,
            requireInteraction: true
          });
        }
      }, timeUntilNotification);
    }
  }

  private generateUniqueNotificationId(habitTitle: string, index: number): number {
    // 🎯 MUCH BETTER: Use crypto.randomUUID() for true uniqueness
    const guid = crypto.randomUUID();
    // Convert GUID to numeric ID (take first 8 hex chars and convert to int)
    const numericId = parseInt(guid.replace(/-/g, '').substring(0, 8), 16);
    
    console.log(`🆔 [GUID] Generated unique ID ${numericId} from GUID ${guid} for habit "${habitTitle}"`);
    return numericId;
  }


  // Simplified ID generation - GUID-based, no legacy methods needed

  async cleanupExpiredNotifications(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    
    try {
      const now = new Date();
      const pending = await LocalNotifications.getPending();
      const expiredIds: number[] = [];
      
      for (const notification of pending.notifications) {
        if (notification.schedule?.at && new Date(notification.schedule.at) < now) {
          expiredIds.push(notification.id);
        }
      }
      
      if (expiredIds.length > 0) {
        await LocalNotifications.cancel({ notifications: expiredIds.map(id => ({ id })) });
        console.log(`Cleaned up ${expiredIds.length} expired notifications`);
      }
    } catch (error) {
      console.error('Error cleaning up expired notifications:', error);
    }
  }

  // 🔥 IMPROVED: Cancel notifications by habit ID (more reliable)
  async cancelHabitNotification(habitIdOrTitle: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        // Try both habit ID and title for backwards compatibility
        let scheduledIds = this.notificationIds.get(habitIdOrTitle) || [];
        
        // If no IDs found by ID, try by title (fallback)
        if (scheduledIds.length === 0) {
          for (const [key, ids] of this.notificationIds.entries()) {
            if (key.includes(habitIdOrTitle) || habitIdOrTitle.includes(key)) {
              scheduledIds = ids;
              break;
            }
          }
        }
        
        if (scheduledIds.length > 0) {
          await LocalNotifications.cancel({ 
            notifications: scheduledIds.map(id => ({ id })) 
          });
          console.log(`🗑️ [CANCEL] Cancelled ${scheduledIds.length} notifications for "${habitIdOrTitle}"`);
          this.notificationIds.delete(habitIdOrTitle);
        } else {
          console.log(`⚠️ [CANCEL] No notifications found to cancel for "${habitIdOrTitle}"`);
        }
      } catch (error) {
        console.error('❌ [CANCEL] Error cancelling native notifications:', error);
      }
    }
  }

  async cancelHabitNotificationByOccurrenceId(occurrenceId: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        // Generate the same notification ID that was used when scheduling
        const notificationId = this.generateNotificationIdFromString(occurrenceId);
        console.log(`🔔 [CANCEL] Cancelling notification ID ${notificationId} for occurrence ID: ${occurrenceId}`);
        
        await LocalNotifications.cancel({ 
          notifications: [{ id: notificationId }] 
        });
        console.log(`✅ [CANCEL] Cancelled notification for occurrence ID: ${occurrenceId}`);
      } catch (error) {
        console.error('❌ [CANCEL] Error cancelling occurrence notification:', error);
      }
    }
  }

  // Helper method to generate consistent notification ID from string (UUID or habit ID)
  private generateNotificationIdFromString(input: string): number {
    // Create a simple hash of the string and ensure it fits in Java int range
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    // Ensure positive number within Java int range (0 to 2147483647)
    return Math.abs(hash) % 2147483647;
  }

  async cancelAllNotifications(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
          await LocalNotifications.cancel({ 
            notifications: pending.notifications.map(n => ({ id: n.id })) 
          });
          console.log(`Cancelled all ${pending.notifications.length} pending notifications`);
          this.notificationIds.clear();
        }
      } catch (error) {
        console.error('Error cancelling all notifications:', error);
      }
    }
  }


  async checkNotificationSupport(): Promise<boolean> {
    console.log('🔔 [SUPPORT CHECK] Platform check...');
    console.log('🔔 [SUPPORT CHECK] Capacitor.isNativePlatform():', Capacitor.isNativePlatform());
    console.log('🔔 [SUPPORT CHECK] Capacitor.getPlatform():', Capacitor.getPlatform());
    console.log('🔔 [SUPPORT CHECK] User Agent:', navigator.userAgent);
    
    if (Capacitor.isNativePlatform()) {
      console.log('🔔 [SUPPORT CHECK] Native platform detected - returning true');
      return true;
    }
    
    // For browser testing, always return true so we can test the UI
    // Web notifications work on most modern browsers, including mobile Safari
    const webSupport = true; // Always show notification UI for testing
    console.log('🔔 [SUPPORT CHECK] Browser detected - returning true for testing');
    return webSupport;
  }

  async getPermissionStatus(): Promise<string> {
    if (Capacitor.isNativePlatform()) {
      try {
        const permissions = await LocalNotifications.checkPermissions();
        return permissions.display;
      } catch (error) {
        console.error('Error checking permissions:', error);
        return 'prompt';
      }
    }
    return Notification.permission;
  }

  async setupNotificationHandlers(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    
    try {
      // Listen for notification actions (tap/dismiss)
      await LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
        console.log('Notification tapped:', notification);
        
        if (notification.notification.extra?.action === 'open_habits_page') {
          window.postMessage({ type: 'NAVIGATE_TO_HABITS' }, '*');
        }
      });

      // Listen for notification delivery/trigger
      await LocalNotifications.addListener('localNotificationReceived', async (notification) => {
        console.log('Notification delivered:', notification.title);
        
        // Handle automatic rescheduling for delivered notification
        const habitTitle = notification.extra?.habitTitle;
        const habitId = notification.extra?.habitId;
        const dueDate = notification.extra?.dueDate;
        
        if (habitTitle && habitId) {
          // Post message to app for potential habit refresh
          window.postMessage({ 
            type: 'NOTIFICATION_DELIVERED', 
            habitTitle: habitTitle,
            habitId: habitId,
            dueDate: dueDate
          }, '*');
          
          // Clean up expired notifications
          await this.cleanupExpiredNotifications();
        }
      });
      
      console.log('Notification handlers set up successfully');
    } catch (error) {
      console.error('Error setting up notification handlers:', error);
    }
  }
}

export const nativeNotificationService = NativeNotificationService.getInstance();
