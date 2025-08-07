
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

export class NativeNotificationService {
  private static instance: NativeNotificationService;
  private notificationIds: Map<string, number> = new Map();
  private nextId = 1;
  private isInitialized = false;

  static getInstance(): NativeNotificationService {
    if (!NativeNotificationService.instance) {
      NativeNotificationService.instance = new NativeNotificationService();
    }
    return NativeNotificationService.instance;
  }

  private async initialize(): Promise<void> {
    if (this.isInitialized || !Capacitor.isNativePlatform()) {
      return;
    }

    try {
      // ANDROID FIX: Create enhanced notification channel with high priority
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
      console.log('Current notification permissions:', currentPermissions);
      
      if (currentPermissions.display === 'granted') {
        // ANDROID FIX: Also request battery optimization bypass for reliable notifications
        if (Capacitor.getPlatform() === 'android') {
          await this.requestAndroidBatteryOptimizationBypass();
        }
        return true;
      }

      // Request permissions if not granted
      const permission = await LocalNotifications.requestPermissions();
      console.log('Requested notification permissions:', permission);
      
      const isGranted = permission.display === 'granted';
      
      // ANDROID FIX: Request battery optimization bypass after permission is granted
      if (isGranted && Capacitor.getPlatform() === 'android') {
        await this.requestAndroidBatteryOptimizationBypass();
      }
      
      return isGranted;
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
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

  async scheduleHabitNotification(habitTitle: string, notificationTime: string): Promise<void> {
    console.log(`[NativeNotificationService] ⏰ SCHEDULING AUDIT: Starting for "${habitTitle}" at ${notificationTime}`);
    console.log(`[NativeNotificationService] Platform: ${Capacitor.getPlatform()}, isNativePlatform: ${Capacitor.isNativePlatform()}`);
    
    // CRITICAL FIX: Always initialize first to ensure channel exists on Android
    await this.initialize();
    
    const hasPermission = await this.requestPermission();
    if (!hasPermission) {
      const errorMsg = `Notification permission denied for: ${habitTitle}`;
      console.log(`[NativeNotificationService] ❌ ${errorMsg}`);
      throw new Error(errorMsg);
    }
    
    console.log(`[NativeNotificationService] ✅ Permission granted, proceeding with scheduling...`);

    // IMPROVED: More robust time parsing with validation
    console.log(`[NativeNotificationService] 🔍 Parsing notification time: "${notificationTime}"`);
    
    let hour24: number;
    let minutes: number;
    
    // Normalize the input string
    const normalizedTime = notificationTime.trim().toUpperCase();
    
    if (normalizedTime.includes('AM') || normalizedTime.includes('PM')) {
      // 12-hour format - use robust conversion
      const { convertTo24Hour } = await import('@/components/habit-tracker/utils');
      const time24 = convertTo24Hour(normalizedTime);
      console.log(`[NativeNotificationService] 🔄 Converted "${normalizedTime}" to 24h: "${time24}"`);
      
      const [hours, mins] = time24.split(':').map(Number);
      hour24 = hours;
      minutes = mins;
    } else {
      // 24-hour format (HH:MM or HH:MM:SS)
      const timeParts = normalizedTime.split(':');
      hour24 = parseInt(timeParts[0], 10);
      minutes = parseInt(timeParts[1], 10);
    }

    // Validate parsed time
    if (isNaN(hour24) || isNaN(minutes) || hour24 < 0 || hour24 > 23 || minutes < 0 || minutes > 59) {
      const errorMsg = `Invalid time format: ${notificationTime} -> ${hour24}:${minutes}`;
      console.error(`[NativeNotificationService] ❌ ${errorMsg}`);
      throw new Error(errorMsg);
    }

    console.log(`[NativeNotificationService] 🎯 Parsed time: ${hour24}:${minutes.toString().padStart(2, '0')}`);

    // ANDROID CRITICAL FIX: Use proper local time creation for Android timezone handling
    const now = new Date();
    
    // Create today's notification time in device's local timezone
    const todayAtNotificationTime = new Date();
    todayAtNotificationTime.setHours(hour24, minutes, 0, 0);
    
    console.log(`[NativeNotificationService] 📅 Current device time: ${now.toLocaleString()}`);
    console.log(`[NativeNotificationService] 📅 Today at notification time: ${todayAtNotificationTime.toLocaleString()}`);
    console.log(`[NativeNotificationService] 📅 Timezone offset: ${now.getTimezoneOffset()} minutes`);

    // IMPROVED: Add buffer time for immediate scheduling edge cases
    const bufferMinutes = 2; // 2-minute buffer to prevent immediate past scheduling
    const nowWithBuffer = new Date(now.getTime() + (bufferMinutes * 60 * 1000));

    // If the time has passed today (with buffer), schedule for tomorrow
    let finalNotificationDate: Date;
    if (todayAtNotificationTime <= nowWithBuffer) {
      finalNotificationDate = new Date(todayAtNotificationTime);
      finalNotificationDate.setDate(finalNotificationDate.getDate() + 1);
      console.log(`[NativeNotificationService] ⏭️ Time has passed (with ${bufferMinutes}min buffer), scheduling for tomorrow: ${finalNotificationDate.toLocaleString()}`);
    } else {
      finalNotificationDate = todayAtNotificationTime;
      console.log(`[NativeNotificationService] ✅ Scheduling for today: ${finalNotificationDate.toLocaleString()}`);
    }

    // Additional validation for Android
    if (Capacitor.getPlatform() === 'android') {
      const msUntilNotification = finalNotificationDate.getTime() - now.getTime();
      console.log(`[NativeNotificationService] 🤖 Android - Time until notification: ${Math.round(msUntilNotification / 1000 / 60)} minutes`);
      
      if (msUntilNotification < 60000) { // Less than 1 minute
        console.log(`[NativeNotificationService] ⚠️ Android - Notification too soon, moving to tomorrow`);
        finalNotificationDate.setDate(finalNotificationDate.getDate() + 1);
      }
    }

    const notificationId = this.getNotificationId(habitTitle);

    if (Capacitor.isNativePlatform()) {
      try {
        // CRITICAL FIX: Cancel ALL notifications for this habit title first
        await this.cancelHabitNotification(habitTitle);
        
        // ADDITIONAL: Clear any existing notifications with same ID
        await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });

        // Random motivational messages for habit notifications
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
        
        // ENHANCED: Create robust notification config with Android optimizations
        const notificationConfig: any = {
          title: habitTitle, // Use habit title instead of generic "Habit Reminder"
          body: randomMessage,
          id: notificationId,
          schedule: {
            at: finalNotificationDate,
            repeats: true,
            every: 'day',
            allowWhileIdle: true, // CRITICAL: Allow on Android even when device is sleeping
          },
          sound: 'default',
          actionTypeId: 'HABIT_REMINDER',
          extra: {
            habitTitle: habitTitle,
            action: 'open_habits_page',
            scheduledFor: finalNotificationDate.getTime() // Add timestamp for debugging
          }
        };

        // ENHANCED: Android-specific optimizations for background execution
        if (Capacitor.getPlatform() === 'android') {
          notificationConfig.channelId = 'habit-reminders';
          notificationConfig.smallIcon = 'ic_stat_icon_config_sample';
          notificationConfig.iconColor = '#3B82F6';
          notificationConfig.ongoing = false;
          notificationConfig.autoCancel = true;
          notificationConfig.priority = 5; // High priority
          notificationConfig.visibility = 1; // Public visibility
          notificationConfig.category = 'reminder'; // Android category
          notificationConfig.importance = 5; // High importance
          
          // CRITICAL: Android exact alarm properties for precise timing
          notificationConfig.schedule.exact = true; // Request exact timing
          notificationConfig.schedule.androidAllowWhileIdle = true; // Explicit Android flag
          
          // BACKGROUND EXECUTION FIX: Force wake device and ignore battery optimization
          notificationConfig.schedule.wakeup = true; // Wake device when notification fires
          notificationConfig.schedule.forceShow = true; // Show even in Do Not Disturb
          notificationConfig.ongoing = false; // Don't make it ongoing (can be dismissed)
          notificationConfig.autoCancel = true; // Auto cancel when tapped
          
          // CRITICAL: High priority to bypass Doze mode
          notificationConfig.priority = 2; // PRIORITY_HIGH for Android
          notificationConfig.importance = 4; // IMPORTANCE_HIGH for notification channel
        }

        // SCHEDULE WITH VALIDATION
        await LocalNotifications.schedule({
          notifications: [notificationConfig]
        });

        // IMPROVED: Comprehensive logging and immediate verification
        console.log(`[NativeNotificationService] ✅ Successfully scheduled native notification for "${habitTitle}"`);
        console.log(`[NativeNotificationService] 🎯 Time: ${hour24}:${minutes.toString().padStart(2, '0')} (ID: ${notificationId})`);
        console.log(`[NativeNotificationService] 📅 Next notification: ${finalNotificationDate.toLocaleString()}`);
        console.log(`[NativeNotificationService] ⚙️ Config:`, JSON.stringify(notificationConfig, null, 2));
        
        // ANDROID VERIFICATION: Immediately check if it was actually scheduled
        if (Capacitor.getPlatform() === 'android') {
          console.log('🤖 Android Background Execution Tips for User:');
          console.log('🤖 1. Disable battery optimization for this app');
          console.log('🤖 2. Allow "Display over other apps" permission');
          console.log('🤖 3. Set app to "No restrictions" in battery settings');
          console.log('🤖 4. Enable "Allow background activity"');
          
          setTimeout(async () => {
            try {
              const pending = await this.getAllPendingNotifications();
              const thisNotification = pending.find(n => n.id === notificationId);
              if (thisNotification) {
                console.log(`[NativeNotificationService] ✅ Android verification: Notification ${notificationId} confirmed in pending list`);
                console.log(`[NativeNotificationService] 📋 Scheduled for: ${new Date(thisNotification.schedule?.at || 0).toLocaleString()}`);
              } else {
                console.warn(`[NativeNotificationService] ⚠️ Android verification: Notification ${notificationId} NOT found in pending list!`);
              }
            } catch (error) {
              console.error(`[NativeNotificationService] ❌ Android verification failed:`, error);
            }
          }, 1000);
        }
      } catch (error) {
        console.error('[NativeNotificationService] Error scheduling native notification:', error);
        throw error;
      }
    } else {
      // For web/PWA, we still schedule but don't use recurring timers to prevent popup stacking
      this.scheduleWebNotification(habitTitle, finalNotificationDate);
    }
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
          
          new Notification(habitTitle, { // Use habit title instead of generic title
            body: randomMessage,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            tag: `habit-${habitTitle}`,
            requireInteraction: true
          });
        }
        // Schedule next day but only once, not recurring to prevent buildup
        const nextDay = new Date(notificationDate);
        nextDay.setDate(nextDay.getDate() + 1);
        this.scheduleWebNotification(habitTitle, nextDay);
      }, timeUntilNotification);
    }
  }

  private getNotificationId(habitTitle: string): number {
    // FIXED: Use consistent ID based on habit title hash to prevent duplicates
    const titleHash = habitTitle.toLowerCase().replace(/\s+/g, '');
    const hashCode = titleHash.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a; // Convert to 32-bit integer
    }, 0);
    const id = Math.abs(hashCode) % 10000 + 1000; // Ensure positive ID between 1000-10999
    
    console.log(`[NativeNotificationService] Generated ID ${id} for habit "${habitTitle}"`);
    return id;
  }

  async cancelHabitNotification(habitTitle: string): Promise<void> {
    const notificationId = this.getNotificationId(habitTitle);
    
    if (Capacitor.isNativePlatform()) {
      try {
        await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
        console.log(`Cancelled native notification for "${habitTitle}" (ID: ${notificationId})`);
      } catch (error) {
        console.error('Error cancelling native notification:', error);
      }
    }
  }

  async getAllPendingNotifications(): Promise<any[]> {
    if (Capacitor.isNativePlatform()) {
      try {
        const result = await LocalNotifications.getPending();
        console.log('Pending notifications:', result.notifications);
        return result.notifications;
      } catch (error) {
        console.error('Error getting pending notifications:', error);
        return [];
      }
    }
    return [];
  }

  async checkNotificationSupport(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      return true;
    }
    return 'Notification' in window && 'serviceWorker' in navigator;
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
      // Listen for notification taps to handle navigation
      await LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
        console.log('Notification tapped:', notification);
        
        // Navigate to habits page when habit notification is tapped
        if (notification.notification.extra?.action === 'open_habits_page') {
          // Post message to window to navigate to habits page
          window.postMessage({ type: 'NAVIGATE_TO_HABITS' }, '*');
        }
      });
      
      console.log('Notification handlers set up successfully');
    } catch (error) {
      console.error('Error setting up notification handlers:', error);
    }
  }

  // Add debug method to check notification status
  async debugNotificationStatus(): Promise<void> {
    console.log('=== NOTIFICATION DEBUG INFO ===');
    console.log('Platform:', Capacitor.getPlatform());
    console.log('Is Native Platform:', Capacitor.isNativePlatform());
    console.log('Is Initialized:', this.isInitialized);
    
    if (Capacitor.isNativePlatform()) {
      const permissions = await LocalNotifications.checkPermissions();
      console.log('Permission Status:', permissions);
      
      const pending = await this.getAllPendingNotifications();
      console.log('Pending Notifications Count:', pending.length);
      console.log('Pending Notifications:', pending);
    }
    
    console.log('Current Time:', new Date().toLocaleString());
    console.log('=== END DEBUG INFO ===');
  }
}

export const nativeNotificationService = NativeNotificationService.getInstance();
