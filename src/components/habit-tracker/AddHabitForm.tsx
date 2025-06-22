
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Clock, CalendarIcon, Plus, X } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface AddHabitFormProps {
  onClose: () => void;
  onHabitAdded: () => void;
}

const AddHabitForm = ({ onClose, onHabitAdded }: AddHabitFormProps) => {
  const [habit, setHabit] = useState({
    title: '',
    frequency: 'daily' as const,
    notificationTime: getCurrentTimeRoundedUp(),
    startDate: new Date()
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  function getCurrentTimeRoundedUp() {
    const now = new Date();
    const nextHour = new Date(now);
    nextHour.setHours(now.getHours() + 1, 0, 0, 0);
    
    let hours = nextHour.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    
    return `${hours.toString()}:00 ${ampm}`;
  }

  const generateTimeOptions = () => {
    const times = [];
    for (let hour = 6; hour <= 23; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        let displayHour = hour % 12;
        displayHour = displayHour ? displayHour : 12;
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const minuteStr = minute.toString().padStart(2, '0');
        const timeString = `${displayHour.toString()}:${minuteStr} ${ampm}`;
        times.push(timeString);
      }
    }
    return times;
  };

  const convertTo24Hour = (time12h: string) => {
    const [time, modifier] = time12h.split(' ');
    let [hours, minutes] = time.split(':');
    if (hours === '12') {
      hours = '00';
    }
    if (modifier === 'PM') {
      hours = (parseInt(hours, 10) + 12).toString();
    }
    return `${hours.padStart(2, '0')}:${minutes}`;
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
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        toast({
          title: "Error",
          description: "Please sign in to add habits",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      const habitToInsert = {
        user_id: session.user.id,
        title: habit.title,
        description: habit.title,
        frequency: habit.frequency,
        notification_time: convertTo24Hour(habit.notificationTime) + ':00',
        start_date: habit.startDate.toISOString().split('T')[0],
        next_due_date: habit.startDate.toISOString().split('T')[0],
        is_active: true
      };

      const { error } = await supabase
        .from('habits')
        .insert(habitToInsert);

      if (error) {
        console.error('Error saving habit:', error);
        toast({
          title: "Error",
          description: "Failed to save habit. Please try again.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Habit added successfully!",
      });

      onHabitAdded();
      onClose();
    } catch (error) {
      console.error('Error saving habit:', error);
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
          <CardTitle className="text-lg font-semibold text-gray-800 dark:text-gray-200">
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
              onChange={(e) => setHabit(prev => ({ ...prev, title: e.target.value }))}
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
                onValueChange={(value) => setHabit(prev => ({ ...prev, frequency: value as any }))}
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
                Start Date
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
                    {habit.startDate ? format(habit.startDate, "MMM d, yyyy") : "Pick date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={habit.startDate}
                    onSelect={(date) => date && setHabit(prev => ({ ...prev, startDate: date }))}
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
                onValueChange={(value) => setHabit(prev => ({ ...prev, notificationTime: value }))}
              >
                <SelectTrigger className="h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl">
                  <Clock className="mr-2 h-4 w-4" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {generateTimeOptions().map(time => (
                    <SelectItem key={time} value={time}>{time}</SelectItem>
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
              {isSubmitting ? 'Adding...' : 'Add Habit'}
            </Button>
            <Button 
              type="button"
              variant="outline" 
              onClick={onClose} 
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
