
import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { nativeNotificationService } from '@/services/nativeNotifications';
import { useToast } from '@/hooks/use-toast';

export const useNotifications = () => {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<string>('default');
  const { toast } = useToast();

  useEffect(() => {
    const checkSupport = async () => {
      const supported = await nativeNotificationService.checkNotificationSupport();
      setIsSupported(supported);
      const currentPermission = await nativeNotificationService.getPermissionStatus();
      setPermission(currentPermission);
    };

    checkSupport();
  }, []);

  const requestPermission = async (): Promise<boolean> => {
    const granted = await nativeNotificationService.requestPermission();
    setPermission(granted ? 'granted' : 'denied');
    
    if (granted) {
      toast({
        title: "Notifications enabled!",
        description: "You'll receive native reminders for your habits.",
      });
    } else {
      toast({
        title: "Notifications disabled",
        description: "You can enable them later in your device settings.",
        variant: "destructive",
      });
    }
    
    return granted;
  };

  const scheduleHabitNotification = async (habitTitle: string, notificationTime: string) => {
    try {
      if (permission === 'granted' || permission === 'default') {
        await nativeNotificationService.scheduleHabitNotification(habitTitle, notificationTime);
        toast({
          title: "Notification scheduled",
          description: `Reminder set for ${habitTitle} at ${notificationTime}`,
        });
      } else {
        console.warn('Notification permission not granted:', permission);
      }
    } catch (error) {
      console.error('Error scheduling notification:', error);
      toast({
        title: "Notification error",
        description: "Failed to schedule notification. Please check permissions.",
        variant: "destructive",
      });
    }
  };

  const cancelHabitNotification = async (habitTitle: string) => {
    try {
      await nativeNotificationService.cancelHabitNotification(habitTitle);
    } catch (error) {
      console.error('Error cancelling notification:', error);
    }
  };

  const debugNotifications = async () => {
    try {
      const pending = await nativeNotificationService.getAllPendingNotifications();
      const currentPermission = await nativeNotificationService.getPermissionStatus();
      
      toast({
        title: "Notification Debug",
        description: `Permission: ${currentPermission}, Pending: ${pending.length}`,
      });
      
      console.log('Notification Debug Info:', {
        permission: currentPermission,
        pendingNotifications: pending,
        isSupported,
        platform: Capacitor.getPlatform()
      });
    } catch (error) {
      console.error('Debug error:', error);
    }
  };

  return {
    isSupported,
    permission,
    requestPermission,
    scheduleHabitNotification,
    cancelHabitNotification,
    debugNotifications,
  };
};
