
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Clock, Plus, X, Lightbulb, Calendar as CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";

interface HabitGeneratorProps {
  successes: string[];
  onComplete: () => void;
}

interface GeneratedHabit {
  title: string;
  description: string;
  selected: boolean;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  notificationTime: string;
  startDate: Date;
  isCustom?: boolean;
}

const HabitGenerator = ({ successes, onComplete }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<GeneratedHabit[]>(
    successes.map(success => ({
      title: success.length > 40 ? `${success.substring(0, 40)}...` : success,
      description: success,
      selected: true,
      frequency: getSuggestedFrequency(success),
      notificationTime: '09:00',
      startDate: new Date()
    }))
  );
  const [isSaving, setIsSaving] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customHabit, setCustomHabit] = useState({
    title: '',
    description: '',
    frequency: 'daily' as const,
    notificationTime: '09:00',
    startDate: new Date()
  });

  function getSuggestedFrequency(action: string): 'daily' | 'weekly' | 'monthly' | 'quarterly' {
    const actionLower = action.toLowerCase();
    
    // Daily keywords - actions that benefit from daily practice
    const dailyKeywords = [
      'track', 'log', 'record', 'practice', 'exercise', 'meditate', 
      'read', 'write', 'check', 'review', 'morning', 'evening',
      'routine', 'habit', 'daily', 'every day', 'consistent'
    ];
    
    // Weekly keywords - actions that need regular but not daily attention
    const weeklyKeywords = [
      'plan', 'budget', 'assess', 'evaluate', 'analyze', 'reflect',
      'organize', 'clean', 'backup', 'weekly', 'week', 'schedule'
    ];
    
    // Monthly keywords - longer-term review and planning
    const monthlyKeywords = [
      'review goals', 'financial review', 'portfolio', 'strategy',
      'monthly', 'month', 'quarterly review', 'long-term'
    ];

    // Check for specific patterns
    if (dailyKeywords.some(keyword => actionLower.includes(keyword))) {
      return 'daily';
    }
    
    if (weeklyKeywords.some(keyword => actionLower.includes(keyword))) {
      return 'weekly';
    }
    
    if (monthlyKeywords.some(keyword => actionLower.includes(keyword))) {
      return 'monthly';
    }
    
    // Default to daily for most success actions
    return 'daily';
  }

  const generateTimeOptions = () => {
    const times = [];
    for (let hour = 6; hour < 23; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        times.push(timeString);
      }
    }
    return times;
  };

  const updateHabit = (index: number, field: keyof GeneratedHabit, value: any) => {
    setHabits(prev => prev.map((habit, i) => 
      i === index ? { ...habit, [field]: value } : habit
    ));
  };

  const addCustomHabit = () => {
    if (customHabit.title.trim()) {
      setHabits(prev => [...prev, {
        ...customHabit,
        selected: true,
        isCustom: true
      }]);
      setCustomHabit({
        title: '',
        description: '',
        frequency: 'daily',
        notificationTime: '09:00',
        startDate: new Date()
      });
      setShowCustomForm(false);
    }
  };

  const removeHabit = (index: number) => {
    setHabits(prev => prev.filter((_, i) => i !== index));
  };

  const saveHabits = async () => {
    setIsSaving(true);
    try {
      const selectedHabits = habits.filter(habit => habit.selected);
      
      if (selectedHabits.length === 0) {
        console.log('No habits selected');
        setIsSaving(false);
        return;
      }

      // Check if user is authenticated by getting the session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('Error getting session:', sessionError);
        alert('Please sign in to save habits');
        setIsSaving(false);
        return;
      }

      if (!session || !session.user) {
        console.error('No user session found - authentication required');
        alert('Please sign in to save habits');
        setIsSaving(false);
        return;
      }

      console.log('Saving habits for user:', session.user.id);
      console.log('Selected habits:', selectedHabits);

      const habitsToInsert = selectedHabits.map(habit => ({
        user_id: session.user.id,
        title: habit.title,
        description: habit.description,
        frequency: habit.frequency,
        notification_time: habit.notificationTime + ':00',
        start_date: habit.startDate.toISOString().split('T')[0],
        is_active: true
      }));

      console.log('Habits to insert:', habitsToInsert);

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

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-2xl border border-blue-100">
        <div className="flex items-center gap-2 mb-2">
          <Lightbulb className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-gray-800">Smart Habits</h3>
        </div>
        <p className="text-sm text-gray-600">
          AI-suggested habits with smart frequency. Customize as needed.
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
                  className="mt-1"
                />
                
                <div className="flex-1 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-medium text-gray-800 text-sm">{habit.title}</h4>
                      <p className="text-xs text-gray-600 mt-1 line-clamp-2">{habit.description}</p>
                    </div>
                    {habit.isCustom && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeHabit(index)}
                        className="p-1 h-auto text-gray-400 hover:text-red-500"
                      >
                        <X size={14} />
                      </Button>
                    )}
                  </div>

                  {habit.selected && (
                    <div className="grid grid-cols-3 gap-3">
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
                                "h-8 text-xs bg-white/80 justify-start text-left font-normal",
                                !habit.startDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-1 h-3 w-3" />
                              {habit.startDate ? format(habit.startDate, "MMM d") : "Pick date"}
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

      {!showCustomForm ? (
        <Button
          variant="outline"
          onClick={() => setShowCustomForm(true)}
          className="w-full border-dashed border-gray-300 text-gray-600 hover:bg-gray-50"
        >
          <Plus size={16} className="mr-2" />
          Add Custom Habit
        </Button>
      ) : (
        <Card className="bg-gray-50/80 border border-gray-200 rounded-xl">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-gray-800 text-sm">Add Custom Habit</h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCustomForm(false)}
                className="p-1 h-auto"
              >
                <X size={14} />
              </Button>
            </div>
            
            <Input
              placeholder="Habit title"
              value={customHabit.title}
              onChange={(e) => setCustomHabit(prev => ({ ...prev, title: e.target.value }))}
              className="h-8 text-sm"
            />
            
            <Textarea
              placeholder="Description (optional)"
              value={customHabit.description}
              onChange={(e) => setCustomHabit(prev => ({ ...prev, description: e.target.value }))}
              className="text-sm resize-none"
              rows={2}
            />
            
            <div className="grid grid-cols-3 gap-3">
              <Select value={customHabit.frequency} onValueChange={(value: any) => setCustomHabit(prev => ({ ...prev, frequency: value }))}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-8 text-xs justify-start text-left font-normal",
                      !customHabit.startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-1 h-3 w-3" />
                    {customHabit.startDate ? format(customHabit.startDate, "MMM d") : "Pick date"}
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

              <Select value={customHabit.notificationTime} onValueChange={(value) => setCustomHabit(prev => ({ ...prev, notificationTime: value }))}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {generateTimeOptions().map(time => (
                    <SelectItem key={time} value={time} className="text-xs">{time}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <Button onClick={addCustomHabit} size="sm" className="w-full">
              Add Habit
            </Button>
          </CardContent>
        </Card>
      )}

      <Button 
        onClick={saveHabits}
        disabled={isSaving || !habits.some(h => h.selected)}
        className="w-full bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-xl py-3 shadow-lg"
      >
        {isSaving ? 'Saving...' : `Save ${habits.filter(h => h.selected).length} Habits`}
      </Button>
    </div>
  );
};

function getSuggestedFrequency(action: string): 'daily' | 'weekly' | 'monthly' | 'quarterly' {
  const actionLower = action.toLowerCase();
  
  // Daily keywords - actions that benefit from daily practice
  const dailyKeywords = [
    'track', 'log', 'record', 'practice', 'exercise', 'meditate', 
    'read', 'write', 'check', 'review', 'morning', 'evening',
    'routine', 'habit', 'daily', 'every day', 'consistent'
  ];
  
  // Weekly keywords - actions that need regular but not daily attention
  const weeklyKeywords = [
    'plan', 'budget', 'assess', 'evaluate', 'analyze', 'reflect',
    'organize', 'clean', 'backup', 'weekly', 'week', 'schedule'
  ];
  
  // Monthly keywords - longer-term review and planning
  const monthlyKeywords = [
    'review goals', 'financial review', 'portfolio', 'strategy',
    'monthly', 'month', 'quarterly review', 'long-term'
  ];

  // Quarterly keywords - very long-term strategic actions
  const quarterlyKeywords = [
    'strategic', 'annual', 'quarterly', 'long-term planning',
    'major review', 'goal setting', 'performance review'
  ];

  // Check for specific patterns
  if (quarterlyKeywords.some(keyword => actionLower.includes(keyword))) {
    return 'quarterly';
  }
  
  if (monthlyKeywords.some(keyword => actionLower.includes(keyword))) {
    return 'monthly';
  }
  
  if (weeklyKeywords.some(keyword => actionLower.includes(keyword))) {
    return 'weekly';
  }
  
  if (dailyKeywords.some(keyword => actionLower.includes(keyword))) {
    return 'daily';
  }
  
  // Default to daily for most success actions
  return 'daily';
}

export default HabitGenerator;
