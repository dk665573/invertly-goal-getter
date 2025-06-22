
import { useState, useEffect } from 'react';
import { pushNotificationService } from '@/services/pushNotifications';
import { useToast } from '@/hooks/use-toast';

export const useNotifications = () => {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const { toast } = useToast();

  useEffect(() => {
    const checkSupport = async () => {
      const supported = await pushNotificationService.checkNotificationSupport();
      setIsSupported(supported);
      setPermission(pushNotificationService.getPermissionStatus());
    };

    checkSupport();
  }, []);

  const requestPermission = async (): Promise<boolean> => {
    const granted = await pushNotificationService.requestPermission();
    setPermission(pushNotificationService.getPermissionStatus());
    
    if (granted) {
      toast({
        title: "Notifications enabled!",
        description: "You'll receive reminders for your habits.",
      });
    } else {
      toast({
        title: "Notifications disabled",
        description: "You can enable them later in your browser settings.",
        variant: "destructive",
      });
    }
    
    return granted;
  };

  const scheduleHabitNotification = async (habitTitle: string, notificationTime: string) => {
    if (permission === 'granted') {
      await pushNotificationService.scheduleHabitNotification(habitTitle, notificationTime);
    }
  };

  return {
    isSupported,
    permission,
    requestPermission,
    scheduleHabitNotification,
  };
};
