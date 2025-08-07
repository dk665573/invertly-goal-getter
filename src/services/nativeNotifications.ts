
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
      // Create notification channel for Android
      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({
          id: 'habit-reminders',
          name: 'Habit Reminders',
          description: 'Daily reminders for your habits',
          importance: 5,
          visibility: 1,
          sound: 'default',
          vibration: true,
          lights: true,
          lightColor: '#3B82F6'
        });
      }
      
      // Set up notification tap handlers
      await this.setupNotificationHandlers();
      
      this.isInitialized = true;
      console.log('Native notifications initialized successfully');
    } catch (error) {
      console.error('Error initializing native notifications:', error);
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
        return true;
      }

      // Request permissions if not granted
      const permission = await LocalNotifications.requestPermissions();
      console.log('Requested notification permissions:', permission);
      return permission.display === 'granted';
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  async scheduleHabitNotification(habitTitle: string, notificationTime: string): Promise<void> {
    console.log(`[NativeNotificationService] Attempting to schedule notification for "${habitTitle}" at ${notificationTime}`);
    console.log(`[NativeNotificationService] Platform: ${Capacitor.getPlatform()}, isNativePlatform: ${Capacitor.isNativePlatform()}`);
    
    const hasPermission = await this.requestPermission();
    if (!hasPermission) {
      const errorMsg = `Notification permission denied for: ${habitTitle}`;
      console.log(`[NativeNotificationService] ${errorMsg}`);
      throw new Error(errorMsg);
    }
    
    console.log(`[NativeNotificationService] Permission granted, proceeding with scheduling...`);

    // Parse the notification time - use proper conversion utility
    console.log(`[NativeNotificationService] Original notification time: ${notificationTime}`);
    
    let hour24: number;
    let minutes: number;
    
    if (notificationTime.includes('AM') || notificationTime.includes('PM')) {
      // Use the same conversion logic as the utils to ensure consistency
      const { convertTo24Hour } = await import('@/components/habit-tracker/utils');
      const time24 = convertTo24Hour(notificationTime);
      console.log(`[NativeNotificationService] Converted to 24h: ${time24}`);
      
      const [hours, mins] = time24.split(':').map(Number);
      hour24 = hours;
      minutes = mins;
    } else {
      // 24-hour format (HH:MM:SS)
      const timeParts = notificationTime.split(':');
      hour24 = parseInt(timeParts[0]);
      minutes = parseInt(timeParts[1]);
    }

    console.log(`[NativeNotificationService] Final time: ${hour24}:${minutes.toString().padStart(2, '0')}`);

    // Create notification date using explicit local timezone handling
    const now = new Date();
    const notificationDate = new Date();
    
    // CRITICAL FIX: Use setTime to avoid timezone issues on Android
    const todayAtNotificationTime = new Date(
      now.getFullYear(),
      now.getMonth(), 
      now.getDate(),
      hour24,
      minutes,
      0,
      0
    );
    
    console.log(`[NativeNotificationService] Current time: ${now.toLocaleString()}`);
    console.log(`[NativeNotificationService] Today at notification time: ${todayAtNotificationTime.toLocaleString()}`);

    // If the time has passed today, schedule for tomorrow
    let finalNotificationDate: Date;
    if (todayAtNotificationTime <= now) {
      finalNotificationDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        hour24,
        minutes,
        0,
        0
      );
      console.log(`[NativeNotificationService] Time has passed, moved to tomorrow: ${finalNotificationDate.toLocaleString()}`);
    } else {
      finalNotificationDate = todayAtNotificationTime;
      console.log(`[NativeNotificationService] Scheduled for today: ${finalNotificationDate.toLocaleString()}`);
    }

    const notificationId = this.getNotificationId(habitTitle);

    if (Capacitor.isNativePlatform()) {
      try {
        // Cancel existing notification for this habit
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
        
        // Schedule new notification with habit title as the notification title
        const notificationConfig: any = {
          title: habitTitle, // Use habit title instead of generic "Habit Reminder"
          body: randomMessage,
          id: notificationId,
          schedule: {
            at: finalNotificationDate,
            repeats: true,
            every: 'day',
            allowWhileIdle: true  // CRITICAL: Allow on Android even when device is sleeping
          },
          sound: 'default',
          actionTypeId: 'HABIT_REMINDER',
          extra: {
            habitTitle: habitTitle,
            action: 'open_habits_page'
          }
        };

        // Add Android-specific properties for better reliability
        if (Capacitor.getPlatform() === 'android') {
          notificationConfig.channelId = 'habit-reminders';
          notificationConfig.smallIcon = 'ic_stat_icon_config_sample';
          notificationConfig.iconColor = '#3B82F6';
          notificationConfig.ongoing = false;
          notificationConfig.autoCancel = true;
          notificationConfig.priority = 5; // High priority
          notificationConfig.visibility = 1; // Public visibility
          notificationConfig.category = 'reminder'; // Android category for better handling
          notificationConfig.importance = 5; // High importance for Android
        }

        await LocalNotifications.schedule({
          notifications: [notificationConfig]
        });

        console.log(`[NativeNotificationService] Successfully scheduled native notification for "${habitTitle}" at ${hour24}:${minutes.toString().padStart(2, '0')} (ID: ${notificationId})`);
        console.log(`[NativeNotificationService] Next notification: ${finalNotificationDate.toLocaleString()}`);
        console.log(`[NativeNotificationService] Notification config:`, notificationConfig);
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
    if (!this.notificationIds.has(habitTitle)) {
      this.notificationIds.set(habitTitle, this.nextId++);
    }
    return this.notificationIds.get(habitTitle)!;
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
