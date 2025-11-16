import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Clock, CalendarIcon, Plus, X } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { generateTimeOptions, convertTo24Hour } from "./utils";
import { useAuth } from "@/contexts/AuthContext";

interface AddHabitFormProps {
  onClose: () => void;
  onHabitAdded: () => void;
}

function getCurrentTimeRoundedUp() {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setHours(now.getHours() + 1, 0, 0, 0);

  let hours = nextHour.getHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;

  return `${hours.toString()}:00 ${ampm}`;
}

const FORM_CACHE_KEY = "inverso-habit-form-cache";

const AddHabitForm = ({ onClose, onHabitAdded }: AddHabitFormProps) => {
  const [habit, setHabit] = useState({
    title: "",
    frequency: "daily" as const,
    notificationTime: getCurrentTimeRoundedUp(),
    startDate: new Date(),
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    const cached = localStorage.getItem(FORM_CACHE_KEY);
    if (cached) {
      try {
        const cachedData = JSON.parse(cached);
        setHabit({
          ...cachedData,
          startDate: new Date(cachedData.startDate),
        });
        console.log("📝 Restored cached habit form data:", cachedData.title);
      } catch (error) {
        console.error("Failed to restore cached form data:", error);
      }
    }
  }, []);

  useEffect(() => {
    if (habit.title || habit.frequency !== "daily") {
      localStorage.setItem(
        FORM_CACHE_KEY,
        JSON.stringify({
          ...habit,
          startDate: habit.startDate.toISOString(),
        })
      );
    }
  }, [habit]);

  const clearCache = () => {
    localStorage.removeItem(FORM_CACHE_KEY);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!habit.title.trim()) {
      toast({
        title: "Error",
        description: "Please enter a habit title",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      if (!user) {
        toast({
          title: "Error",
          description: "Please sign in to add habits",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      console.log("➕ Adding habit with startDate:", habit.startDate);
      console.log("➕ startDate toString:", habit.startDate.toString());
      console.log("➕ startDate getDate():", habit.startDate.getDate());

      const formattedDate =
        habit.startDate.getFullYear() +
        "-" +
        (habit.startDate.getMonth() + 1).toString().padStart(2, "0") +
        "-" +
        habit.startDate.getDate().toString().padStart(2, "0");
      console.log("➕ Formatted date for database:", formattedDate);

      const habitToInsert = {
        user_id: user.id,
        title: habit.title,
        description: habit.title,
        frequency: habit.frequency,
        notification_time: convertTo24Hour(habit.notificationTime) + ":00",
        start_date: formattedDate,
        next_due_date: formattedDate,
        is_active: true,
      };

      const { data: newHabitData, error } = await supabase
        .from("habits")
        .insert(habitToInsert)
        .select();

      // ✅ Immediately schedule the inserted habits
      if (!error && Array.isArray(newHabitData)) {
        const { nativeNotificationService } = await import(
          "@/services/nativeNotifications"
        );

        for (const saved of newHabitData) {
          // ensure notification_timestamp exists; if not, compute it safely in local time
          if (
            !saved.notification_timestamp &&
            saved.notification_time &&
            saved.next_due_date
          ) {
            const [h, m] = saved.notification_time.split(":").map(Number);
            const dt = new Date(
              Number(saved.next_due_date.slice(0, 4)), // YYYY
              Number(saved.next_due_date.slice(5, 7)) - 1, // MM-1
              Number(saved.next_due_date.slice(8, 10)), // DD
              h,
              m,
              0,
              0
            );
            saved.notification_timestamp = dt.toISOString();
          }

          // pass a human-readable time too (defensive fallback inside scheduler)
          const timeString = saved.notification_time
            ? `${String(
                Number(saved.notification_time.slice(0, 2)) % 12 || 12
              )}:${saved.notification_time.slice(3, 5)} ${
                Number(saved.notification_time.slice(0, 2)) >= 12 ? "PM" : "AM"
              }`
            : undefined;

          await nativeNotificationService.scheduleHabitNotification(
            saved,
            timeString
          );
        }
      }

      if (error) {
        console.error("Error saving habit:", error);
        toast({
          title: "Error",
          description: "Failed to save habit. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (newHabitData && newHabitData[0]) {
        try {
          const { nativeNotificationService } = await import(
            "@/services/nativeNotifications"
          );
          await nativeNotificationService.scheduleHabitNotification(
            newHabitData[0],
            habit.notificationTime
          );
          console.log(
            "✅ Scheduled notification for new habit:",
            newHabitData[0].title
          );
        } catch (notificationError) {
          console.error(
            "❌ Error scheduling notification for new habit:",
            notificationError
          );
        }
      }

      toast({
        title: "Success",
        description: "Habit added successfully!",
      });

      clearCache();
      onHabitAdded();
      onClose();
    } catch (error) {
      console.error("Error saving habit:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="!text-sm !font-semibold text-gray-800 dark:text-gray-200">
            Add New Habit
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
              Habit Title
            </label>
            <Input
              value={habit.title}
              onChange={(e) =>
                setHabit((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Enter habit title"
              className="rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                Frequency
              </label>
              <Select
                value={habit.frequency}
                onValueChange={(value) =>
                  setHabit((prev) => ({ ...prev, frequency: value as any }))
                }
              >
                <SelectTrigger className="h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                Date
              </label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl justify-start text-left font-normal w-full",
                      !habit.startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {habit.startDate
                      ? format(habit.startDate, "MMM d, yyyy")
                      : "Pick date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={habit.startDate}
                    onSelect={(date) =>
                      date && setHabit((prev) => ({ ...prev, startDate: date }))
                    }
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                Notification Time
              </label>
              <Select
                value={habit.notificationTime}
                onValueChange={(value) =>
                  setHabit((prev) => ({ ...prev, notificationTime: value }))
                }
              >
                <SelectTrigger className="h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl">
                  <Clock className="mr-2 h-4 w-4" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {generateTimeOptions().map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="submit"
              disabled={isSubmitting || !habit.title.trim()}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white rounded-xl"
            >
              <Plus className="w-4 h-4 mr-2" />
              {isSubmitting ? "Adding..." : "Add Habit"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                clearCache();
                onClose();
              }}
              className="flex-1 border-gray-300 dark:border-gray-600 rounded-xl"
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default AddHabitForm;
