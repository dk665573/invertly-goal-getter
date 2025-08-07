
import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { nativeNotificationService } from '@/services/nativeNotifications';
import { useToast } from '@/hooks/use-toast';

const PERMISSION_PROMPT_KEY = 'lastPermissionPrompt';
const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

const shouldShowPermissionPrompt = (): boolean => {
  const lastPrompt = localStorage.getItem(PERMISSION_PROMPT_KEY);
  if (!lastPrompt) return true;
  
  const timeSinceLastPrompt = Date.now() - parseInt(lastPrompt);
  return timeSinceLastPrompt > TWENTY_FOUR_HOURS;
};

const markPermissionPromptShown = (): void => {
  localStorage.setItem(PERMISSION_PROMPT_KEY, Date.now().toString());
};

export const useNotifications = () => {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<string>('default');
  const { toast } = useToast();

  useEffect(() => {
    const checkSupport = async () => {
      try {
        console.log('Checking notification support...');
        const supported = await nativeNotificationService.checkNotificationSupport();
        console.log('Notification support:', supported);
        setIsSupported(supported);
        
        const currentPermission = await nativeNotificationService.getPermissionStatus();
        console.log('Current notification permission:', currentPermission);
        setPermission(currentPermission);
      } catch (error) {
        console.error('Error checking notification support:', error);
      }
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
      // Always try to schedule - the service will handle permission checks
      await nativeNotificationService.scheduleHabitNotification(habitTitle, notificationTime);
      
      // Update permission status after successful scheduling
      const currentPermission = await nativeNotificationService.getPermissionStatus();
      setPermission(currentPermission);
      
      toast({
        title: "Notification scheduled",
        description: `Reminder set for ${habitTitle} at ${notificationTime}`,
      });
    } catch (error) {
      console.error('Error scheduling notification:', error);
      
      // Check if it's a permission error
      if (error.message?.includes('permission')) {
        // Only show permission prompt once per day and only on native platforms
        if (shouldShowPermissionPrompt() && Capacitor.isNativePlatform()) {
          toast({
            title: "🔔 Enable notifications?",
            description: "Get daily reminders for your habits to stay on track.",
            className: "border-yellow-400 bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-100",
          });
          markPermissionPromptShown();
        }
      } else {
        toast({
          title: "Notification error",
          description: "Failed to schedule notification. Please try again.",
          variant: "destructive",
        });
      }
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
