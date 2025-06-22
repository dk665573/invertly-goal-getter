import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Clock, CalendarIcon, Loader2, Target, Sparkles, CheckCircle2 } from 'lucide-react';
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
      // Get current user session first
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('Session error:', sessionError);
        setIsSaving(false);
        return;
      }
      
      // In test mode, proceed even without auth for testing
      if (testMode && !session?.user) {
        console.log('Test mode: proceeding without authentication');
        onComplete();
        setIsSaving(false);
        return;
      }
      
      // For live mode, handle authentication properly
      if (!testMode && (!session?.user)) {
        console.log('No authenticated user, calling onSaveAttempt');
        if (onSaveAttempt && !onSaveAttempt()) {
          setIsSaving(false);
          return;
        }
        // If onSaveAttempt succeeded, try to get session again
        const { data: { session: newSession } } = await supabase.auth.getSession();
        if (!newSession?.user) {
          console.error('Still no authenticated user after onSaveAttempt');
          setIsSaving(false);
          return;
        }
      }

      // Now we should have a valid session, prepare habits for insertion
      const currentSession = await supabase.auth.getSession();
      if (!currentSession.data.session?.user) {
        console.error('No user session available for saving habits');
        setIsSaving(false);
        return;
      }

      const habitsToInsert = selectedHabits.map(habit => ({
        user_id: currentSession.data.session!.user.id,
        title: habit.title,
        description: habit.title,
        frequency: habit.frequency,
        notification_time: convertTo24Hour(habit.notificationTime) + ':00',
        start_date: habit.startDate.toISOString().split('T')[0],
        next_due_date: habit.startDate.toISOString().split('T')[0],
        is_active: true
      }));

      console.log('Saving habits:', habitsToInsert);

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

      console.log('Habits saved successfully:', data);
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
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
        <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">
          <Card className="bg-white/80 backdrop-blur-xl border-0 shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-100/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                    Building Your Habits
                  </CardTitle>
                  <p className="text-gray-600 mt-1">
                    Creating personalized daily habits from your success actions
                  </p>
                </div>
              </div>
            </CardHeader>
          </Card>

          <Card className="bg-white/80 backdrop-blur-xl border-0 shadow-xl rounded-3xl">
            <CardContent className="flex items-center justify-center py-16">
              <div className="text-center space-y-6">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-green-200 rounded-full animate-spin border-t-green-500 mx-auto"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Target className="w-6 h-6 text-green-500" />
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-semibold text-gray-900">Generating personalized habits...</h3>
                  <p className="text-gray-600">Creating actionable daily practices for your success</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">
        <Card className="bg-white/80 backdrop-blur-xl border-0 shadow-xl rounded-3xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-100/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                  Your Personalized Habits
                </CardTitle>
                <p className="text-gray-600 mt-1">
                  Select and customize the habits you'd like to track daily
                </p>
              </div>
            </div>
          </CardHeader>
        </Card>

        <div className="space-y-4">
          {habits.map((habit, index) => (
            <Card key={index} className="bg-white/80 backdrop-blur-xl border-0 shadow-lg rounded-3xl hover:shadow-xl transition-all">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <Checkbox
                    checked={habit.selected}
                    onCheckedChange={(checked) => updateHabit(index, 'selected', checked)}
                    className="mt-1 flex-shrink-0"
                  />
                  
                  <div className="flex-1 space-y-4 min-w-0">
                    <div className="pr-2">
                      <p className="text-base font-medium text-gray-800 leading-relaxed break-words">
                        {habit.title}
                      </p>
                    </div>

                    {habit.selected && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                        <div>
                          <Select value={habit.frequency} onValueChange={(value) => updateHabit(index, 'frequency', value)}>
                            <SelectTrigger className="h-11 bg-white border-gray-200 rounded-xl shadow-sm">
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
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                className={cn(
                                  "h-11 bg-white border-gray-200 rounded-xl justify-start text-left font-normal w-full shadow-sm",
                                  !habit.startDate && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4 flex-shrink-0" />
                                <span className="truncate">
                                  {habit.startDate ? format(habit.startDate, "MMM d, yyyy") : "Pick date"}
                                </span>
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                              <Calendar
                                mode="single"
                                selected={habit.startDate}
                                onSelect={(date) => date && updateHabit(index, 'startDate', date)}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                        </div>

                        <div>
                          <Select value={habit.notificationTime} onValueChange={(value) => updateHabit(index, 'notificationTime', value)}>
                            <SelectTrigger className="h-11 bg-white border-gray-200 rounded-xl shadow-sm">
                              <Clock className="mr-2 h-4 w-4 flex-shrink-0" />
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
          className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-2xl py-6 h-auto shadow-xl transition-all"
        >
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving Habits...
            </>
          ) : (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Save {habits.filter(h => h.selected).length} Habits
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default HabitGenerator;
