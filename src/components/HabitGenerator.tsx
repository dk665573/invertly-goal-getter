import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Clock, CalendarIcon, Loader2, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";

interface HabitGeneratorProps {
  successes: string[];
  onComplete: () => void;
  onSaveAttempt?: () => boolean;
  testMode?: boolean;
}

interface GeneratedHabit {
  title: string;
  selected: boolean;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  notificationTime: string;
  startDate: Date;
}

const HabitGenerator = ({ successes, onComplete, onSaveAttempt, testMode = false }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<GeneratedHabit[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const getCurrentTimeRoundedUp = () => {
    const now = new Date();
    const nextHour = new Date(now);
    nextHour.setHours(now.getHours() + 1, 0, 0, 0);
    
    let hours = nextHour.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    
    return `${hours.toString()}:00 ${ampm}`;
  };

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

  useEffect(() => {
    if (successes.length > 0) {
      generateHabitsFromSuccesses();
    }
  }, [successes]);

  const generateHabitsFromSuccesses = async () => {
    setIsGenerating(true);
    const allHabits: GeneratedHabit[] = [];

    try {
      for (const success of successes.filter(s => s.trim() !== '')) {
        if (testMode) {
          const testHabits = [
            {
              title: `Daily: ${success.substring(0, 50)}${success.length > 50 ? '...' : ''}`,
              selected: true,
              frequency: 'daily' as const,
              notificationTime: getCurrentTimeRoundedUp(),
              startDate: new Date()
            }
          ];
          allHabits.push(...testHabits);
        } else {
          try {
            const response = await fetch('https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/generate-habits', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoZmJjZnJrZGZqa2FlbmVlYnlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA1NDU4MDQsImV4cCI6MjA2NjEyMTgwNH0.YqcCVARFFB5ojgAmifRbHPJWiZyll0RvgIUJ4SuzLf4'}`,
              },
              body: JSON.stringify({ successItem: success }),
            });

            if (response.ok) {
              const data = await response.json();
              
              const generatedHabits = data.habits?.map((habit: any) => ({
                title: habit.title,
                selected: true,
                frequency: habit.frequency || 'daily',
                notificationTime: getCurrentTimeRoundedUp(),
                startDate: new Date()
              })) || [];
              
              allHabits.push(...generatedHabits);
            } else {
              allHabits.push({
                title: success.length > 60 ? `${success.substring(0, 60)}...` : success,
                selected: true,
                frequency: 'daily',
                notificationTime: getCurrentTimeRoundedUp(),
                startDate: new Date()
              });
            }
          } catch (error) {
            allHabits.push({
              title: success.length > 60 ? `${success.substring(0, 60)}...` : success,
              selected: true,
              frequency: 'daily',
              notificationTime: getCurrentTimeRoundedUp(),
              startDate: new Date()
            });
          }
        }
      }
    } catch (error) {
      console.error('Error generating habits:', error);
    } finally {
      setHabits(allHabits);
      setIsGenerating(false);
    }
  };

  const updateHabit = (index: number, field: keyof GeneratedHabit, value: any) => {
    setHabits(prev => prev.map((habit, i) => 
      i === index ? { ...habit, [field]: value } : habit
    ));
  };

  const saveHabits = async () => {
    const selectedHabits = habits.filter(habit => habit.selected);
    
    if (selectedHabits.length === 0) {
      return;
    }

    setIsSaving(true);
    
    try {
      if (testMode) {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (session?.user) {
          const habitsToInsert = selectedHabits.map(habit => ({
            user_id: session.user.id,
            title: habit.title,
            description: habit.title,
            frequency: habit.frequency,
            notification_time: convertTo24Hour(habit.notificationTime) + ':00',
            start_date: habit.startDate.toISOString().split('T')[0],
            is_active: true
          }));

          const { data, error } = await supabase
            .from('habits')
            .insert(habitsToInsert)
            .select();

          if (error) {
            console.error('Error saving habits in test mode:', error);
          }
        }
        
        onComplete();
        return;
      }

      if (onSaveAttempt && !onSaveAttempt()) {
        setIsSaving(false);
        return;
      }

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !session?.user) {
        console.error('Authentication required');
        alert('Please sign in to save habits');
        setIsSaving(false);
        return;
      }

      const habitsToInsert = selectedHabits.map(habit => ({
        user_id: session.user.id,
        title: habit.title,
        description: habit.title,
        frequency: habit.frequency,
        notification_time: convertTo24Hour(habit.notificationTime) + ':00',
        start_date: habit.startDate.toISOString().split('T')[0],
        is_active: true
      }));

      const { data, error } = await supabase
        .from('habits')
        .insert(habitsToInsert)
        .select();

      if (error) {
        console.error('Error saving habits:', error);
        alert('Error saving habits. Please try again.');
        setIsSaving(false);
        return;
      }

      onComplete();
    } catch (error) {
      console.error('Error saving habits:', error);
      alert('Error saving habits. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isGenerating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
        <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">
          <div className="relative overflow-hidden bg-white/90 backdrop-blur-sm rounded-3xl border-0 shadow-2xl p-8">
            <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 to-emerald-500/5"></div>
            <div className="relative flex items-start gap-6">
              <div className="w-16 h-16 bg-gradient-to-br from-green-100 to-emerald-200 rounded-3xl flex items-center justify-center flex-shrink-0">
                <Sparkles className="text-green-600 text-xl" size={24} />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-green-900 mb-3">Building your habit plan</h3>
                <p className="text-green-800 leading-relaxed">
                  Creating personalized daily habits from your success actions using AI
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center py-20">
            <div className="text-center space-y-6">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-green-200 rounded-full animate-spin border-t-green-500 mx-auto"></div>
                <div className="absolute inset-0 w-16 h-16 border-4 border-transparent rounded-full animate-ping border-t-green-300 mx-auto"></div>
              </div>
              <div className="space-y-3">
                <h3 className="text-2xl font-bold text-gray-900">Generating personalized habits...</h3>
                <p className="text-gray-600 max-w-md">
                  Creating actionable daily practices tailored to your success strategies
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">
        <div className="relative overflow-hidden bg-white/90 backdrop-blur-sm rounded-3xl border-0 shadow-2xl p-8">
          <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 to-emerald-500/5"></div>
          <div className="relative flex items-start gap-6">
            <div className="w-16 h-16 bg-gradient-to-br from-green-100 to-emerald-200 rounded-3xl flex items-center justify-center flex-shrink-0">
              <Sparkles className="text-green-600 text-xl" size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-green-900 mb-3">Your personalized habits</h3>
              <p className="text-green-800 leading-relaxed">
                Select and customize the habits you'd like to track. Set your preferred schedule and timing.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {habits.map((habit, index) => (
            <Card key={index} className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl hover:shadow-2xl transition-all duration-300 group overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 to-emerald-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              
              <CardContent className="p-8 relative">
                <div className="flex items-start gap-6">
                  <div className="relative flex-shrink-0 mt-1">
                    <Checkbox
                      checked={habit.selected}
                      onCheckedChange={(checked) => updateHabit(index, 'selected', checked)}
                      className="scale-125 border-2 border-green-300 data-[state=checked]:bg-green-500 data-[state=checked]:border-green-500"
                    />
                  </div>
                  
                  <div className="flex-1 space-y-6 min-w-0">
                    <div>
                      <p className="text-lg font-semibold text-gray-800 leading-relaxed break-words">
                        {habit.title}
                      </p>
                    </div>

                    {habit.selected && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-gray-100/50">
                        <div className="space-y-2">
                          <label className="text-sm font-medium text-gray-700">Frequency</label>
                          <Select value={habit.frequency} onValueChange={(value) => updateHabit(index, 'frequency', value)}>
                            <SelectTrigger className="h-12 bg-white/80 border-gray-200 rounded-2xl shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl">
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="weekly">Weekly</SelectItem>
                              <SelectItem value="monthly">Monthly</SelectItem>
                              <SelectItem value="quarterly">Quarterly</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <label className="text-sm font-medium text-gray-700">Start Date</label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                className={cn(
                                  "h-12 bg-white/80 border-gray-200 rounded-2xl justify-start text-left font-normal w-full shadow-sm",
                                  !habit.startDate && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-3 h-4 w-4 flex-shrink-0" />
                                <span className="truncate">
                                  {habit.startDate ? format(habit.startDate, "MMM d, yyyy") : "Pick date"}
                                </span>
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0 rounded-2xl">
                              <Calendar
                                mode="single"
                                selected={habit.startDate}
                                onSelect={(date) => date && updateHabit(index, 'startDate', date)}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                        </div>

                        <div className="space-y-2">
                          <label className="text-sm font-medium text-gray-700">Reminder Time</label>
                          <Select value={habit.notificationTime} onValueChange={(value) => updateHabit(index, 'notificationTime', value)}>
                            <SelectTrigger className="h-12 bg-white/80 border-gray-200 rounded-2xl shadow-sm">
                              <Clock className="mr-3 h-4 w-4 flex-shrink-0" />
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-48 rounded-2xl">
                              {generateTimeOptions().map(time => (
                                <SelectItem key={time} value={time}>{time}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Button 
          onClick={saveHabits}
          disabled={isSaving || !habits.some(h => h.selected)}
          className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-3xl py-8 h-auto shadow-2xl transition-all transform hover:scale-[1.02] text-lg font-semibold"
        >
          {isSaving ? (
            <>
              <Loader2 className="mr-3 h-5 w-5 animate-spin" />
              Saving Your Habits...
            </>
          ) : (
            <>
              <Sparkles className="mr-3 h-5 w-5" />
              Save {habits.filter(h => h.selected).length} Habits & Start Tracking
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default HabitGenerator;
