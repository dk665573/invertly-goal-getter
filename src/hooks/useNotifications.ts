
import { useState, useEffect } from 'react';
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
      setPermission(nativeNotificationService.getPermissionStatus());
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
    if (permission === 'granted' || permission === 'default') {
      await nativeNotificationService.scheduleHabitNotification(habitTitle, notificationTime);
    }
  };

  const cancelHabitNotification = async (habitTitle: string) => {
    await nativeNotificationService.cancelHabitNotification(habitTitle);
  };

  return {
    isSupported,
    permission,
    requestPermission,
    scheduleHabitNotification,
    cancelHabitNotification,
  };
};
