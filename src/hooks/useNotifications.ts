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
  const [isSupported, setIsSupported] = useState(true); // Always true for mobile testing
  const [permission, setPermission] = useState<string>('default');
  const { toast } = useToast();

  useEffect(() => {
    const checkSupport = async () => {
      try {
        console.log('🔔 Checking notification support...');
        
        // Simple permission check - works on both native and web
        if (typeof window !== 'undefined') {
          // Check for Capacitor native notifications
          if (Capacitor.isNativePlatform()) {
            console.log('🔔 Native platform detected');
            const { LocalNotifications } = await import('@capacitor/local-notifications');
            const perms = await LocalNotifications.checkPermissions();
            console.log('🔔 Native permissions:', perms);
            setPermission(perms.display);
          } else {
            console.log('🔔 Web platform detected');
            // Web notifications
            if ('Notification' in window) {
              console.log('🔔 Web notifications supported, permission:', Notification.permission);
              setPermission(Notification.permission);
            } else {
              console.log('🔔 Web notifications NOT supported');
              setPermission('denied');
            }
          }
        }
      } catch (error) {
        console.error('Error checking notifications:', error);
        setPermission('denied');
      }
    };

    checkSupport();
  }, []);

  const requestPermission = async (): Promise<boolean> => {
    try {
      console.log('🔔 Requesting notification permission...');
      
      if (Capacitor.isNativePlatform()) {
        console.log('🔔 Using native permission request');
        // Native permissions
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const result = await LocalNotifications.requestPermissions();
        const granted = result.display === 'granted';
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
      } else {
        console.log('🔔 Using web permission request');
        // Web permissions
        if ('Notification' in window) {
          console.log('🔔 Calling Notification.requestPermission...');
          const permission = await Notification.requestPermission();
          console.log('🔔 Web permission result:', permission);
          const granted = permission === 'granted';
          setPermission(permission);
          
          if (granted) {
            toast({
              title: "Notifications enabled!",
              description: "You'll receive browser reminders for your habits.",
            });
          } else {
            toast({
              title: "Notifications disabled",
              description: "You can enable them later in browser settings.",
              variant: "destructive",
            });
          }
          
          return granted;
        }
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      toast({
        title: "Permission error",
        description: "Could not request notification permissions.",
        variant: "destructive",
      });
    }
    
    return false;
  };

  const scheduleHabitNotification = async (habitTitle: string, notificationTime: string) => {
    try {
      // Always try to schedule - the service will handle permission checks
      await nativeNotificationService.scheduleHabitNotification(habitTitle, notificationTime);
      
      // Update permission status after successful scheduling
      const currentPermission = await nativeNotificationService.getPermissionStatus();
      setPermission(currentPermission);
      
      // Remove automatic toast to prevent popup stacking
    } catch (error) {
      console.error('Error scheduling notification:', error);
      
      // Check if it's a permission error
      if (error.message?.includes('permission')) {
        // Only show permission prompt once per day and prevent rapid re-prompting
        if (shouldShowPermissionPrompt()) {
          // Additional check to prevent showing multiple permission prompts in quick succession
          const currentPromptKey = 'currentPermissionPrompt';
          const currentPrompt = sessionStorage.getItem(currentPromptKey);
          
          if (!currentPrompt) {
            sessionStorage.setItem(currentPromptKey, 'true');
            toast({
              title: "🔔 Enable notifications?",
              description: "Get daily reminders for your habits to stay on track.",
              className: "border-yellow-400 bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-100",
            });
            markPermissionPromptShown();
            
            // Clear the session flag after 30 seconds
            setTimeout(() => {
              sessionStorage.removeItem(currentPromptKey);
            }, 30000);
          }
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

  const scheduleMultipleFutureNotifications = async (habit: any, notificationTime: string) => {
    try {
      await nativeNotificationService.scheduleMultipleFutureNotifications(habit, notificationTime);
      
      // Update permission status after successful scheduling
      const currentPermission = await nativeNotificationService.getPermissionStatus();
      setPermission(currentPermission);
    } catch (error) {
      console.error('Error scheduling multiple notifications:', error);
      
      // Handle errors similar to single notification
      if (error.message?.includes('permission')) {
        if (shouldShowPermissionPrompt()) {
          const currentPromptKey = 'currentPermissionPrompt';
          const currentPrompt = sessionStorage.getItem(currentPromptKey);
          
          if (!currentPrompt) {
            sessionStorage.setItem(currentPromptKey, 'true');
            toast({
              title: "🔔 Enable notifications?",
              description: "Get daily reminders for your habits to stay on track.",
              className: "border-yellow-400 bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-100",
            });
            markPermissionPromptShown();
            
            setTimeout(() => {
              sessionStorage.removeItem(currentPromptKey);
            }, 30000);
          }
        }
      } else {
        toast({
          title: "Notification error",
          description: "Failed to schedule notifications. Please try again.",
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

  const debugNotifications = () => {
    console.log('=== NOTIFICATION DEBUG ===');
    console.log('Supported:', isSupported);
    console.log('Permission:', permission);
  };

  return {
    isSupported,
    permission,
    requestPermission,
    scheduleHabitNotification,
    scheduleMultipleFutureNotifications,
    cancelHabitNotification,
    debugNotifications,
  };
};
