
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Clock, CalendarIcon, Loader2, Target, Sparkles, CheckCircle2, Plus, X } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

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
  isCustom?: boolean;
}

const HabitGenerator = ({ successes, onComplete, onSaveAttempt, testMode = false }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<GeneratedHabit[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customHabit, setCustomHabit] = useState({
    title: '',
    frequency: 'daily' as const,
    notificationTime: getCurrentTimeRoundedUp(),
    startDate: new Date()
  });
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

  const addCustomHabit = () => {
    if (!customHabit.title.trim()) {
      toast({
        title: "Error",
        description: "Please enter a habit title",
        variant: "destructive",
      });
      return;
    }
    
    const newHabit: GeneratedHabit = {
      title: customHabit.title,
      selected: true,
      frequency: customHabit.frequency,
      notificationTime: customHabit.notificationTime,
      startDate: customHabit.startDate,
      isCustom: true
    };
    
    setHabits(prev => [...prev, newHabit]);
    setCustomHabit({
      title: '',
      frequency: 'daily',
      notificationTime: getCurrentTimeRoundedUp(),
      startDate: new Date()
    });
    setShowCustomForm(false);
    
    toast({
      title: "Custom habit added!",
      description: "You can now customize and save it.",
    });
  };

  const removeHabit = (index: number) => {
    setHabits(prev => prev.filter((_, i) => i !== index));
  };

  useEffect(() => {
    if (successes.length > 0) {
      generateHabitsFromSuccesses();
    } else {
      setHabits([]);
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
                'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoZmJjZnJrZGZqa2FlbmVlYnlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA1NDU4MDQsImV4cCI6MjA2NjEyMTgwNH0.YqcCVARFFB5ojgAmifRbHPJWiZyll0RvgIUJ4SuzLf4`,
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
      toast({
        title: "No habits selected",
        description: "Please select at least one habit to save or add a custom habit.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    
    try {
      console.log('Starting habit save process...');
      
      if (testMode) {
        console.log('Test mode: simulating save success');
        await new Promise(resolve => setTimeout(resolve, 1000));
        toast({
          title: "Habits saved!",
          description: `Successfully saved ${selectedHabits.length} habits.`,
        });
        onComplete();
        return;
      }

      // Check if we need authentication
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        console.log('No authenticated user, calling onSaveAttempt');
        if (onSaveAttempt && !onSaveAttempt()) {
          setIsSaving(false);
          return;
        }
        
        // Wait a bit for potential authentication
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Re-check session
        const { data: { session: newSession } } = await supabase.auth.getSession();
        if (!newSession?.user) {
          console.error('Still no authenticated user after onSaveAttempt');
          toast({
            title: "Authentication required",
            description: "Please sign in to save your habits.",
            variant: "destructive",
          });
          setIsSaving(false);
          return;
        }
      }

      // Get the current user session
      const currentSession = session || (await supabase.auth.getSession()).data.session;
      if (!currentSession?.user) {
        console.error('No user session available');
        toast({
          title: "Authentication error",
          description: "Unable to verify user session.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      const habitsToInsert = selectedHabits.map(habit => ({
        user_id: currentSession.user.id,
        title: habit.title,
        description: habit.title,
        frequency: habit.frequency,
        notification_time: convertTo24Hour(habit.notificationTime) + ':00',
        start_date: habit.startDate.toISOString().split('T')[0],
        next_due_date: habit.startDate.toISOString().split('T')[0],
        is_active: true
      }));

      console.log('Inserting habits to database:', habitsToInsert);

      const { data, error } = await supabase
        .from('habits')
        .insert(habitsToInsert)
        .select();

      if (error) {
        console.error('Database error saving habits:', error);
        toast({
          title: "Save failed",
          description: `Database error: ${error.message}`,
          variant: "destructive",
        });
        return;
      }

      console.log('Habits saved successfully:', data);
      toast({
        title: "Habits saved!",
        description: `Successfully saved ${selectedHabits.length} habits.`,
      });
      onComplete();
    } catch (error) {
      console.error('Error saving habits:', error);
      toast({
        title: "Save failed",
        description: "Failed to save habits. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isGenerating) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
          <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-emerald-900/20 dark:to-green-900/20 border-b border-gray-100 dark:border-gray-700/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  Building Your Habits
                </CardTitle>
                <p className="text-gray-600 dark:text-gray-300 mt-1">
                  Creating personalized daily habits from your ways to succeed
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex items-center justify-center py-16">
            <div className="text-center space-y-6">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-green-200 rounded-full animate-spin border-t-green-500 mx-auto"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Target className="w-6 h-6 text-green-500" />
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Generating personalized habits...</h3>
                <p className="text-gray-600 dark:text-gray-300">Creating actionable daily practices for your success</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
        <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-emerald-900/20 dark:to-green-900/20 border-b border-gray-100 dark:border-gray-700/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Your Personalized Habits
              </CardTitle>
              <p className="text-gray-600 dark:text-gray-300 mt-1">
                Select habits to track daily
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>

      {habits.length === 0 && !showCustomForm && (
        <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
          <CardContent className="p-12 text-center">
            <div className="w-12 h-12 bg-gradient-to-br from-violet-100 to-purple-200 dark:from-violet-900/30 dark:to-purple-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Target className="text-xl text-violet-600 dark:text-violet-400" />
            </div>
            <h3 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100">No habits generated</h3>
            <p className="mb-6 text-gray-600 dark:text-gray-300">Start by creating your own habit to track your progress</p>
            <Button
              onClick={() => setShowCustomForm(true)}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl px-6 py-3"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Habit
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {habits.map((habit, index) => (
          <Card key={index} className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg hover:shadow-xl transition-all">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <Checkbox
                  checked={habit.selected}
                  onCheckedChange={(checked) => updateHabit(index, 'selected', checked)}
                  className="mt-1 flex-shrink-0"
                />
                
                <div className="flex-1 space-y-4 min-w-0">
                  <div className="flex items-start justify-between">
                    <p className="text-base font-medium leading-relaxed break-words flex-1 text-gray-900 dark:text-gray-100">
                      {habit.title}
                    </p>
                    {habit.isCustom && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeHabit(index)}
                        className="text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 ml-2"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>

                  {habit.selected && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                      <div>
                        <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">
                          Frequency
                        </label>
                        <Select value={habit.frequency} onValueChange={(value) => updateHabit(index, 'frequency', value)}>
                          <SelectTrigger className="h-11 bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 rounded-xl shadow-sm text-gray-900 dark:text-gray-100">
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
                        <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">
                          Start Date
                        </label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "h-11 bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 rounded-xl justify-start text-left font-normal w-full shadow-sm text-gray-900 dark:text-gray-100",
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
                        <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">
                          Time
                        </label>
                        <Select value={habit.notificationTime} onValueChange={(value) => updateHabit(index, 'notificationTime', value)}>
                          <SelectTrigger className="h-11 bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 rounded-xl shadow-sm text-gray-900 dark:text-gray-100">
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

      {/* Custom habit form */}
      {showCustomForm && (
        <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Create Your Own Habit</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCustomForm(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">Habit Title</label>
                <Input
                  value={customHabit.title}
                  onChange={(e) => setCustomHabit(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter habit title"
                  className="rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">Frequency</label>
                  <Select 
                    value={customHabit.frequency} 
                    onValueChange={(value) => setCustomHabit(prev => ({ ...prev, frequency: value as any }))}
                  >
                    <SelectTrigger className="h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl text-gray-900 dark:text-gray-100">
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
                  <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">Start Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl justify-start text-left font-normal w-full text-gray-900 dark:text-gray-100",
                          !customHabit.startDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {customHabit.startDate ? format(customHabit.startDate, "MMM d, yyyy") : "Pick date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={customHabit.startDate}
                        onSelect={(date) => date && setCustomHabit(prev => ({ ...prev, startDate: date }))}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block text-gray-700 dark:text-gray-300">Time</label>
                  <Select 
                    value={customHabit.notificationTime} 
                    onValueChange={(value) => setCustomHabit(prev => ({ ...prev, notificationTime: value }))}
                  >
                    <SelectTrigger className="h-10 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-xl text-gray-900 dark:text-gray-100">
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
              <Button onClick={addCustomHabit} className="flex-1 bg-green-600 hover:bg-green-700 text-white rounded-xl">
                Add Habit
              </Button>
              <Button variant="outline" onClick={() => setShowCustomForm(false)} className="flex-1 border-gray-300 dark:border-gray-600 rounded-xl text-gray-900 dark:text-gray-100">
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action buttons - custom habit button moved above save */}
      {(habits.length > 0) && (
        <div className="space-y-4">
          {!showCustomForm && (
            <Button
              onClick={() => setShowCustomForm(true)}
              variant="outline"
              className="w-full border-gray-300 dark:border-gray-600 rounded-xl py-3 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Another Habit
            </Button>
          )}
          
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
      )}
    </div>
  );

  async function saveHabits() {
    const selectedHabits = habits.filter(habit => habit.selected);
    
    if (selectedHabits.length === 0) {
      toast({
        title: "No habits selected",
        description: "Please select at least one habit to save or add a custom habit.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    
    try {
      console.log('Starting habit save process...');
      
      if (testMode) {
        console.log('Test mode: simulating save success');
        await new Promise(resolve =>setTimeout(resolve, 1000));
        toast({
          title: "Habits saved!",
          description: `Successfully saved ${selectedHabits.length} habits.`,
        });
        onComplete();
        return;
      }

      // Check if we need authentication
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        console.log('No authenticated user, calling onSaveAttempt');
        if (onSaveAttempt && !onSaveAttempt()) {
          setIsSaving(false);
          return;
        }
        
        // Wait a bit for potential authentication
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Re-check session
        const { data: { session: newSession } } = await supabase.auth.getSession();
        if (!newSession?.user) {
          console.error('Still no authenticated user after onSaveAttempt');
          toast({
            title: "Authentication required",
            description: "Please sign in to save your habits.",
            variant: "destructive",
          });
          setIsSaving(false);
          return;
        }
      }

      // Get the current user session
      const currentSession = session || (await supabase.auth.getSession()).data.session;
      if (!currentSession?.user) {
        console.error('No user session available');
        toast({
          title: "Authentication error",
          description: "Unable to verify user session.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      const habitsToInsert = selectedHabits.map(habit => ({
        user_id: currentSession.user.id,
        title: habit.title,
        description: habit.title,
        frequency: habit.frequency,
        notification_time: convertTo24Hour(habit.notificationTime) + ':00',
        start_date: habit.startDate.toISOString().split('T')[0],
        next_due_date: habit.startDate.toISOString().split('T')[0],
        is_active: true
      }));

      console.log('Inserting habits to database:', habitsToInsert);

      const { data, error } = await supabase
        .from('habits')
        .insert(habitsToInsert)
        .select();

      if (error) {
        console.error('Database error saving habits:', error);
        toast({
          title: "Save failed",
          description: `Database error: ${error.message}`,
          variant: "destructive",
        });
        return;
      }

      console.log('Habits saved successfully:', data);
      toast({
        title: "Habits saved!",
        description: `Successfully saved ${selectedHabits.length} habits.`,
      });
      onComplete();
    } catch (error) {
      console.error('Error saving habits:', error);
      toast({
        title: "Save failed",
        description: "Failed to save habits. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }
};

export default HabitGenerator;
