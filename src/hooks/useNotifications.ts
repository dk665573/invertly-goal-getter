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

  // Simplified notification scheduling - delegates to native service
  const scheduleHabitNotification = async (habitTitle: string, notificationTime: string) => {
    try {
      // Parse the time and create a UTC timestamp for 1 minute from now (for testing)
      const testNotificationDate = new Date();
      testNotificationDate.setMinutes(testNotificationDate.getMinutes() + 1);
      
      // Create a minimal habit object for the notification service with UTC timestamp
      const habitForNotification = {
        id: 'temp-' + Date.now(),
        title: habitTitle,
        description: 'Habit notification',
        frequency: 'daily',
        notification_time: notificationTime,
        notification_timestamp: testNotificationDate.toISOString(), // UTC timestamp
        is_active: true,
        created_at: new Date().toISOString(),
        next_due_date: new Date().toISOString().split('T')[0],
        start_date: new Date().toISOString().split('T')[0],
        generation_count: 1,
        parent_habit_id: null,
        streak_count: 0,
        original_habit_id: null
      };
      
      await nativeNotificationService.scheduleHabitNotification(habitForNotification);
      
      // Update permission status after successful scheduling
      const currentPermission = await nativeNotificationService.getPermissionStatus();
      setPermission(currentPermission);
    } catch (error) {
      console.error('Error scheduling notification:', error);
      
      // Only show permission prompt if it's actually a permission error
      if (error.message?.includes('permission') && shouldShowPermissionPrompt()) {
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
    console.log('=== NOTIFICATION DEBUG ===');
    console.log('Supported:', isSupported);
    console.log('Permission:', permission);
    
    // Run comprehensive debug from native service
    try {
      await nativeNotificationService.runComprehensiveDebug();
      
      toast({
        title: "Debug Complete",
        description: "Check console logs and database for detailed results.",
      });
    } catch (error) {
      console.error('Debug error:', error);
      toast({
        title: "Debug Error",
        description: "Failed to run comprehensive debug. Check console.",
        variant: "destructive",
      });
    }
  };

  const scheduleTestNotification = async () => {
    try {
      const testId = await nativeNotificationService.scheduleImmediateTestNotification();
      
      toast({
        title: "Test Notification Scheduled",
        description: `Test notification #${testId} will appear in 30 seconds.`,
      });
      
      return testId;
    } catch (error) {
      console.error('Test notification error:', error);
      toast({
        title: "Test Failed",
        description: "Could not schedule test notification.",
        variant: "destructive",
      });
    }
  };

  const checkPendingNotifications = async () => {
    try {
      await nativeNotificationService.debugPendingNotifications();
      
      toast({
        title: "Pending Check Complete",
        description: "Check console for pending notification details.",
      });
    } catch (error) {
      console.error('Pending check error:', error);
      toast({
        title: "Check Failed", 
        description: "Could not check pending notifications.",
        variant: "destructive",
      });
    }
  };

  return {
    isSupported,
    permission,
    requestPermission,
    scheduleHabitNotification,
    cancelHabitNotification,
    debugNotifications,
    scheduleTestNotification,
    checkPendingNotifications,
  };
};
