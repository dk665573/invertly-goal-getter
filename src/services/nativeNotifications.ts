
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
      
      if (Capacitor.getPlatform() === 'android') {
        console.log('🤖 [ANDROID] Creating notification channel...');
        await LocalNotifications.createChannel({
          id: 'habit-reminders',
          name: 'Habit Reminders',
          description: 'Daily reminders for your habits - high priority for reliable delivery',
          importance: 5, 
          visibility: 1, 
          sound: 'default',
          vibration: true,
          lights: true,
          lightColor: '#3B82F6'
        });
        
        console.log('🤖 Android notification channel created with high priority settings');
      }
      
      
      await this.setupNotificationHandlers();
      
      this.isInitialized = true;
      console.log('✅ Native notifications initialized successfully');
      
      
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
      
      const currentPermissions = await LocalNotifications.checkPermissions();
      console.log('🔔 Current notification permissions:', currentPermissions);
      console.log('🔔 Permission display status:', currentPermissions.display);
      
      if (currentPermissions.display === 'granted') {
        console.log('✅ Notification permissions already granted');
        
        if (Capacitor.getPlatform() === 'android') {
          await this.requestAndroidBatteryOptimizationBypass();
        }
        return true;
      }

      
      console.log('🔔 Requesting notification permissions...');
      const permission = await LocalNotifications.requestPermissions();
      console.log('🔔 Permission request result:', permission);
      console.log('🔔 Display permission after request:', permission.display);
      
      const isGranted = permission.display === 'granted';
      console.log('🔔 Final permission status:', isGranted ? 'GRANTED' : 'DENIED');
      
      
      if (isGranted && Capacitor.getPlatform() === 'android') {
        await this.requestAndroidBatteryOptimizationBypass();
      }
      
      return isGranted;
    } catch (error) {
      console.error('❌ Error requesting notification permissions:', error);
      return false;
    }
  }

  
  private async requestAndroidBatteryOptimizationBypass(): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') return;
    
    try {
      
      console.log('🔋 Android: Requesting battery optimization bypass for reliable notifications');
      console.log('🔋 Note: User may need to manually disable battery optimization in device settings');
      
      
      
      console.log('📱 Android Users: To ensure notifications work reliably:');
      console.log('📱 1. Go to Settings > Battery > Battery Optimization');
      console.log('📱 2. Find your app and select "Don\'t optimize"');
      console.log('📱 3. Or disable "Adaptive Battery" for this app');
      
    } catch (error) {
      console.error('Error requesting battery optimization bypass:', error);
    }
  }

  
  async debugPendingNotifications(): Promise<void> {
    console.log('🔍 [DEBUG] === CHECKING PENDING NOTIFICATIONS ===');
    
    if (!Capacitor.isNativePlatform()) {
      console.log('🔍 [DEBUG] Web platform - no pending notifications API');
      return;
    }

    try {
      const pending = await LocalNotifications.getPending();
      console.log(`🔍 [DEBUG] Total pending notifications: ${pending.notifications.length}`);
      
      pending.notifications.forEach((notif, index) => {
        console.log(`🔍 [DEBUG] Notification ${index + 1}:`, {
          id: notif.id,
          title: notif.title,
          body: notif.body,
          schedule: notif.schedule,
          extra: notif.extra
        });
      });

      await this.logToSupabase('debug', 'Checked pending notifications', undefined, {
        pending_count: pending.notifications.length,
        notifications: pending.notifications.map(n => ({
          id: n.id,
          title: n.title,
          scheduled_at: n.schedule?.at
        }))
      });
    } catch (error) {
      console.error('🔍 [DEBUG] Error getting pending notifications:', error);
      await this.logToSupabase('error', 'Failed to get pending notifications', undefined, { error: error.message });
    }
  }

  async scheduleImmediateTestNotification(): Promise<number> {
    console.log('⚡ [TEST] === SCHEDULING IMMEDIATE TEST NOTIFICATION ===');
    
    await this.initialize();
    
    const testId = Date.now() % 100000; 
    const scheduleTime = new Date(Date.now() + 30000); 
    
    console.log(`⚡ [TEST] Test notification ID: ${testId}`);
    console.log(`⚡ [TEST] Scheduled for: ${scheduleTime.toISOString()}`);
    
    if (!Capacitor.isNativePlatform()) {
      console.log('⚡ [TEST] Web platform - scheduling web notification');
      setTimeout(() => {
        if (Notification.permission === 'granted') {
          new Notification('🧪 Test Notification', {
            body: 'This is an immediate test notification - delivery successful!',
            icon: '/favicon.ico'
          });
        }
      }, 30000);
      return testId;
    }

    try {
      const notificationConfig = {
        title: '🧪 Test Notification',
        body: 'This is an immediate test - delivery successful!',
        id: testId,
        schedule: {
          at: scheduleTime,
          repeats: false,
          allowWhileIdle: true,
        },
        sound: 'default',
        actionTypeId: 'TEST_NOTIFICATION',
        data: {
          testId: testId.toString(),
          scheduledFor: scheduleTime.toISOString()
        },
        extra: {
          isTest: true,
          scheduledFor: scheduleTime.toISOString()
        }
      };

      await LocalNotifications.schedule({
        notifications: [notificationConfig]
      });

      console.log(`⚡ [TEST] ✅ Test notification ${testId} scheduled successfully!`);
      
      await this.logToSupabase('schedule', 'Scheduled immediate test notification', undefined, {
        test_id: testId,
        scheduled_for: scheduleTime.toISOString(),
        platform: 'native'
      });

      return testId;
    } catch (error) {
      console.error('⚡ [TEST] ❌ Failed to schedule test notification:', error);
      await this.logToSupabase('error', 'Failed to schedule test notification', undefined, { error: error.message });
      throw error;
    }
  }

  async debugNotificationChannels(): Promise<void> {
    console.log('📱 [DEBUG] === CHECKING NOTIFICATION CHANNELS ===');
    
    if (Capacitor.getPlatform() !== 'android') {
      console.log('📱 [DEBUG] iOS platform - no channels API');
      return;
    }

    try {
      const channels = await LocalNotifications.listChannels();
      console.log(`📱 [DEBUG] Total channels: ${channels.channels.length}`);
      
      channels.channels.forEach((channel, index) => {
        console.log(`📱 [DEBUG] Channel ${index + 1}:`, {
          id: channel.id,
          name: channel.name,
          description: channel.description,
          importance: channel.importance
        });
      });

      await this.logToSupabase('debug', 'Checked notification channels', undefined, {
        platform: 'android',
        channels: channels.channels
      });
    } catch (error) {
      console.error('📱 [DEBUG] Error getting channels:', error);
      await this.logToSupabase('error', 'Failed to get notification channels', undefined, { error: error.message });
    }
  }

  async debugDeviceSettings(): Promise<void> {
    console.log('🔧 [DEBUG] === DEVICE SETTINGS DIAGNOSTIC ===');
    
    const diagnostic: any = {
      platform: Capacitor.getPlatform(),
      isNative: Capacitor.isNativePlatform(),
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timezoneOffset: new Date().getTimezoneOffset()
    };

    console.log('🔧 [DEBUG] Device Info:', diagnostic);

    
    if (Capacitor.isNativePlatform()) {
      try {
        const permissions = await LocalNotifications.checkPermissions();
        console.log('🔧 [DEBUG] Current permissions:', permissions);
        
        diagnostic.permissions = permissions;
      } catch (error) {
        console.error('🔧 [DEBUG] Error checking permissions:', error);
        diagnostic.permissionError = error.message;
      }
    }

    await this.logToSupabase('debug', 'Device settings diagnostic', undefined, diagnostic);

    
    if (Capacitor.getPlatform() === 'android') {
      console.log('🤖 [ANDROID DEBUG] Battery optimization suggestions:');
      console.log('🤖 Settings → Battery → Battery Optimization → Find App → Don\'t Optimize');
      console.log('🤖 Settings → Apps → [App] → Battery → Unrestricted');
      console.log('🤖 Check if Do Not Disturb is disabled');
      console.log('🤖 Verify app has "Display over other apps" permission if needed');
    }
  }

  async runComprehensiveDebug(): Promise<void> {
    console.log('🚀 [COMPREHENSIVE DEBUG] === STARTING FULL DIAGNOSTIC ===');
    
    try {
      
      await this.debugDeviceSettings();
      
      
      await this.debugPendingNotifications();
      
      
      await this.debugNotificationChannels();
      
      
      const testId = await this.scheduleImmediateTestNotification();
      console.log(`🚀 [COMPREHENSIVE DEBUG] Test notification scheduled with ID: ${testId}`);
      
      
      setTimeout(async () => {
        console.log('🚀 [COMPREHENSIVE DEBUG] Rechecking pending notifications after test...');
        await this.debugPendingNotifications();
      }, 5000);
      
      console.log('🚀 [COMPREHENSIVE DEBUG] === DIAGNOSTIC COMPLETE ===');
      console.log('🚀 Check console logs and Supabase notification_logs for detailed results');
      
    } catch (error) {
      console.error('🚀 [COMPREHENSIVE DEBUG] Error during diagnostic:', error);
      await this.logToSupabase('error', 'Comprehensive debug failed', undefined, { error: error.message });
    }
  }

  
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
    
    
    const timestamp = Date.now();
    
    const habitIdHash = habit.id.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    const notificationId = Math.abs(habitIdHash) % 100000 + Math.floor(timestamp / 1000) % 100000;
    console.log(`🔔 [SCHEDULE] Generated unique notification ID: ${notificationId} for habit: ${habit.title} (${habit.id})`);
    
    
    if (occurrenceId) {
      this.occurrenceToNotificationMap.set(occurrenceId, notificationId);
      console.log(`🔔 [SCHEDULE] Mapped occurrence ${occurrenceId} -> notification ${notificationId}`);
    }
    
    
    const existingIds = this.notificationIds.get(habit.id) || [];
    if (!existingIds.includes(notificationId)) {
      existingIds.push(notificationId);
      this.notificationIds.set(habit.id, existingIds);
      console.log(`🔔 [SCHEDULE] Tracking notification ID ${notificationId} for habit ID: ${habit.id}`);
    }
    
    
    if (Capacitor.isNativePlatform()) {
      try {
        const pendingNotifications = await LocalNotifications.getPending();
        
        
        const existingById = pendingNotifications.notifications.find(n => n.id === notificationId);
        if (existingById) {
          console.log(`⏭️ [SCHEDULE] Notification already exists for ID: ${notificationId}, skipping`);
          return;
        }
        
        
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
      
    }

    
    const habitWithTimestamp = habit as any;
    let notificationDate: Date;
    
    if (habitWithTimestamp.notification_timestamp) {
      
      notificationDate = new Date(habitWithTimestamp.notification_timestamp);
      console.log(`🔔 [SCHEDULE] ✅ Using UTC timestamp: ${habitWithTimestamp.notification_timestamp}`);
    } else {
      
      console.log(`🔔 [SCHEDULE] ⚠️ Fallback: No UTC timestamp found, using legacy time conversion`);
      if (!notificationTime) {
        throw new Error('No notification time provided and no UTC timestamp available');
      }
      const { hour24, minutes } = this.parseNotificationTime(notificationTime);
      notificationDate = createLocalDateTime(habit.next_due_date, hour24, minutes);
    }
    
    console.log(`🔔 [SCHEDULE] Final notification time (local): ${notificationDate.toLocaleString()}`);
    console.log(`🔔 [SCHEDULE] Final notification time (UTC): ${notificationDate.toISOString()}`);
    
    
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
    
    
    if (notificationDate <= now) {
      const timeDiff = now.getTime() - notificationDate.getTime();
      const minutesDiff = Math.round(timeDiff / (1000 * 60));
      
      console.log(`⚠️ [SCHEDULE] Notification time ${notificationDate.toLocaleString()} is ${minutesDiff} minutes in the past`);
      
      
      if (minutesDiff <= 5) {
        console.log(`🔄 [SCHEDULE] Rescheduling to 1 minute from now for immediate testing`);
        notificationDate = new Date(now.getTime() + 60000); 
        
        await this.logToSupabase('schedule', 'Rescheduled past notification to immediate future for testing', habit.id, {
          original_time: habitWithTimestamp.notification_timestamp,
          new_time: notificationDate.toISOString(),
          minutes_past: minutesDiff
        });
      } else {
        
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
        
        
        await this.logToSupabase('schedule', `Successfully scheduled notification`, habit.id, {
          notification_id: notificationId,
          scheduled_for: notificationDate.toISOString(),
          platform: 'native'
        });
        
      } catch (error) {
        console.error(`❌ [SCHEDULE] Error scheduling notification for "${habit.title}":`, error);
        
        
        await this.logToSupabase('error', `Failed to schedule notification: ${error.message}`, habit.id, {
          error: error.message,
          stack: error.stack
        });
        
        throw error;
      }
    } else {
      
      await this.scheduleWebNotification(habit.title, notificationDate);
    }
  }

  
  async rescheduleHabitNotification(habit: Habit, oldOccurrenceId: string, newOccurrenceId: string, newNotificationTime: string): Promise<void> {
    console.log(`🔄 [RESCHEDULE] Rescheduling notification from occurrence ${oldOccurrenceId} to ${newOccurrenceId}`);
    
    
    await this.cancelHabitNotificationByOccurrenceId(oldOccurrenceId);
    
    
    await this.scheduleHabitNotification(habit, newNotificationTime, newOccurrenceId);
    
    console.log(`✅ [RESCHEDULE] Successfully rescheduled notification for ${habit.title}`);
  }

  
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
        
        const notificationId = this.occurrenceToNotificationMap.get(occurrenceId);
        
        if (!notificationId) {
          console.log(`🔔 [CANCEL] No notification ID found for occurrence: ${occurrenceId}`);
          return;
        }
        
        console.log(`🔔 [CANCEL] Cancelling notification ID ${notificationId} for occurrence ID: ${occurrenceId}`);
        
        await LocalNotifications.cancel({ 
          notifications: [{ id: notificationId }] 
        });
        
        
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
    
    
    
    const webSupport = true; 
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

  private async setupNotificationHandlers(): Promise<void> {
    try {
      
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: 'HABIT_REMINDER',
            actions: [
              {
                id: 'mark_complete',
                title: 'Mark Complete',
                requiresAuthentication: false,
                foreground: true
              },
              {
                id: 'snooze',
                title: 'Remind Later',
                requiresAuthentication: false,
                foreground: false
              }
            ]
          },
          {
            id: 'TEST_NOTIFICATION',
            actions: [
              {
                id: 'test_received',
                title: 'Test Received',
                requiresAuthentication: false,
                foreground: true
              }
            ]
          }
        ]
      });

      
      LocalNotifications.addListener('localNotificationActionPerformed', async (notification) => {
        console.log('🔔 [TAP] ✅ Notification action performed:', notification);
        console.log('🔔 [TAP] Action ID:', notification.actionId);
        console.log('🔔 [TAP] Notification ID:', notification.notification.id);
        console.log('🔔 [TAP] Extra data:', notification.notification.extra);
        
        
        await this.logToSupabase('trigger', 'Notification action performed (user tapped)', 
          notification.notification.extra?.habitId, {
            action_id: notification.actionId,
            notification_id: notification.notification.id,
            title: notification.notification.title,
            extra: notification.notification.extra
          });
        
        
        if (notification.notification.extra?.isTest) {
          console.log('🧪 [TEST] ✅ TEST NOTIFICATION DELIVERED AND TAPPED!');
        }
      });

      
      LocalNotifications.addListener('localNotificationReceived', async (notification) => {
        console.log('🔔 [RECEIVED] ✅ Notification received in foreground:', notification);
        console.log('🔔 [RECEIVED] Title:', notification.title);
        console.log('🔔 [RECEIVED] Body:', notification.body);
        console.log('🔔 [RECEIVED] ID:', notification.id);
        console.log('🔔 [RECEIVED] Extra:', notification.extra);
        
        
        await this.logToSupabase('trigger', 'Notification received in foreground', 
          notification.extra?.habitId, {
            notification_id: notification.id,
            title: notification.title,
            extra: notification.extra
          });
        
        
        if (notification.extra?.isTest) {
          console.log('🧪 [TEST] ✅ TEST NOTIFICATION DELIVERED IN FOREGROUND!');
        }
      });
      
      console.log('✅ Enhanced notification handlers set up successfully');
    } catch (error) {
      console.error('❌ Error setting up notification handlers:', error);
      throw error;
    }
  }
}

export const nativeNotificationService = NativeNotificationService.getInstance();
