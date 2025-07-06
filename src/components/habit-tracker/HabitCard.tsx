
import React, { useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { 
  CheckCircle2, 
  Circle, 
  Flame, 
  Settings, 
  Trash2, 
  Clock,
  CalendarIcon,
  X
} from 'lucide-react';
import { Habit } from './types';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";

interface HabitCardProps {
  habit: Habit;
  isCompleted: boolean;
  isCompleting: boolean;
  streakCount: number;
  onToggleCompletion: (habitId: string) => void;
  onUpdateHabit: (habitId: string, updates: Partial<Habit>) => void;
  onDeleteHabit: (habitId: string) => void;
}

const HabitCard = ({
  habit,
  isCompleted,
  isCompleting,
  streakCount,
  onToggleCompletion,
  onUpdateHabit,
  onDeleteHabit
}: HabitCardProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editingHabit, setEditingHabit] = useState({
    title: habit.title,
    frequency: habit.frequency,
    notificationTime: habit.notification_time?.substring(0, 5) || '09:00',
    startDate: new Date(habit.start_date || new Date())
  });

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

  const convertTo12Hour = (time24: string) => {
    if (!time24) return '9:00 AM';
    
    const [hours, minutes] = time24.split(':');
    const hour24 = parseInt(hours, 10);
    const hour12 = hour24 % 12 || 12;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    
    return `${hour12}:${minutes} ${ampm}`;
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

  const handleSave = () => {
    onUpdateHabit(habit.id, {
      title: editingHabit.title,
      frequency: editingHabit.frequency,
      notification_time: editingHabit.notificationTime,
      start_date: editingHabit.startDate.toISOString().split('T')[0]
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditingHabit({
      title: habit.title,
      frequency: habit.frequency,
      notificationTime: habit.notification_time?.substring(0, 5) || '09:00',
      startDate: new Date(habit.start_date || new Date())
    });
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <Card className="bg-white/90 backdrop-blur-sm border border-gray-200 rounded-xl shadow-md">
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-800">Edit Habit</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="text-gray-500 hover:text-gray-700 h-6 w-6 p-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="space-y-4">
            {/* Habit Title */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Habit Title</label>
              <input
                type="text"
                value={editingHabit.title}
                onChange={(e) => setEditingHabit(prev => ({ ...prev, title: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-sm"
                placeholder="Enter habit title"
              />
            </div>

            {/* Three main options: Frequency, Start Date, and Time */}
            <div className="grid grid-cols-1 gap-4">
              {/* Frequency */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Frequency</label>
                <Select 
                  value={editingHabit.frequency} 
                  onValueChange={(value) => setEditingHabit(prev => ({ ...prev, frequency: value as any }))}
                >
                  <SelectTrigger className="w-full h-10 bg-white border-gray-300 rounded-lg text-sm">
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

              {/* Start Date */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Start Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full h-10 bg-white border-gray-300 rounded-lg justify-start text-left font-normal text-sm",
                        !editingHabit.startDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {editingHabit.startDate ? format(editingHabit.startDate, "MMM d, yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={editingHabit.startDate}
                      onSelect={(date) => date && setEditingHabit(prev => ({ ...prev, startDate: date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Notification Time */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Notification Time</label>
                <Select 
                  value={convertTo12Hour(editingHabit.notificationTime)} 
                  onValueChange={(value) => {
                    const time24 = convertTo24Hour(value);
                    setEditingHabit(prev => ({ ...prev, notificationTime: time24 }));
                  }}
                >
                  <SelectTrigger className="w-full h-10 bg-white border-gray-300 rounded-lg text-sm">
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
          </div>

          <div className="flex gap-3 pt-2">
            <Button 
              onClick={handleSave} 
              className="flex-1 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-sm py-2 h-10"
            >
              Save Changes
            </Button>
            <Button 
              variant="outline" 
              onClick={handleCancel} 
              className="flex-1 border-gray-300 rounded-lg text-sm py-2 h-10"
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(
      "bg-white/90 backdrop-blur-sm border rounded-xl shadow-md hover:shadow-lg transition-all",
      isCompleted ? "border-green-200 bg-green-50/50" : "border-gray-200"
    )}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleCompletion(habit.id)}
            disabled={isCompleting}
            className={cn(
              "w-7 h-7 p-0 rounded-full transition-all flex-shrink-0",
              isCompleted 
                ? "text-green-600 hover:text-green-700 hover:bg-green-100" 
                : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            )}
          >
            {isCompleting ? (
              <div className="w-4 h-4 border-2 border-gray-300 rounded-full animate-spin border-t-violet-500" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Circle className="w-4 h-4" />
            )}
          </Button>

          <div className="flex-1 min-w-0">
            <h3 className={cn(
              "font-medium text-gray-800 leading-relaxed break-words text-sm",
              isCompleted && "line-through text-gray-500"
            )}>
              {habit.title}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-gray-500">
                {convertTo12Hour(habit.notification_time?.substring(0, 5) || '09:00')}
              </span>
              <span className="text-xs text-gray-400">•</span>
              <span className="text-xs text-gray-500">
                Started {format(new Date(habit.start_date), "MMM d")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {streakCount > 0 && (
              <div className="flex items-center gap-1 bg-orange-100 px-2 py-1 rounded-full">
                <Flame className="w-3 h-3 text-orange-500" />
                <span className="text-xs font-medium text-orange-700">{streakCount}</span>
              </div>
            )}
            
            <Badge 
              variant="secondary" 
              className="bg-violet-100 text-violet-700 border-violet-200 capitalize px-2 py-0.5 rounded-full text-xs font-medium"
            >
              {habit.frequency}
            </Badge>

            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="w-6 h-6 p-0 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <Settings className="w-3 h-3" />
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDeleteHabit(habit.id)}
                className="w-6 h-6 p-0 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full"
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HabitCard;
