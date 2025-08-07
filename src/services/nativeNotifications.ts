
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

    // Parse the notification time (format: "HH:MM AM/PM" or "HH:MM:SS")
    let hour24: number;
    let minutes: number;
    
    if (notificationTime.includes('AM') || notificationTime.includes('PM')) {
      // 12-hour format
      const [time, period] = notificationTime.split(' ');
      const [hours, mins] = time.split(':').map(Number);
      hour24 = hours;
      minutes = mins;
      
      if (period === 'PM' && hours !== 12) {
        hour24 += 12;
      } else if (period === 'AM' && hours === 12) {
        hour24 = 0;
      }
    } else {
      // 24-hour format (HH:MM:SS)
      const timeParts = notificationTime.split(':');
      hour24 = parseInt(timeParts[0]);
      minutes = parseInt(timeParts[1]);
    }

    // Calculate the next notification time
    const now = new Date();
    const notificationDate = new Date();
    notificationDate.setHours(hour24, minutes, 0, 0);

    // If the time has passed today, schedule for tomorrow
    if (notificationDate <= now) {
      notificationDate.setDate(notificationDate.getDate() + 1);
    }

    const notificationId = this.getNotificationId(habitTitle);

    if (Capacitor.isNativePlatform()) {
      try {
        // Cancel existing notification for this habit
        await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });

        // Schedule new notification with habit title as the notification title
        const notificationConfig: any = {
          title: habitTitle, // Use habit title instead of generic "Habit Reminder"
          body: `Time to build this habit! 💪`,
          id: notificationId,
          schedule: {
            at: notificationDate,
            repeats: true,
            every: 'day'
          },
          sound: 'default',
          actionTypeId: '',
          extra: {
            habitTitle: habitTitle
          }
        };

        // Add Android-specific properties
        if (Capacitor.getPlatform() === 'android') {
          notificationConfig.channelId = 'habit-reminders';
          notificationConfig.smallIcon = 'ic_stat_icon_config_sample';
          notificationConfig.iconColor = '#3B82F6';
          notificationConfig.ongoing = false;
          notificationConfig.autoCancel = true;
          notificationConfig.priority = 5; // High priority
          notificationConfig.visibility = 1; // Public visibility
        }

        await LocalNotifications.schedule({
          notifications: [notificationConfig]
        });

        console.log(`[NativeNotificationService] Successfully scheduled native notification for "${habitTitle}" at ${hour24}:${minutes.toString().padStart(2, '0')} (ID: ${notificationId})`);
        console.log(`[NativeNotificationService] Notification config:`, notificationConfig);
      } catch (error) {
        console.error('[NativeNotificationService] Error scheduling native notification:', error);
        throw error;
      }
    } else {
      // For web/PWA, we still schedule but don't use recurring timers to prevent popup stacking
      this.scheduleWebNotification(habitTitle, notificationDate);
    }
  }

  private scheduleWebNotification(habitTitle: string, notificationDate: Date): void {
    const timeUntilNotification = notificationDate.getTime() - Date.now();

    if (timeUntilNotification > 0) {
      setTimeout(() => {
        if (Notification.permission === 'granted') {
          new Notification(habitTitle, { // Use habit title instead of generic title
            body: `Time to build this habit! 💪`,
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
  async sendMilestoneNotification(habitTitle: string, streakCount: number): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      // For web, show notification immediately
      if (Notification.permission === 'granted') {
        const milestoneMessages = {
          3: "🔥 3 days strong! You're building momentum!",
          7: "🌟 One week down! You're on fire!",
          14: "💪 Two weeks of consistency! Incredible!",
          21: "🏆 21 days! You're forming a solid habit!",
          30: "🎉 One month milestone! You're unstoppable!",
          60: "⭐ 60 days! This is becoming second nature!",
          90: "🚀 90 days! You're a habit master!",
          180: "👑 6 months! You're truly committed!",
          365: "🎊 One full year! You're absolutely amazing!"
        };

        const message = milestoneMessages[streakCount as keyof typeof milestoneMessages];
        if (message) {
          new Notification(`${habitTitle} - Milestone! 🎉`, {
            body: message,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            tag: `milestone-${habitTitle}-${streakCount}`,
            requireInteraction: true
          });
        }
      }
      return;
    }

    // For native platforms, schedule immediate notification
    try {
      const milestoneMessages = {
        3: "🔥 3 days strong! You're building momentum!",
        7: "🌟 One week down! You're on fire!",
        14: "💪 Two weeks of consistency! Incredible!",
        21: "🏆 21 days! You're forming a solid habit!",
        30: "🎉 One month milestone! You're unstoppable!",
        60: "⭐ 60 days! This is becoming second nature!",
        90: "🚀 90 days! You're a habit master!",
        180: "👑 6 months! You're truly committed!",
        365: "🎊 One full year! You're absolutely amazing!"
      };

      const message = milestoneMessages[streakCount as keyof typeof milestoneMessages];
      if (!message) return;

      const notificationConfig: any = {
        title: `${habitTitle} - Milestone! 🎉`,
        body: message,
        id: this.nextId++,
        schedule: {
          at: new Date(Date.now() + 2000) // Show in 2 seconds
        },
        sound: 'default',
        actionTypeId: '',
        extra: {
          type: 'milestone',
          habitTitle: habitTitle,
          streakCount: streakCount
        }
      };

      // Add Android-specific properties
      if (Capacitor.getPlatform() === 'android') {
        notificationConfig.channelId = 'habit-reminders';
        notificationConfig.smallIcon = 'ic_stat_icon_config_sample';
        notificationConfig.iconColor = '#FFD700'; // Gold color for milestones
        notificationConfig.ongoing = false;
        notificationConfig.autoCancel = true;
        notificationConfig.priority = 5;
        notificationConfig.visibility = 1;
      }

      await LocalNotifications.schedule({
        notifications: [notificationConfig]
      });

      console.log(`[NativeNotificationService] Scheduled milestone notification for "${habitTitle}" - ${streakCount} days`);
    } catch (error) {
      console.error('[NativeNotificationService] Error scheduling milestone notification:', error);
    }
  }
}

export const nativeNotificationService = NativeNotificationService.getInstance();
