import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useToast } from '@/hooks/use-toast';

const PERMISSION_PROMPT_KEY = 'lastPermissionPrompt';
const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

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
  const [isSupported, setIsSupported] = useState(true);
  const [permission, setPermission] = useState<string>('default');
  const { toast } = useToast();

  useEffect(() => {
    const checkSupport = async () => {
      try {
        if (typeof window !== 'undefined') {
          if (Capacitor.isNativePlatform()) {
            const { LocalNotifications } = await import('@capacitor/local-notifications');
            const perms = await LocalNotifications.checkPermissions();
            setPermission(perms.display);
          } else {
            if ('Notification' in window) {
              setPermission(Notification.permission);
            } else {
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
      if (Capacitor.isNativePlatform()) {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const result = await LocalNotifications.requestPermissions();
        const granted = result.display === 'granted';
        setPermission(granted ? 'granted' : 'denied');
        return granted;
      } else {
        if ('Notification' in window) {
          const permission = await Notification.requestPermission();
          const granted = permission === 'granted';
          setPermission(permission);
          return granted;
        }
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
    }
    
    return false;
  };

  // Legacy compatibility - now just logs
  const scheduleHabitNotification = async (habitTitle: string, notificationTime: string) => {
    console.log('Legacy scheduleHabitNotification called - use useNativeNotifications instead');
  };

  const cancelHabitNotification = async (habitTitle: string) => {
    console.log('Legacy cancelHabitNotification called - use useNativeNotifications instead');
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
    cancelHabitNotification,
    debugNotifications,
  };
};