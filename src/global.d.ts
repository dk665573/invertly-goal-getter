declare global {
  interface Window {
    nativeNotificationService?: {
      scheduleMultipleFutureNotifications: (habit: any, notificationTime: string) => Promise<void>;
    };
  }
}

export {};