
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Clock, Calendar, Trash2, Settings } from 'lucide-react';
import { Habit } from './types';
import { formatTime12Hour, generateTimeOptions, formatDueDate } from './utils';

interface HabitCardProps {
  habit: Habit;
  isCompleted: boolean;
  isCompleting: boolean;
  streakCount: number;
  onToggleCompletion: (habitId: string) => void;
  onUpdateHabit: (habitId: string, updates: Partial<Habit>) => void;
  onDeleteHabit: (habitId: string) => void;
}

const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  isCompleted,
  isCompleting,
  streakCount,
  onToggleCompletion,
  onUpdateHabit,
  onDeleteHabit
}) => {
  const [editingHabit, setEditingHabit] = useState(false);

  return (
    <Card className={`bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden transition-all duration-300 ${
      isCompleting ? 'scale-105 shadow-xl' : ''
    }`}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4 flex-1">
            <div className="relative">
              <Checkbox
                checked={isCompleted}
                onCheckedChange={() => onToggleCompletion(habit.id)}
                className={`mt-1 transition-all duration-300 ${
                  isCompleting ? 'scale-110' : ''
                }`}
                disabled={isCompleting}
              />
              {isCompleting && (
                <div className="absolute -inset-2 bg-green-200 rounded-full animate-ping opacity-75"></div>
              )}
            </div>
            
            <div className="flex-1 space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <h4 className="font-medium text-gray-800 leading-tight">{habit.title}</h4>
                  {habit.generation_count && habit.generation_count > 1 && (
                    <span className="text-xs text-blue-600 font-medium">
                      Generation {habit.generation_count}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full whitespace-nowrap">
                    🔥 {streakCount} day streak
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingHabit(!editingHabit)}
                    className="p-1 h-8 w-8 flex-shrink-0"
                  >
                    <Settings size={14} />
                  </Button>
                </div>
              </div>
              
              {habit.description && (
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{habit.description}</p>
              )}
              
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <div className="flex items-center gap-1">
                  <Calendar size={12} />
                  <span>{habit.frequency}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock size={12} />
                  <span>{formatTime12Hour(habit.notification_time.slice(0, -3))}</span>
                </div>
                <div className="flex items-center gap-1 text-blue-600 font-medium">
                  <span>Due: {formatDueDate(habit.next_due_date)}</span>
                </div>
              </div>

              {editingHabit && (
                <div className="mt-4 p-4 bg-gray-50 rounded-xl space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Frequency</Label>
                      <Select 
                        value={habit.frequency} 
                        onValueChange={(value) => onUpdateHabit(habit.id, { frequency: value })}
                      >
                        <SelectTrigger className="bg-white border-gray-200 rounded-xl">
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

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Notification Time</Label>
                      <Select 
                        value={formatTime12Hour(habit.notification_time.slice(0, -3))} 
                        onValueChange={(value) => onUpdateHabit(habit.id, { notification_time: value })}
                      >
                        <SelectTrigger className="bg-white border-gray-200 rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {generateTimeOptions().map(time => (
                            <SelectItem key={time} value={time}>{time}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <div className="flex justify-between">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => onDeleteHabit(habit.id)}
                      className="bg-red-500 hover:bg-red-600 rounded-xl"
                    >
                      <Trash2 size={14} className="mr-1" />
                      Delete
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingHabit(false)}
                      className="rounded-xl"
                    >
                      Done
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HabitCard;
