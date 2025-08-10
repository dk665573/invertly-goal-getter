declare global {
  interface Window {
    nativeNotificationService?: {
      scheduleHabitNotification: (habit: any, notificationTime: string) => Promise<void>;
    };
  }
}

export {};