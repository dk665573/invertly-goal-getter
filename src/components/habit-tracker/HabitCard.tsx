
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
import { generateTimeOptions, convertTo24Hour, formatTime12Hour, parseLocalDate, formatLocalDate } from './utils';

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
    startDate: parseLocalDate(habit.start_date || new Date().toISOString().split('T')[0])
  });

  const handleEdit = () => {
    console.log('🔧 [HABIT CARD] Edit button clicked for habit:', habit);
    setEditingHabit({
      title: habit.title,
      frequency: habit.frequency,
      notificationTime: formatTime12Hour(habit.notification_time?.substring(0, 5)) || getCurrentTimeRoundedUp(),
      startDate: parseLocalDate(habit.start_date || new Date().toISOString().split('T')[0])
    });
    console.log('🔧 [HABIT CARD] Set editing habit to:', {
      title: habit.title,
      frequency: habit.frequency,
      notificationTime: formatTime12Hour(habit.notification_time?.substring(0, 5)) || getCurrentTimeRoundedUp(),
      startDate: parseLocalDate(habit.start_date || new Date().toISOString().split('T')[0])
    });
    setIsEditing(true);
    console.log('🔧 [HABIT CARD] Set isEditing to true');
  };

  const handleSave = async () => {
    console.log('💾 [HABIT CARD] Starting save process...');
    console.log('💾 [HABIT CARD] Original habit:', habit);
    console.log('💾 [HABIT CARD] Editing habit:', editingHabit);
    console.log('💾 [HABIT CARD] Original notification time:', habit.notification_time);
    console.log('💾 [HABIT CARD] New notification time (12hr):', editingHabit.notificationTime);
    
    const convertedTime = convertTo24Hour(editingHabit.notificationTime) + ':00';
    console.log('💾 [HABIT CARD] Converted to 24hr format:', convertedTime);
    
    const formattedDate = formatLocalDate(editingHabit.startDate);
    console.log('💾 [HABIT CARD] Formatted date:', formattedDate);
    
    const updateData = {
      title: editingHabit.title,
      frequency: editingHabit.frequency,
      notification_time: convertedTime,
      start_date: formattedDate
    };
    
    console.log('💾 [HABIT CARD] Calling onUpdateHabit with:', updateData);
    
    console.log('💾 [HABIT CARD] About to call onUpdateHabit with:', updateData);
    console.log('💾 [HABIT CARD] onUpdateHabit function is:', typeof onUpdateHabit, onUpdateHabit);
    
    // Update the habit
    onUpdateHabit(habit.id, updateData);
    
    console.log('💾 [HABIT CARD] Save completed, setting editing to false');
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  if (isEditing) {
    console.log('🎭 RENDERING EDIT MODE for habit:', habit.title);
    return (
      <Card className="bg-card backdrop-blur-sm border-border rounded-xl shadow-md">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="!text-sm !font-semibold text-card-foreground">Edit Habit</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="text-muted-foreground hover:text-foreground h-8 w-8 p-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="!text-sm !font-medium text-foreground mb-1 block">Habit Title</label>
              <Input
                value={editingHabit.title}
                onChange={(e) => setEditingHabit(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter habit title"
                className="!text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="!text-sm !font-medium text-foreground mb-1 block">Frequency</label>
                <Select 
                  value={editingHabit.frequency} 
                  onValueChange={(value) => setEditingHabit(prev => ({ ...prev, frequency: value as any }))}
                >
                  <SelectTrigger className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border [&_[data-radix-collection-item]]:!min-h-[32px] [&_[data-radix-collection-item]]:!py-1 [&_[data-radix-collection-item]]:!leading-tight">
                    <SelectItem value="daily" className="!text-sm">Daily</SelectItem>
                    <SelectItem value="weekly" className="!text-sm">Weekly</SelectItem>
                    <SelectItem value="monthly" className="!text-sm">Monthly</SelectItem>
                    <SelectItem value="quarterly" className="!text-sm">Quarterly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="!text-sm !font-medium text-foreground mb-1 block">Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal text-sm",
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
                      onSelect={(date) => {
                        if (date) {
                          console.log('🗓️ Date selected from calendar:', date);
                          console.log('🗓️ Calendar date toString:', date.toString());
                          console.log('🗓️ Calendar date getDate():', date.getDate());
                          console.log('🗓️ Calendar date getMonth():', date.getMonth());
                          console.log('🗓️ Calendar date getFullYear():', date.getFullYear());
                          setEditingHabit(prev => ({ ...prev, startDate: date }));
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div>
                <label className="!text-sm !font-medium text-foreground mb-1 block">Notification Time</label>
                <Select 
                  value={editingHabit.notificationTime} 
                  onValueChange={(value) => setEditingHabit(prev => ({ ...prev, notificationTime: value }))}
                >
                  <SelectTrigger className="text-sm">
                    <Clock className="mr-2 h-4 w-4" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-48 bg-popover border-border [&_[data-radix-collection-item]]:!min-h-[32px] [&_[data-radix-collection-item]]:!py-1 [&_[data-radix-collection-item]]:!leading-tight">
                    {generateTimeOptions().map(time => (
                      <SelectItem key={time} value={time} className="!text-sm">{time}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button 
              onClick={() => {
                console.log('⚡ SAVE BUTTON CLICKED - RAW CLICK DETECTED');
                console.log('⚡ Current editingHabit state:', editingHabit);
                console.log('⚡ About to call handleSave');
                try {
                  handleSave();
                  console.log('⚡ handleSave completed successfully');
                } catch (error) {
                  console.error('⚡ ERROR in handleSave:', error);
                }
              }} 
              className="flex-1 !bg-primary !text-primary-foreground hover:!bg-primary/90 !min-h-[36px]"
              style={{ minHeight: '36px !important' }}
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
    <div className={cn(
      "border-b border-border py-3 hover:bg-muted transition-all",
      isCompleted && "bg-green-50/30"
    )}>
      <div className="px-4 space-y-2">
        {/* Top row with icons */}
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-2">
             {streakCount > 0 && (
               <div className="flex items-center gap-1 bg-orange-100 dark:bg-orange-900/30 px-2 py-1 rounded-full">
                 <Flame className="w-3 h-3 text-orange-500" />
                 <span className="text-xs font-medium text-orange-700 dark:text-orange-200">{streakCount}</span>
               </div>
             )}
          </div>
          
          <div className="flex gap-1">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => {
                console.log('⚡ SETTINGS BUTTON CLICKED - RAW CLICK DETECTED');
                console.log('⚡ About to call handleEdit');
                try {
                  handleEdit();
                  console.log('⚡ handleEdit completed successfully');
                } catch (error) {
                  console.error('⚡ ERROR in handleEdit:', error);
                }
              }}
              className="w-7 h-7 p-0 text-muted-foreground hover:text-foreground hover:bg-muted rounded"
            >
              <Settings className="w-4 h-4" />
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDeleteHabit(habit.id)}
              className="w-7 h-7 p-0 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Main content row */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleCompletion(habit.id)}
            disabled={isCompleting}
            className={cn(
              "w-6 h-6 p-0 rounded-full transition-all flex-shrink-0",
              isCompleted 
                ? "text-green-600 hover:text-green-700 hover:bg-green-100" 
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {isCompleting ? (
              <div className="w-4 h-4 border-2 border-border rounded-full animate-spin border-t-violet-500" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Circle className="w-4 h-4" />
            )}
          </Button>

          <div className="flex-1 min-w-0">
            <h3 className={cn(
              "font-medium text-foreground !text-base leading-relaxed text-justify",
              isCompleted && "line-through text-muted-foreground"
            )}>
              {habit.title}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
              <span>{formatTime12Hour(habit.notification_time?.substring(0, 5) || '09:00')}</span>
              <span className="text-muted-foreground">•</span>
              <span>{format(parseLocalDate(habit.start_date), "MMM d")}</span>
              <span className="text-muted-foreground">•</span>
              <Badge 
                variant="secondary" 
                className="bg-violet-600 dark:bg-violet-500 text-white dark:text-white border-violet-700 dark:border-violet-400 capitalize text-xs font-semibold"
              >
                {habit.frequency}
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HabitCard;
