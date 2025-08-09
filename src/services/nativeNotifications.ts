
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
    await this.initialize();
    
    const hasPermission = await this.requestPermission();
    if (!hasPermission) {
      throw new Error(`Notification permission denied for: ${habitTitle}`);
    }

    // Cancel any existing notification first to prevent duplicates
    await this.cancelHabitNotification(habitTitle);

    // Parse time
    let hour24: number;
    let minutes: number;
    
    const normalizedTime = notificationTime.trim().toUpperCase();
    
    if (normalizedTime.includes('AM') || normalizedTime.includes('PM')) {
      const { convertTo24Hour } = await import('@/components/habit-tracker/utils');
      const time24 = convertTo24Hour(normalizedTime);
      const [hours, mins] = time24.split(':').map(Number);
      hour24 = hours;
      minutes = mins;
    } else {
      const timeParts = normalizedTime.split(':');
      hour24 = parseInt(timeParts[0], 10);
      minutes = parseInt(timeParts[1], 10);
    }

    if (isNaN(hour24) || isNaN(minutes) || hour24 < 0 || hour24 > 23 || minutes < 0 || minutes > 59) {
      throw new Error(`Invalid time format: ${notificationTime}`);
    }

    // Create notification time for the appropriate day
    const now = new Date();
    const notificationDate = new Date();
    notificationDate.setHours(hour24, minutes, 0, 0);
    
    // If the time has already passed today, schedule for tomorrow
    if (notificationDate <= now) {
      notificationDate.setDate(notificationDate.getDate() + 1);
    }

    console.log(`Scheduling notification for ${habitTitle} at ${notificationDate.toLocaleString()}`);

    const notificationId = this.getNotificationId(habitTitle);

    if (Capacitor.isNativePlatform()) {
      // Notification already cancelled above, no need to cancel again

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
        title: habitTitle,
        body: randomMessage,
        id: notificationId,
        schedule: {
          at: notificationDate,
          repeats: false, // Don't repeat - let the app reschedule as needed
          allowWhileIdle: true,
        },
        sound: 'default',
        actionTypeId: 'HABIT_REMINDER',
        extra: {
          habitTitle: habitTitle,
          action: 'open_habits_page',
        },
        // Add these for better background reliability
        ongoing: false,
        autoCancel: true,
        priority: 'high'
      };

      if (Capacitor.getPlatform() === 'android') {
        notificationConfig.channelId = 'habit-reminders';
        notificationConfig.smallIcon = 'ic_stat_icon_config_sample';
        notificationConfig.iconColor = '#3B82F6';
        notificationConfig.schedule.exact = true;
        notificationConfig.schedule.androidAllowWhileIdle = true;
      }

      await LocalNotifications.schedule({
        notifications: [notificationConfig]
      });

      console.log(`✅ Scheduled notification for "${habitTitle}" at ${notificationDate.toLocaleString()}`);
    } else {
      this.scheduleWebNotification(habitTitle, notificationDate);
    }
  }

  private scheduleWebNotification(habitTitle: string, notificationDate: Date): void {
    const timeUntilNotification = notificationDate.getTime() - Date.now();

    if (timeUntilNotification > 0) {
      // Use service worker for better persistence
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'SCHEDULE_WEB_NOTIFICATION',
          habitTitle: habitTitle,
          time: notificationDate.toISOString(),
          id: this.getNotificationId(habitTitle)
        });
        console.log(`✅ Scheduled service worker notification for "${habitTitle}" at ${notificationDate.toLocaleString()}`);
      } else {
        // Fallback to setTimeout for immediate notifications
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
        
        // Automatically reschedule for next occurrence
        const habitTitle = notification.extra?.habitTitle;
        if (habitTitle) {
          // Trigger rescheduling logic for this habit
          window.postMessage({ 
            type: 'RESCHEDULE_HABIT_NOTIFICATION', 
            habitTitle: habitTitle 
          }, '*');
        }
      });
      
      console.log('Notification handlers set up successfully');
    } catch (error) {
      console.error('Error setting up notification handlers:', error);
    }
  }
}

export const nativeNotificationService = NativeNotificationService.getInstance();
