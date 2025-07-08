
import React, { useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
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
import { generateTimeOptions, convertTo24Hour, formatTime12Hour } from './utils';

interface HabitCardProps {
  habit: Habit;
  isCompleted: boolean;
  isCompleting: boolean;
  streakCount: number;
  onToggleCompletion: (habitId: string) => void;
  onUpdateHabit: (habitId: string, updates: Partial<Habit>) => void;
  onDeleteHabit: (habitId: string) => void;
}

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
    notificationTime: formatTime12Hour(habit.notification_time?.substring(0, 5) || '09:00'),
    startDate: new Date(habit.start_date || new Date())
  });

  const handleEdit = () => {
    setEditingHabit({
      title: habit.title,
      frequency: habit.frequency,
      notificationTime: formatTime12Hour(habit.notification_time?.substring(0, 5)) || getCurrentTimeRoundedUp(),
      startDate: new Date(habit.start_date || new Date())
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    onUpdateHabit(habit.id, {
      title: editingHabit.title,
      frequency: editingHabit.frequency,
      notification_time: convertTo24Hour(editingHabit.notificationTime) + ':00',
      start_date: editingHabit.startDate.toISOString().split('T')[0]
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <Card className="bg-white/90 backdrop-blur-sm border border-gray-200 rounded-xl shadow-md">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800">Edit Habit</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="text-gray-500 hover:text-gray-700 h-8 w-8 p-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Habit Title</label>
              <Input
                value={editingHabit.title}
                onChange={(e) => setEditingHabit(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter habit title"
                className="text-base"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Frequency</label>
                <Select 
                  value={editingHabit.frequency} 
                  onValueChange={(value) => setEditingHabit(prev => ({ ...prev, frequency: value as any }))}
                >
                  <SelectTrigger className="text-base">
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
                <label className="text-sm font-medium text-gray-700 mb-1 block">Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal text-base",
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

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Notification Time</label>
                <Select 
                  value={editingHabit.notificationTime} 
                  onValueChange={(value) => setEditingHabit(prev => ({ ...prev, notificationTime: value }))}
                >
                  <SelectTrigger className="text-base">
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

          <div className="flex gap-3 pt-4">
            <Button 
              onClick={handleSave} 
              className="flex-1 bg-violet-600 hover:bg-violet-700 text-white"
            >
              Save Changes
            </Button>
            <Button 
              variant="outline" 
              onClick={handleCancel} 
              className="flex-1"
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
        <div className="flex items-start sm:items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleCompletion(habit.id)}
            disabled={isCompleting}
            className={cn(
              "w-8 h-8 sm:w-7 sm:h-7 p-0 rounded-full transition-all flex-shrink-0 mt-1 sm:mt-0",
              isCompleted 
                ? "text-green-600 hover:text-green-700 hover:bg-green-100" 
                : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            )}
          >
            {isCompleting ? (
              <div className="w-5 h-5 sm:w-4 sm:h-4 border-2 border-gray-300 rounded-full animate-spin border-t-violet-500" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-5 h-5 sm:w-4 sm:h-4" />
            ) : (
              <Circle className="w-5 h-5 sm:w-4 sm:h-4" />
            )}
          </Button>

          <div className="flex-1 min-w-0">
            <h3 className={cn(
              "font-medium text-gray-800 leading-relaxed break-words text-lg sm:text-base",
              isCompleted && "line-through text-gray-500"
            )}>
              {habit.title}
            </h3>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-2 sm:mt-1">
              <span className="text-base sm:text-xs text-gray-500">
                {formatTime12Hour(habit.notification_time?.substring(0, 5) || '09:00')}
              </span>
              <span className="hidden sm:inline text-xs text-gray-400">•</span>
              <span className="text-base sm:text-xs text-gray-500">
                {format(new Date(habit.start_date), "MMM d")}
              </span>
              <div className="sm:hidden mt-1">
                <Badge 
                  variant="secondary" 
                  className="bg-violet-100 text-violet-700 border-violet-200 capitalize px-2 py-1 rounded-full text-sm font-medium"
                >
                  {habit.frequency}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 flex-shrink-0">
            {streakCount > 0 && (
              <div className="flex items-center gap-1 bg-orange-100 px-2 py-1 rounded-full">
                <Flame className="w-4 h-4 sm:w-3 sm:h-3 text-orange-500" />
                <span className="text-sm sm:text-xs font-medium text-orange-700">{streakCount}</span>
              </div>
            )}
            
            <Badge 
              variant="secondary" 
              className="bg-violet-100 text-violet-700 border-violet-200 capitalize px-2 py-0.5 rounded-full text-xs font-medium hidden sm:inline-flex"
            >
              {habit.frequency}
            </Badge>

            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleEdit}
                className="w-9 h-9 sm:w-6 sm:h-6 p-0 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <Settings className="w-5 h-5 sm:w-3 sm:h-3" />
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDeleteHabit(habit.id)}
                className="w-9 h-9 sm:w-6 sm:h-6 p-0 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full"
              >
                <Trash2 className="w-5 h-5 sm:w-3 sm:h-3" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HabitCard;
