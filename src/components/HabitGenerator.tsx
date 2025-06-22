
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Clock } from 'lucide-react';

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
}

const HabitGenerator = ({ successes, onComplete }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<GeneratedHabit[]>(
    successes.map(success => ({
      title: success.length > 50 ? `${success.substring(0, 50)}...` : success,
      description: success,
      selected: true,
      frequency: 'daily' as const,
      notificationTime: '09:00'
    }))
  );
  const [isSaving, setIsSaving] = useState(false);

  const generateTimeOptions = () => {
    const times = [];
    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 15) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        times.push(timeString);
      }
    }
    return times;
  };

  const timeOptions = generateTimeOptions();

  const updateHabit = (index: number, field: keyof GeneratedHabit, value: any) => {
    setHabits(prev => prev.map((habit, i) => 
      i === index ? { ...habit, [field]: value } : habit
    ));
  };

  const saveHabits = async () => {
    setIsSaving(true);
    try {
      const selectedHabits = habits.filter(habit => habit.selected);
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('No authenticated user');
        return;
      }

      const habitsToInsert = selectedHabits.map(habit => ({
        user_id: user.id,
        title: habit.title,
        description: habit.description,
        frequency: habit.frequency,
        notification_time: habit.notificationTime + ':00',
        is_active: true
      }));

      // Use type assertion to work around missing types
      const { error } = await (supabase as any)
        .from('habits')
        .insert(habitsToInsert);

      if (error) {
        console.error('Error saving habits:', error);
        return;
      }

      onComplete();
    } catch (error) {
      console.error('Error saving habits:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-3xl border border-blue-100">
        <h3 className="text-xl font-semibold text-gray-800 mb-3">🎯 Generated Habits</h3>
        <p className="text-sm text-gray-600">
          Based on your success actions, we've generated habits to help you achieve your goal. 
          Customize the frequency and notification time for each habit.
        </p>
      </div>

      <div className="space-y-4">
        {habits.map((habit, index) => (
          <Card key={index} className="bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <Checkbox
                  checked={habit.selected}
                  onCheckedChange={(checked) => updateHabit(index, 'selected', checked)}
                  className="mt-1"
                />
                
                <div className="flex-1 space-y-4">
                  <div>
                    <h4 className="font-medium text-gray-800 mb-2">{habit.title}</h4>
                    <p className="text-sm text-gray-600">{habit.description}</p>
                  </div>

                  {habit.selected && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700">Frequency</Label>
                        <Select value={habit.frequency} onValueChange={(value) => updateHabit(index, 'frequency', value)}>
                          <SelectTrigger className="bg-white/80 border-gray-200 rounded-xl">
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
                        <Label className="text-sm font-medium text-gray-700 flex items-center gap-1">
                          <Clock size={14} />
                          Notification Time
                        </Label>
                        <Select value={habit.notificationTime} onValueChange={(value) => updateHabit(index, 'notificationTime', value)}>
                          <SelectTrigger className="bg-white/80 border-gray-200 rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-60">
                            {timeOptions.map(time => (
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

      <div className="flex gap-3 pt-4">
        <Button 
          onClick={saveHabits}
          disabled={isSaving || !habits.some(h => h.selected)}
          className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-2xl py-4 h-14 shadow-lg"
        >
          {isSaving ? 'Saving Habits...' : `Save ${habits.filter(h => h.selected).length} Selected Habits`}
        </Button>
      </div>
    </div>
  );
};

export default HabitGenerator;
