
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { createLocalDateTime, getTimezoneInfo } from '@/utils/timezoneUtils';
import { convertTo24Hour } from '@/components/habit-tracker/utils';

export class NativeNotificationService {
  private static instance: NativeNotificationService;
  private notificationIds: Map<string, number[]> = new Map(); // Store multiple IDs per habit
  private nextId = 1;
  private isInitialized = false;
  private readonly DAYS_TO_SCHEDULE = 30; // Schedule 30 days ahead
  private readonly IOS_NOTIFICATION_LIMIT = 64; // iOS system limit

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

  // SIMPLIFIED: Schedule single notification for habit's next occurrence
  async scheduleHabitNotification(habit: any, notificationTime: string): Promise<void> {
    console.log(`🔔 Scheduling single notification for "${habit.title}" at ${notificationTime}`);
    
    await this.initialize();
    
    const hasPermission = await this.requestPermission();
    if (!hasPermission) {
      console.error(`❌ Notification permission denied for: ${habit.title}`);
      throw new Error(`Notification permission denied for: ${habit.title}`);
    }

    // Parse notification time
    const { hour24, minutes } = this.parseNotificationTime(notificationTime);
    console.log(`Parsed time: ${hour24}:${minutes.toString().padStart(2, '0')}`);

    // Create notification date for today first
    const today = new Date();
    const notificationDate = new Date();
    notificationDate.setHours(hour24, minutes, 0, 0);
    
    console.log(`Today's notification time: ${notificationDate.toLocaleString()}`);
    console.log(`Current time: ${today.toLocaleString()}`);
    
    // If time has passed today, schedule for next occurrence based on frequency
    if (notificationDate <= today) {
      console.log(`⏰ Time passed today, calculating next occurrence for frequency: ${habit.frequency}`);
      
      switch (habit.frequency) {
        case 'daily':
          notificationDate.setDate(notificationDate.getDate() + 1);
          break;
        case 'weekly':
          notificationDate.setDate(notificationDate.getDate() + 7);
          break;
        case 'monthly':
          notificationDate.setMonth(notificationDate.getMonth() + 1);
          break;
        case 'quarterly':
          notificationDate.setMonth(notificationDate.getMonth() + 3);
          break;
        default:
          notificationDate.setDate(notificationDate.getDate() + 1);
      }
      
      console.log(`Next occurrence scheduled for: ${notificationDate.toLocaleString()}`);
    }

    const notificationId = this.generateUniqueNotificationId(habit.title, 0);
    this.notificationIds.set(habit.title, [notificationId]);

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
        extra: {
          habitTitle: habit.title,
          habitId: habit.id,
          dueDate: notificationDate.toISOString().split('T')[0],
          action: 'open_habits_page',
        },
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

      try {
        await LocalNotifications.schedule({ notifications: [notificationConfig] });
        console.log(`✅ Scheduled single notification for "${habit.title}" at ${notificationDate.toLocaleString()}`);
      } catch (error) {
        console.error('❌ Failed to schedule notification:', error);
        throw new Error(`Failed to schedule notification for ${habit.title}: ${error.message}`);
      }
    } else {
      // For web, schedule timeout
      this.scheduleWebNotification(habit.title, notificationDate);
    }
  }

  // Helper method to parse notification time
  private parseNotificationTime(notificationTime: string): { hour24: number; minutes: number } {
    const normalizedTime = notificationTime.trim().toUpperCase();
    
    let hour24: number;
    let minutes: number;
    
    if (normalizedTime.includes('AM') || normalizedTime.includes('PM')) {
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
    // Generate unique ID based on habit title hash and index
    const titleHash = habitTitle.toLowerCase().replace(/\s+/g, '');
    const hashCode = titleHash.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    const baseId = Math.abs(hashCode) % 1000 + 1000; // Base ID between 1000-1999
    const id = baseId + (index * 1000); // Add index to make unique
    
    console.log(`[NativeNotificationService] Generated ID ${id} for habit "${habitTitle}" (index: ${index})`);
    return id;
  }

  private getNotificationId(habitTitle: string): number {
    // Backward compatibility - use index 0
    return this.generateUniqueNotificationId(habitTitle, 0);
  }

  private calculateFutureDueDates(habit: any, daysToSchedule: number): string[] {
    const dates: string[] = [];
    const now = new Date();
    
    // Parse start date in user's local timezone
    let startDate: Date;
    if (habit.next_due_date) {
      // TIMEZONE FIX: Parse YYYY-MM-DD as local date, not UTC
      const dateParts = habit.next_due_date.split('T')[0].split('-');
      startDate = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
    } else {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    
    // Ensure we start from today or later (in local timezone)
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (startDate < today) {
      startDate = today;
    }

    let currentDate = new Date(startDate);
    
    for (let i = 0; i < daysToSchedule; i++) {
      // Format as YYYY-MM-DD in local timezone
      const year = currentDate.getFullYear();
      const month = (currentDate.getMonth() + 1).toString().padStart(2, '0');
      const day = currentDate.getDate().toString().padStart(2, '0');
      dates.push(`${year}-${month}-${day}`);
      
      // Calculate next date based on frequency (in local timezone)
      switch (habit.frequency) {
        case 'daily':
          currentDate.setDate(currentDate.getDate() + 1);
          break;
        case 'weekly':
          currentDate.setDate(currentDate.getDate() + 7);
          break;
        case 'monthly':
          currentDate.setMonth(currentDate.getMonth() + 1);
          break;
        case 'quarterly':
          currentDate.setMonth(currentDate.getMonth() + 3);
          break;
        default:
          currentDate.setDate(currentDate.getDate() + 1);
      }
    }
    
    return dates;
  }

  private calculateNextDueDate(currentDueDate: string, frequency: string): string {
    // Parse the current due date in local timezone
    const dateParts = currentDueDate.split('-');
    const date = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
    
    // Calculate next date based on frequency
    switch (frequency) {
      case 'daily':
        date.setDate(date.getDate() + 1);
        break;
      case 'weekly':
        date.setDate(date.getDate() + 7);
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + 1);
        break;
      case 'quarterly':
        date.setMonth(date.getMonth() + 3);
        break;
      default:
        date.setDate(date.getDate() + 1); // Default to daily
    }
    
    // Format as YYYY-MM-DD
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getMaxNotificationsAllowed(): number {
    if (Capacitor.getPlatform() === 'ios') {
      return this.IOS_NOTIFICATION_LIMIT;
    }
    return this.DAYS_TO_SCHEDULE; // Android has no hard limit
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

  async cancelHabitNotification(habitTitle: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        const scheduledIds = this.notificationIds.get(habitTitle) || [];
        if (scheduledIds.length > 0) {
          await LocalNotifications.cancel({ 
            notifications: scheduledIds.map(id => ({ id })) 
          });
          console.log(`Cancelled ${scheduledIds.length} notifications for "${habitTitle}"`);
          this.notificationIds.delete(habitTitle);
        }
      } catch (error) {
        console.error('Error cancelling native notifications:', error);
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
        }
      } catch (error) {
        console.error('Error cancelling all notifications:', error);
      }
    }
  }

  // Backward compatibility methods
  async scheduleHabitOccurrenceNotification(habit: any, notificationTime: string): Promise<void> {
    return this.scheduleHabitNotification(habit, notificationTime);
  }

  async scheduleMultipleFutureNotifications(habit: any, notificationTime: string): Promise<void> {
    return this.scheduleHabitNotification(habit, notificationTime);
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
