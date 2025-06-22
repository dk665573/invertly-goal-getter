
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Clock, Calendar, Trash2, Settings, Flame } from 'lucide-react';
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
    <Card className={`group relative overflow-hidden border-0 transition-all duration-300 hover:scale-[1.01] ${
      isCompleted 
        ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 shadow-lg shadow-emerald-500/10' 
        : 'bg-gradient-to-r from-violet-50 via-purple-50 to-indigo-50 shadow-lg shadow-violet-500/10'
    } ${isCompleting ? 'scale-[1.02] shadow-xl' : ''}`}>
      
      {/* Decorative gradient overlay */}
      <div className={`absolute inset-0 opacity-5 ${
        isCompleted 
          ? 'bg-gradient-to-br from-emerald-400 to-teal-500' 
          : 'bg-gradient-to-br from-violet-400 to-purple-500'
      }`} />
      
      <CardContent className="relative p-5">
        <div className="flex items-start gap-4">
          <div className="relative flex-shrink-0 mt-1">
            <Checkbox
              checked={isCompleted}
              onCheckedChange={() => onToggleCompletion(habit.id)}
              className={`transition-all duration-300 scale-110 ${
                isCompleted 
                  ? 'data-[state=checked]:bg-emerald-500 border-emerald-400' 
                  : 'border-violet-300 hover:border-violet-400'
              } ${isCompleting ? 'animate-pulse' : ''}`}
              disabled={isCompleting}
            />
            {isCompleting && (
              <div className="absolute -inset-3 bg-violet-200 rounded-full animate-ping opacity-60"></div>
            )}
          </div>
          
          <div className="flex-1 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <p className={`font-medium leading-relaxed transition-all ${
                  isCompleted 
                    ? 'text-emerald-800 line-through opacity-75' 
                    : 'text-slate-800'
                }`}>
                  {habit.title}
                </p>
                
                {habit.description && (
                  <p className={`text-sm mt-1 leading-relaxed transition-all ${
                    isCompleted 
                      ? 'text-emerald-600 opacity-60' 
                      : 'text-slate-600'
                  }`}>
                    {habit.description}
                  </p>
                )}
              </div>
              
              <div className="flex items-center gap-2 flex-shrink-0">
                {streakCount > 0 && (
                  <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                    isCompleted 
                      ? 'bg-emerald-100 text-emerald-700' 
                      : 'bg-orange-100 text-orange-700'
                  }`}>
                    <Flame size={11} />
                    <span>{streakCount}</span>
                  </div>
                )}
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingHabit(!editingHabit)}
                  className="p-1.5 h-7 w-7 opacity-60 hover:opacity-100 transition-opacity"
                >
                  <Settings size={12} />
                </Button>
              </div>
            </div>
            
            <div className="flex items-center gap-4 text-xs">
              <div className={`flex items-center gap-1 ${
                isCompleted ? 'text-emerald-600' : 'text-slate-500'
              }`}>
                <Calendar size={10} />
                <span>{habit.frequency}</span>
              </div>
              <div className={`flex items-center gap-1 ${
                isCompleted ? 'text-emerald-600' : 'text-slate-500'
              }`}>
                <Clock size={10} />
                <span>{formatTime12Hour(habit.notification_time.slice(0, -3))}</span>
              </div>
              <div className={`flex items-center gap-1 font-medium ${
                isCompleted ? 'text-emerald-700' : 'text-violet-700'
              }`}>
                <span>{formatDueDate(habit.next_due_date)}</span>
              </div>
            </div>

            {editingHabit && (
              <div className="mt-4 p-4 bg-white/60 backdrop-blur-sm rounded-xl border border-white/40 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium text-slate-700">Frequency</Label>
                    <Select 
                      value={habit.frequency} 
                      onValueChange={(value) => onUpdateHabit(habit.id, { frequency: value })}
                    >
                      <SelectTrigger className="bg-white/80 border-slate-200 rounded-lg text-sm">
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
                    <Label className="text-xs font-medium text-slate-700">Time</Label>
                    <Select 
                      value={formatTime12Hour(habit.notification_time.slice(0, -3))} 
                      onValueChange={(value) => onUpdateHabit(habit.id, { notification_time: value })}
                    >
                      <SelectTrigger className="bg-white/80 border-slate-200 rounded-lg text-sm">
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
                
                <div className="flex justify-between pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteHabit(habit.id)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg px-3"
                  >
                    <Trash2 size={12} className="mr-1" />
                    Delete
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingHabit(false)}
                    className="bg-violet-100 text-violet-700 hover:bg-violet-200 rounded-lg px-3"
                  >
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HabitCard;
