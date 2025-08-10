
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

  console.log('🔔 [HOOK INIT] useNotifications hook initialized', { isSupported, permission });

  useEffect(() => {
    console.log('🔔 [HOOK] useEffect running...');
    
    const checkSupport = async () => {
      try {
        console.log('🔔 [HOOK] About to check notification support...');
        console.log('🔔 [HOOK] nativeNotificationService:', nativeNotificationService);
        
        const supported = await nativeNotificationService.checkNotificationSupport();
        console.log('🔔 [HOOK] Notification support result:', supported);
        console.log('🔔 [HOOK] About to setIsSupported:', supported);
        setIsSupported(supported);
        console.log('🔔 [HOOK] setIsSupported called');
        
        if (supported) {
          console.log('🔔 [HOOK] Getting permission status...');
          const currentPermission = await nativeNotificationService.getPermissionStatus();
          console.log('🔔 [HOOK] Current notification permission:', currentPermission);
          setPermission(currentPermission);
        } else {
          console.log('🔔 [HOOK] Notifications not supported, setting permission to denied');
          setPermission('denied');
        }
      } catch (error) {
        console.error('🔔 [HOOK] Error in checkSupport:', error);
        console.error('🔔 [HOOK] Error stack:', error?.stack);
        setIsSupported(false);
        setPermission('denied');
      }
    };

    console.log('🔔 [HOOK] About to call checkSupport...');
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
