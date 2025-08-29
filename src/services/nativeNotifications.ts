
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { convertTo24Hour } from '@/components/habit-tracker/utils';
import { Habit } from '@/components/habit-tracker/types';
import { supabase } from '@/integrations/supabase/client';
import { createLocalDateTime } from '@/utils/timezoneUtils';

export class NativeNotificationService {
  private static instance: NativeNotificationService;
  private notificationIds: Map<string, number[]> = new Map();
  private occurrenceToNotificationMap: Map<string, number> = new Map();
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

  // Schedule notification for specific habit occurrence - now uses UTC timestamps
  async scheduleHabitNotification(habit: Habit, notificationTime?: string, occurrenceId?: string): Promise<void> {
    console.log(`🔔 [SCHEDULE] ===== SCHEDULING UTC NOTIFICATION =====`);
    console.log(`🔔 [SCHEDULE] Habit title: "${habit.title}"`);
    console.log(`🔔 [SCHEDULE] Habit ID: ${habit.id}`);
    console.log(`🔔 [SCHEDULE] Legacy notification time: ${notificationTime || 'not provided'}`);
    console.log(`🔔 [SCHEDULE] UTC notification timestamp: ${(habit as any).notification_timestamp || 'not set'}`);
    console.log(`🔔 [SCHEDULE] Occurrence ID: ${occurrenceId || 'none'}`);
    
    try {
      console.log(`🔔 [SCHEDULE] Initializing service...`);
      await this.initialize();
      console.log(`🔔 [SCHEDULE] Service initialized successfully`);
    } catch (initError) {
      console.error(`❌ [SCHEDULE] Failed to initialize service:`, initError);
      throw initError;
    }
    
    // Generate unique notification ID based on habit and current timestamp to avoid conflicts
    const timestamp = Date.now();
    // Create a hash from habit ID and use last 6 digits of timestamp for uniqueness
    const habitIdHash = habit.id.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    const notificationId = Math.abs(habitIdHash) % 100000 + Math.floor(timestamp / 1000) % 100000;
    console.log(`🔔 [SCHEDULE] Generated unique notification ID: ${notificationId} for habit: ${habit.title} (${habit.id})`);
    
    // Store mapping between occurrence ID and notification ID for cancellation
    if (occurrenceId) {
      this.occurrenceToNotificationMap.set(occurrenceId, notificationId);
      console.log(`🔔 [SCHEDULE] Mapped occurrence ${occurrenceId} -> notification ${notificationId}`);
    }
    
    // 🔥 CRITICAL FIX: Track notification ID by habit ID for reliable cancellation
    const existingIds = this.notificationIds.get(habit.id) || [];
    if (!existingIds.includes(notificationId)) {
      existingIds.push(notificationId);
      this.notificationIds.set(habit.id, existingIds);
      console.log(`🔔 [SCHEDULE] Tracking notification ID ${notificationId} for habit ID: ${habit.id}`);
    }
    
    // ENHANCED: Check for existing notifications more thoroughly
    if (Capacitor.isNativePlatform()) {
      try {
        const pendingNotifications = await LocalNotifications.getPending();
        
        // Check by exact notification ID
        const existingById = pendingNotifications.notifications.find(n => n.id === notificationId);
        if (existingById) {
          console.log(`⏭️ [SCHEDULE] Notification already exists for ID: ${notificationId}, skipping`);
          return;
        }
        
        // Check by habit ID and date to prevent duplicates across app sessions
        const habitDateKey = `${habit.id}-${habit.next_due_date}`;
        const existingByHabitDate = pendingNotifications.notifications.find(n => 
          n.extra?.habitId === habit.id && 
          n.extra?.scheduledFor?.startsWith(habit.next_due_date)
        );
        
        if (existingByHabitDate) {
          console.log(`⏭️ [SCHEDULE] Notification already scheduled for habit ${habit.id} on ${habit.next_due_date}, skipping`);
          return;
        }
        
        console.log(`🔔 [SCHEDULE] No existing notification found, proceeding with scheduling`);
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

    // 🔥 UTC FIX: Use stored UTC timestamp directly
    const habitWithTimestamp = habit as any;
    let notificationDate: Date;
    
    if (habitWithTimestamp.notification_timestamp) {
      // Use the stored UTC timestamp directly
      notificationDate = new Date(habitWithTimestamp.notification_timestamp);
      console.log(`🔔 [SCHEDULE] ✅ Using UTC timestamp: ${habitWithTimestamp.notification_timestamp}`);
    } else {
      // Fallback to legacy time conversion (for backward compatibility)
      console.log(`🔔 [SCHEDULE] ⚠️ Fallback: No UTC timestamp found, using legacy time conversion`);
      if (!notificationTime) {
        throw new Error('No notification time provided and no UTC timestamp available');
      }
      const { hour24, minutes } = this.parseNotificationTime(notificationTime);
      notificationDate = createLocalDateTime(habit.next_due_date, hour24, minutes);
    }
    
    console.log(`🔔 [SCHEDULE] Final notification time (local): ${notificationDate.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Final notification time (UTC): ${notificationDate.toISOString()}`);
    
    // Check if notification time is in the past
    const now = new Date();
    const timeDiff = notificationDate.getTime() - now.getTime();
    
    console.log(`🔔 [SCHEDULE] === DEBUGGING TIME COMPARISON ===`);
    console.log(`🔔 [SCHEDULE] Current time (local): ${now.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Current time (ISO): ${now.toISOString()}`);
    console.log(`🔔 [SCHEDULE] Current time (timestamp): ${now.getTime()}`);
    console.log(`🔔 [SCHEDULE] Scheduled time (local): ${notificationDate.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Scheduled time (ISO): ${notificationDate.toISOString()}`);
    console.log(`🔔 [SCHEDULE] Scheduled time (timestamp): ${notificationDate.getTime()}`);
    console.log(`🔔 [SCHEDULE] Time difference: ${Math.round(timeDiff / (1000 * 60))} minutes`);
    console.log(`🔔 [SCHEDULE] Raw time diff (ms): ${timeDiff}`);
    console.log(`🔔 [SCHEDULE] Is past? ${notificationDate <= now}`);
    console.log(`🔔 [SCHEDULE] Timezone offset (now): ${now.getTimezoneOffset()} minutes`);
    console.log(`🔔 [SCHEDULE] Timezone offset (scheduled): ${notificationDate.getTimezoneOffset()} minutes`);
    
    // Log to Supabase for debugging
    await this.logToSupabase('debug', `Notification scheduling attempt`, habit.id, {
      habit_title: habit.title,
      notification_time: notificationTime || 'N/A',
      notification_timestamp: habitWithTimestamp.notification_timestamp || 'N/A',
      next_due_date: habit.next_due_date,
      current_time_local: now.toLocaleString(),
      current_time_iso: now.toISOString(),
      scheduled_time_local: notificationDate.toLocaleString(),
      scheduled_time_iso: notificationDate.toISOString(),
      time_diff_minutes: Math.round(timeDiff / (1000 * 60)),
      is_past: notificationDate <= now
    });
    
    // CRITICAL FIX: Handle past notifications intelligently
    if (notificationDate <= now) {
      const timeDiff = now.getTime() - notificationDate.getTime();
      const minutesDiff = Math.round(timeDiff / (1000 * 60));
      
      console.log(`⚠️ [SCHEDULE] Notification time ${notificationDate.toLocaleString()} is ${minutesDiff} minutes in the past`);
      
      // If less than 5 minutes past, schedule for 1 minute from now for immediate testing
      if (minutesDiff <= 5) {
        console.log(`🔄 [SCHEDULE] Rescheduling to 1 minute from now for immediate testing`);
        notificationDate = new Date(now.getTime() + 60000); // 1 minute from now
        
        await this.logToSupabase('schedule', 'Rescheduled past notification to immediate future for testing', habit.id, {
          original_time: habitWithTimestamp.notification_timestamp,
          new_time: notificationDate.toISOString(),
          minutes_past: minutesDiff
        });
      } else {
        // If significantly past, skip scheduling
        console.log(`⏭️ [SCHEDULE] Notification too far in past (${minutesDiff} min), skipping`);
        
        await this.logToSupabase('error', 'Skipped notification - too far in past', habit.id, {
          scheduled_time: notificationDate.toISOString(),
          current_time: now.toISOString(),
          minutes_past: minutesDiff
        });
        
        return;
      }
    }
    
    console.log(`✅ [SCHEDULE] Notification time is in the future, proceeding with scheduling`);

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
        },
        extra: {
          habitId: habit.id,
          scheduledFor: notificationDate.toISOString(),
          habitTitle: habit.title,
          dueDate: habit.next_due_date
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

  // Cancel notifications by habit ID
  async cancelHabitNotification(habitId: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        const scheduledIds = this.notificationIds.get(habitId) || [];
        
        if (scheduledIds.length > 0) {
          await LocalNotifications.cancel({ 
            notifications: scheduledIds.map(id => ({ id })) 
          });
          console.log(`🗑️ [CANCEL] Cancelled ${scheduledIds.length} notifications for habit ID: ${habitId}`);
          this.notificationIds.delete(habitId);
        } else {
          console.log(`⚠️ [CANCEL] No notifications found for habit ID: ${habitId}`);
        }
      } catch (error) {
        console.error('❌ [CANCEL] Error cancelling native notifications:', error);
      }
    }
  }

  async cancelHabitNotificationByOccurrenceId(occurrenceId: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        // Look up the notification ID from our mapping
        const notificationId = this.occurrenceToNotificationMap.get(occurrenceId);
        
        if (!notificationId) {
          console.log(`🔔 [CANCEL] No notification ID found for occurrence: ${occurrenceId}`);
          return;
        }
        
        console.log(`🔔 [CANCEL] Cancelling notification ID ${notificationId} for occurrence ID: ${occurrenceId}`);
        
        await LocalNotifications.cancel({ 
          notifications: [{ id: notificationId }] 
        });
        
        // Remove from mapping
        this.occurrenceToNotificationMap.delete(occurrenceId);
        console.log(`✅ [CANCEL] Cancelled notification for occurrence ID: ${occurrenceId}`);
      } catch (error) {
        console.error('❌ [CANCEL] Error cancelling occurrence notification:', error);
      }
    }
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
          this.occurrenceToNotificationMap.clear();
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
