
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Clock, Calendar, Trash2, Settings } from 'lucide-react';
import { toast } from "@/components/ui/use-toast";

interface Habit {
  id: string;
  title: string;
  description: string;
  frequency: string;
  notification_time: string;
  is_active: boolean;
  created_at: string;
  next_due_date: string;
  generation_count: number;
  parent_habit_id: string | null;
}

interface HabitCompletion {
  id: string;
  habit_id: string;
  completed_at: string;
}

const HabitTracker = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [editingHabit, setEditingHabit] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [completingHabit, setCompletingHabit] = useState<string | null>(null);

  useEffect(() => {
    loadHabits();
    loadCompletions();
  }, []);

  const formatTime12Hour = (time24: string) => {
    const [hours, minutes] = time24.split(':');
    const hour24 = parseInt(hours, 10);
    const hour12 = hour24 % 12 || 12;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12.toString()}:${minutes} ${ampm}`;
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

  const loadHabits = async () => {
    try {
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .order('next_due_date', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading habits:', error);
        return;
      }

      setHabits(data || []);
    } catch (error) {
      console.error('Error loading habits:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadCompletions = async () => {
    try {
      const { data, error } = await supabase
        .from('habit_completions')
        .select('*')
        .gte('completed_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (error) {
        console.error('Error loading completions:', error);
        return;
      }

      setCompletions(data || []);
    } catch (error) {
      console.error('Error loading completions:', error);
    }
  };

  const createNextHabit = async (habit: Habit) => {
    try {
      // Get current user session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !session?.user) {
        console.error('No authenticated user found');
        return;
      }

      // Calculate next due date using the database function
      const { data: nextDueDateResult, error: dueDateError } = await supabase
        .rpc('calculate_next_due_date', {
          input_date: habit.next_due_date,
          frequency: habit.frequency
        });

      if (dueDateError) {
        console.error('Error calculating next due date:', dueDateError);
        return;
      }

      // Create the next habit
      const nextHabit = {
        title: habit.title,
        description: habit.description,
        frequency: habit.frequency,
        notification_time: habit.notification_time,
        next_due_date: nextDueDateResult,
        generation_count: (habit.generation_count || 1) + 1,
        parent_habit_id: habit.parent_habit_id || habit.id,
        is_active: true,
        user_id: session.user.id
      };

      const { data, error } = await supabase
        .from('habits')
        .insert(nextHabit)
        .select();

      if (!error && data) {
        // Refresh habits to include the new one
        loadHabits();
      }
    } catch (error) {
      console.error('Error creating next habit:', error);
    }
  };

  const showMilestoneToast = (streakCount: number) => {
    const milestones = [3, 7, 14, 21, 30, 60, 90, 180, 365];
    if (milestones.includes(streakCount)) {
      const messages = {
        3: "🔥 3 days strong! You're building momentum!",
        7: "🌟 One week down! You're on fire!",
        14: "💪 Two weeks of consistency! Incredible!",
        21: "🏆 21 days! You're forming a solid habit!",
        30: "🎉 One month milestone! You're unstoppable!",
        60: "⭐ 60 days! This is becoming second nature!",
        90: "🚀 90 days! You're a habit master!",
        180: "👑 6 months! You're truly committed!",
        365: "🎊 One full year! You're absolutely amazing!"
      };

      toast({
        title: "Milestone Achieved! 🎉",
        description: messages[streakCount as keyof typeof messages],
        duration: 5000,
      });
    }
  };

  const toggleHabitCompletion = async (habitId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const existingCompletion = completions.find(c => 
      c.habit_id === habitId && 
      c.completed_at.startsWith(today)
    );

    setCompletingHabit(habitId);

    if (existingCompletion) {
      const { error } = await supabase
        .from('habit_completions')
        .delete()
        .eq('id', existingCompletion.id);

      if (!error) {
        setCompletions(prev => prev.filter(c => c.id !== existingCompletion.id));
      }
    } else {
      const { data, error } = await supabase
        .from('habit_completions')
        .insert({ habit_id: habitId })
        .select();

      if (!error && data) {
        setCompletions(prev => [...prev, ...data]);
        
        const habit = habits.find(h => h.id === habitId);
        if (habit) {
          // Show completion toast with animation
          toast({
            title: "Well done! ✨",
            description: `You completed "${habit.title}"! Keep up the great work!`,
            duration: 3000,
          });

          // Check for milestone and show congratulations
          const newStreakCount = getStreakCount(habitId) + 1;
          setTimeout(() => showMilestoneToast(newStreakCount), 1000);

          // Create next habit according to frequency
          await createNextHabit(habit);
        }
      }
    }

    setCompletingHabit(null);
  };

  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    // Convert 12-hour time to 24-hour if notification_time is being updated
    const processedUpdates = { ...updates };
    if (updates.notification_time && updates.notification_time.includes(' ')) {
      processedUpdates.notification_time = convertTo24Hour(updates.notification_time) + ':00';
    }

    const { error } = await supabase
      .from('habits')
      .update(processedUpdates)
      .eq('id', habitId);

    if (!error) {
      setHabits(prev => prev.map(h => 
        h.id === habitId ? { ...h, ...processedUpdates } : h
      ));
      setEditingHabit(null);
    }
  };

  const deleteHabit = async (habitId: string) => {
    const { error } = await supabase
      .from('habits')
      .delete()
      .eq('id', habitId);

    if (!error) {
      setHabits(prev => prev.filter(h => h.id !== habitId));
      setCompletions(prev => prev.filter(c => c.habit_id !== habitId));
    }
  };

  const isHabitCompletedToday = (habitId: string) => {
    const today = new Date().toISOString().split('T')[0];
    return completions.some(c => 
      c.habit_id === habitId && 
      c.completed_at.startsWith(today)
    );
  };

  const getStreakCount = (habitId: string) => {
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return 0;

    // Get all completions for this habit and its parent/children
    const parentId = habit.parent_habit_id || habitId;
    const habitFamily = habits.filter(h => 
      h.id === parentId || 
      h.parent_habit_id === parentId || 
      h.id === habitId
    ).map(h => h.id);

    const habitCompletions = completions
      .filter(c => habitFamily.includes(c.habit_id))
      .sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime());

    let streak = 0;
    const today = new Date();
    
    for (let i = 0; i < habitCompletions.length; i++) {
      const completionDate = new Date(habitCompletions[i].completed_at);
      const daysDiff = Math.floor((today.getTime() - completionDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysDiff === streak) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  };

  const formatDueDate = (dueDateStr: string) => {
    const dueDate = new Date(dueDateStr);
    const today = new Date();
    const diffTime = dueDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    if (diffDays === -1) return "Yesterday";
    if (diffDays < 0) return `${Math.abs(diffDays)} days overdue`;
    if (diffDays <= 7) return `In ${diffDays} days`;
    
    return dueDate.toLocaleDateString();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-gray-600">Loading your habits...</p>
        </div>
      </div>
    );
  }

  if (habits.length === 0) {
    return (
      <div className="text-center py-12 space-y-4">
        <div className="text-4xl mb-4">🎯</div>
        <h3 className="text-xl font-semibold text-gray-800">No Habits Yet</h3>
        <p className="text-gray-600 max-w-md mx-auto">
          Create some goals first, and we'll help you generate habits to achieve them!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-3xl border border-green-100">
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">🏆 Your Daily Habits</h2>
        <p className="text-sm text-gray-600">
          Track your daily progress and build lasting habits. Consistency is key!
        </p>
      </div>

      <div className="grid gap-4">
        {habits.map((habit) => (
          <Card key={habit.id} className={`bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden transition-all duration-300 ${
            completingHabit === habit.id ? 'scale-105 shadow-xl' : ''
          }`}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1">
                  <div className="relative">
                    <Checkbox
                      checked={isHabitCompletedToday(habit.id)}
                      onCheckedChange={() => toggleHabitCompletion(habit.id)}
                      className={`mt-1 transition-all duration-300 ${
                        completingHabit === habit.id ? 'scale-110' : ''
                      }`}
                      disabled={completingHabit === habit.id}
                    />
                    {completingHabit === habit.id && (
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
                          🔥 {getStreakCount(habit.id)} day streak
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingHabit(editingHabit === habit.id ? null : habit.id)}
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

                    {editingHabit === habit.id && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-xl space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label className="text-sm font-medium">Frequency</Label>
                            <Select 
                              value={habit.frequency} 
                              onValueChange={(value) => updateHabit(habit.id, { frequency: value })}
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
                              onValueChange={(value) => updateHabit(habit.id, { notification_time: value })}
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
                            onClick={() => deleteHabit(habit.id)}
                            className="bg-red-500 hover:bg-red-600 rounded-xl"
                          >
                            <Trash2 size={14} className="mr-1" />
                            Delete
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingHabit(null)}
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
        ))}
      </div>
    </div>
  );
};

export default HabitTracker;
