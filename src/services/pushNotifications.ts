
export class PushNotificationService {
  private static instance: PushNotificationService;
  private registration: ServiceWorkerRegistration | null = null;

  static getInstance(): PushNotificationService {
    if (!PushNotificationService.instance) {
      PushNotificationService.instance = new PushNotificationService();
    }
    return PushNotificationService.instance;
  }

  async requestPermission(): Promise<boolean> {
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

    // Calculate milliseconds until the notification time
    const now = new Date();
    const notificationDate = new Date();
    notificationDate.setHours(hour24, minutes, 0, 0);

    // If the time has passed today, schedule for tomorrow
    if (notificationDate <= now) {
      notificationDate.setDate(notificationDate.getDate() + 1);
    }

    const timeUntilNotification = notificationDate.getTime() - now.getTime();

    // Schedule the notification
    setTimeout(() => {
      this.showNotification(habitTitle);
      // Schedule for the next day
      this.scheduleRecurringNotification(habitTitle, notificationTime);
    }, timeUntilNotification);
  }

  private scheduleRecurringNotification(habitTitle: string, notificationTime: string): void {
    // Schedule for every 24 hours
    setInterval(() => {
      this.showNotification(habitTitle);
    }, 24 * 60 * 60 * 1000);
  }

  private showNotification(habitTitle: string): void {
    if (Notification.permission === 'granted') {
      new Notification('Habit Reminder', {
        body: `Time to complete: ${habitTitle}`,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: `habit-${habitTitle}`,
        requireInteraction: true,
        actions: [
          {
            action: 'complete',
            title: 'Mark as Complete'
          },
          {
            action: 'dismiss',
            title: 'Dismiss'
          }
        ]
      });
    }
  }

  async checkNotificationSupport(): Promise<boolean> {
    return 'Notification' in window && 'serviceWorker' in navigator;
  }

  getPermissionStatus(): NotificationPermission {
    return Notification.permission;
  }
}

export const pushNotificationService = PushNotificationService.getInstance();
