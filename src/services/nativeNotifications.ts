
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

export class NativeNotificationService {
  private static instance: NativeNotificationService;
  private notificationIds: Map<string, number> = new Map();
  private nextId = 1;

  static getInstance(): NativeNotificationService {
    if (!NativeNotificationService.instance) {
      NativeNotificationService.instance = new NativeNotificationService();
    }
    return NativeNotificationService.instance;
  }

  async requestPermission(): Promise<boolean> {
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
      const permission = await LocalNotifications.requestPermissions();
      return permission.display === 'granted';
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  async scheduleHabitNotification(habitTitle: string, notificationTime: string): Promise<void> {
    const hasPermission = await this.requestPermission();
    if (!hasPermission) {
      console.log('Notification permission denied');
      return;
    }

    // Parse the notification time (format: "HH:MM AM/PM")
    const [time, period] = notificationTime.split(' ');
    const [hours, minutes] = time.split(':').map(Number);
    let hour24 = hours;
    
    if (period === 'PM' && hours !== 12) {
      hour24 += 12;
    } else if (period === 'AM' && hours === 12) {
      hour24 = 0;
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

        // Schedule new notification
        await LocalNotifications.schedule({
          notifications: [
            {
              title: 'Habit Reminder',
              body: `Time to complete: ${habitTitle}`,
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
            }
          ]
        });

        console.log(`Scheduled native notification for ${habitTitle} at ${notificationTime}`);
      } catch (error) {
        console.error('Error scheduling native notification:', error);
      }
    } else {
      // Fallback to web notifications for browser/PWA
      this.scheduleWebNotification(habitTitle, notificationDate);
    }
  }

  private scheduleWebNotification(habitTitle: string, notificationDate: Date): void {
    const timeUntilNotification = notificationDate.getTime() - Date.now();

    if (timeUntilNotification > 0) {
      setTimeout(() => {
        if (Notification.permission === 'granted') {
          new Notification('Habit Reminder', {
            body: `Time to complete: ${habitTitle}`,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            tag: `habit-${habitTitle}`,
            requireInteraction: true
          });
        }
        // Schedule for the next day
        this.scheduleRecurringWebNotification(habitTitle);
      }, timeUntilNotification);
    }
  }

  private scheduleRecurringWebNotification(habitTitle: string): void {
    setInterval(() => {
      if (Notification.permission === 'granted') {
        new Notification('Habit Reminder', {
          body: `Time to complete: ${habitTitle}`,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          tag: `habit-${habitTitle}`,
          requireInteraction: true
        });
      }
    }, 24 * 60 * 60 * 1000);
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
        console.log(`Cancelled native notification for ${habitTitle}`);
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

  getPermissionStatus(): string {
    if (Capacitor.isNativePlatform()) {
      return 'default'; // Will be checked async when needed
    }
    return Notification.permission;
  }
}

export const nativeNotificationService = NativeNotificationService.getInstance();
