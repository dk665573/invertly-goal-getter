
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Clock, Lightbulb, Calendar as CalendarIcon, Loader2 } from 'lucide-react';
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
  description: string;
  selected: boolean;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  notificationTime: string;
  startDate: Date;
  successItemId?: string;
}

const HabitGenerator = ({ successes, onComplete, onSaveAttempt, testMode = false }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<GeneratedHabit[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Get current time rounded to next full hour in 12-hour format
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
              title: `Daily: ${success.substring(0, 30)}${success.length > 30 ? '...' : ''}`,
              description: `Practice this daily: ${success}`,
              selected: true,
              frequency: 'daily' as const,
              notificationTime: getCurrentTimeRoundedUp(),
              startDate: new Date()
            },
            {
              title: `Weekly review: ${success.substring(0, 25)}${success.length > 25 ? '...' : ''}`,
              description: `Weekly review of progress on: ${success}`,
              selected: true,
              frequency: 'weekly' as const,
              notificationTime: getCurrentTimeRoundedUp(),
              startDate: new Date()
            }
          ];
          allHabits.push(...testHabits);
        } else {
          try {
            console.log('Generating habits for success:', success);
            
            const response = await fetch('https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/generate-habits', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ successItem: success }),
            });

            console.log('Habits response status:', response.status);
            console.log('Habits response ok:', response.ok);

            if (response.ok) {
              const data = await response.json();
              console.log('Generated habits data:', data);
              
              const generatedHabits = data.habits?.map((habit: any) => ({
                title: habit.title,
                description: habit.description,
                selected: true,
                frequency: habit.frequency || 'daily',
                notificationTime: getCurrentTimeRoundedUp(),
                startDate: new Date()
              })) || [];
              
              allHabits.push(...generatedHabits);
            } else {
              const errorText = await response.text();
              console.error('Habits API error:', errorText);
              // Fallback habit if API fails
              allHabits.push({
                title: success.length > 40 ? `${success.substring(0, 40)}...` : success,
                description: success,
                selected: true,
                frequency: 'daily',
                notificationTime: getCurrentTimeRoundedUp(),
                startDate: new Date()
              });
            }
          } catch (error) {
            console.error('Error generating habits for success item:', error);
            // Fallback habit
            allHabits.push({
              title: success.length > 40 ? `${success.substring(0, 40)}...` : success,
              description: success,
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
        console.log('Test mode: Attempting to save habits to database', selectedHabits);
        
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (session?.user) {
          const habitsToInsert = selectedHabits.map(habit => ({
            user_id: session.user.id,
            title: habit.title,
            description: habit.description,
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
          } else {
            console.log('Test mode: Habits saved successfully:', data);
          }
        } else {
          console.log('Test mode: No user session, completing without saving to database');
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
        description: habit.description,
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
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <Loader2 size={32} className="animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-gray-600">Generating personalized habits...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-2xl border border-blue-100">
        <div className="flex items-center gap-2 mb-2">
          <Lightbulb className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-gray-800">AI-Generated Habits</h3>
          {testMode && (
            <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full">TEST MODE</span>
          )}
        </div>
        <p className="text-sm text-gray-600">
          Specific habits generated from your success actions using AI. Each habit is designed to help you achieve your goals.
        </p>
      </div>

      <div className="space-y-3">
        {habits.map((habit, index) => (
          <Card key={index} className="bg-white/90 backdrop-blur-sm border-0 shadow-md rounded-xl">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={habit.selected}
                  onCheckedChange={(checked) => updateHabit(index, 'selected', checked)}
                  className="mt-1 flex-shrink-0"
                />
                
                <div className="flex-1 space-y-3 min-w-0">
                  <div>
                    <h4 className="font-medium text-gray-800 text-sm leading-tight break-words">{habit.title}</h4>
                    <p className="text-xs text-gray-600 mt-1 leading-relaxed whitespace-pre-wrap break-words">{habit.description}</p>
                  </div>

                  {habit.selected && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <Label className="text-xs text-gray-600 mb-1 block">Frequency</Label>
                        <Select value={habit.frequency} onValueChange={(value) => updateHabit(index, 'frequency', value)}>
                          <SelectTrigger className="h-8 text-xs bg-white/80">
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
                        <Label className="text-xs text-gray-600 mb-1 block">Start Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "h-8 text-xs bg-white/80 justify-start text-left font-normal w-full",
                                !habit.startDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-1 h-3 w-3 flex-shrink-0" />
                              <span className="truncate">
                                {habit.startDate ? format(habit.startDate, "MMM d") : "Pick date"}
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
                        <Label className="text-xs text-gray-600 mb-1 block flex items-center gap-1">
                          <Clock size={12} />
                          Time
                        </Label>
                        <Select value={habit.notificationTime} onValueChange={(value) => updateHabit(index, 'notificationTime', value)}>
                          <SelectTrigger className="h-8 text-xs bg-white/80">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-48">
                            {generateTimeOptions().map(time => (
                              <SelectItem key={time} value={time} className="text-xs">{time}</SelectItem>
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
        className="w-full bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-xl py-3 shadow-lg"
      >
        {isSaving ? 'Saving Habits...' : `Save ${habits.filter(h => h.selected).length} Habits`}
      </Button>
    </div>
  );
};

export default HabitGenerator;
