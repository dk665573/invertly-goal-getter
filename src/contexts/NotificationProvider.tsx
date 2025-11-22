import { useEffect } from "react";
import { HabitNotifications } from "@/services/habitNotifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

export default function NotificationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();

  useEffect(() => {
    let didRun = false;
    const run = async () => {
      if (!user || didRun) return;
      didRun = true;

      if (Capacitor.getPlatform() === "android") {
        await LocalNotifications.createChannel({
          id: "habit-reminders",
          name: "Habit Reminders",
          description: "Daily habit reminders",
          importance: 5, // HIGH
          sound: "default",
          visibility: 1,
          lights: true,
          vibration: true,
        });
      }

      //   await HabitNotifications.reconcileAllForUser(async () => {
      //     const { data } = await supabase
      //       .from("habits")
      //       .select(
      //         "id, title, frequency, is_active, next_due_date, start_date, notification_time"
      //       )
      //       .eq("user_id", user.id);
      //     return (data || []) as any;
      //   });
    };
    run();
  }, [user?.id]);

  return <>{children}</>;
}
