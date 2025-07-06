import React, { useState, useRef, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Sparkles, Edit3, Save, X, Plus, Clock, CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";
import { generateTimeOptions, convertTo24Hour, formatTime12Hour } from './habit-tracker/utils';

interface HabitGeneratorProps {
  successes: string[];
  onComplete: () => void;
  onSaveAttempt: (habitsToSave?: string[]) => boolean;
  testMode: boolean;
}

interface GeneratedHabit {
  id: string;
  text: string;
  frequency: string;
  startDate: Date;
  notificationTime: string;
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

// Enhanced frequency determination with better pattern matching
function determineFrequency(habitText: string): string {
  const text = habitText.toLowerCase();
  
  // Daily patterns - most specific first
  if (text.includes('daily') || text.includes('every day') || text.includes('each day') ||
      text.includes('morning') || text.includes('evening') || text.includes('before bed') ||
      text.includes('after waking') || text.includes('lunch') || text.includes('dinner') ||
      text.includes('breakfast') || text.includes('bedtime') || text.includes('wake up') ||
      text.includes('10 minutes') || text.includes('5 minutes') || text.includes('15 minutes') ||
      text.includes('meditat') || text.includes('exercise') || text.includes('stretch') ||
      text.includes('water') || text.includes('walk') || text.includes('read') ||
      text.includes('journal') || text.includes('check') || text.includes('review your') ||
      text.includes('practice') || text.includes('take a') || text.includes('do ') ||
      text.includes('spend ') || text.includes('write') || text.includes('track') ||
      text.includes('plan your day') || text.includes('schedule') || text.includes('organize') ||
      text.includes('clean') || text.includes('tidy') || text.includes('prepare')) {
    return 'daily';
  }
  
  // Weekly patterns
  if (text.includes('weekly') || text.includes('every week') || text.includes('once a week') ||
      text.includes('week') || text.includes('weekend') || text.includes('sunday') || 
      text.includes('monday') || text.includes('tuesday') || text.includes('wednesday') || 
      text.includes('thursday') || text.includes('friday') || text.includes('saturday') ||
      text.includes('skills assessment') || text.includes('weekly review') ||
      text.includes('plan for the week') || text.includes('upcoming week') ||
      text.includes('progress review') || text.includes('weekly goals')) {
    return 'weekly';
  }
  
  // Monthly patterns
  if (text.includes('monthly') || text.includes('every month') || text.includes('once a month') ||
      text.includes('month') || text.includes('budget') || text.includes('financial') ||
      text.includes('review goals') || text.includes('assess progress') || 
      text.includes('plan ahead') || text.includes('evaluate') || text.includes('monthly review') ||
      text.includes('work-life balance') || text.includes('boundaries') ||
      text.includes('long-term planning') || text.includes('major goals')) {
    return 'monthly';
  }
  
  // Quarterly patterns
  if (text.includes('quarterly') || text.includes('quarter') || text.includes('major review') || 
      text.includes('strategic') || text.includes('annual') || text.includes('year') ||
      text.includes('career') || text.includes('life goals') || text.includes('big picture')) {
    return 'quarterly';
  }
  
  // Default to daily for action-oriented habits
  return 'daily';
}

const HabitGenerator = ({ successes, onComplete, onSaveAttempt, testMode }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<GeneratedHabit[]>([]);
  const [selectedHabits, setSelectedHabits] = useState<Set<string>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [customHabit, setCustomHabit] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  const generateHabits = async () => {
    if (testMode) {
      const mockHabits: GeneratedHabit[] = [
        {
          id: 'habit-1',
          text: "Review and update your daily schedule every morning to stay organized",
          frequency: "daily",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'habit-2',
          text: "Conduct a weekly review of your progress and plan for the upcoming week",
          frequency: "weekly",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'habit-3',
          text: "Practice mindfulness or meditation for 10 minutes daily to reduce stress",
          frequency: "daily",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'habit-4',
          text: "Review and adjust your monthly budget and financial goals",
          frequency: "monthly",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'habit-5',
          text: "Take a 5-minute break every hour to stretch and refresh your mind",
          frequency: "daily",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        }
      ];
      setHabits(mockHabits);
      setSelectedHabits(new Set(mockHabits.map(habit => habit.id)));
      setHasGenerated(true);
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-habits', {
        body: { successes }
      });

      if (error) throw error;

      if (data?.habits && Array.isArray(data.habits)) {
        const generatedHabits: GeneratedHabit[] = data.habits.map((habitText: string, index: number) => ({
          id: `habit-${Date.now()}-${index}`,
          text: habitText,
          frequency: determineFrequency(habitText),
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        }));
        setHabits(generatedHabits);
        setSelectedHabits(new Set(generatedHabits.map(habit => habit.id)));
        setHasGenerated(true);
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Error generating habits:', error);
      const fallbackHabits: GeneratedHabit[] = [
        {
          id: 'fallback-1',
          text: "Review and update your daily priorities each morning",
          frequency: "daily",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'fallback-2',
          text: "Conduct a weekly skills assessment and plan learning activities",
          frequency: "weekly",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'fallback-3',
          text: "Practice regular breaks to maintain focus and energy throughout the day",
          frequency: "daily",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'fallback-4',
          text: "Monthly review of work-life balance and adjust boundaries",
          frequency: "monthly",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        },
        {
          id: 'fallback-5',
          text: "Reflect on daily progress and plan for tomorrow before bed",
          frequency: "daily",
          startDate: new Date(),
          notificationTime: getCurrentTimeRoundedUp()
        }
      ];
      setHabits(fallbackHabits);
      setSelectedHabits(new Set(fallbackHabits.map(habit => habit.id)));
      setHasGenerated(true);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleHabitToggle = (habitId: string) => {
    const newSelected = new Set(selectedHabits);
    if (newSelected.has(habitId)) {
      newSelected.delete(habitId);
    } else {
      newSelected.add(habitId);
    }
    setSelectedHabits(newSelected);
  };

  const updateHabitField = (habitId: string, field: keyof Omit<GeneratedHabit, 'id'>, value: any) => {
    const newHabits = habits.map(habit => 
      habit.id === habitId ? { ...habit, [field]: value } : habit
    );
    setHabits(newHabits);
  };

  const addCustomHabit = () => {
    if (customHabit.trim()) {
      const newHabit: GeneratedHabit = {
        id: `custom-${Date.now()}`,
        text: customHabit.trim(),
        frequency: determineFrequency(customHabit.trim()),
        startDate: new Date(),
        notificationTime: getCurrentTimeRoundedUp()
      };
      const newHabits = [...habits, newHabit];
      setHabits(newHabits);
      setSelectedHabits(prev => new Set([...prev, newHabit.id]));
      setCustomHabit('');
      setShowCustomInput(false);
    }
  };

  const startEditing = (habitId: string, currentText: string) => {
    setEditingId(habitId);
    setEditText(currentText);
  };

  const saveEdit = (habitId: string) => {
    updateHabitField(habitId, 'text', editText.trim());
    setEditingId(null);
    setEditText('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
  };

  const adjustTextareaHeight = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  };

  useEffect(() => {
    if (editingId !== null && textareaRefs.current[editingId]) {
      const textarea = textareaRefs.current[editingId];
      if (textarea) {
        adjustTextareaHeight(textarea);
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      }
    }
  }, [editingId, editText]);

  const saveSelectedHabits = async () => {
    console.log('=== HABIT SAVE PROCESS START ===');
    console.log('1. Checking save attempt permission...');
    
    const selectedHabitTexts = habits
      .filter(habit => selectedHabits.has(habit.id))
      .map(habit => habit.text);
    console.log('2. Selected habits to save:', selectedHabitTexts);
    
    if (!onSaveAttempt(selectedHabitTexts)) {
      console.log('❌ Save attempt denied by onSaveAttempt()');
      return;
    }
    
    console.log('✅ Save attempt approved');

    setIsSaving(true);
    try {
      if (testMode) {
        console.log('🧪 Test mode: Would save habits:', selectedHabitTexts);
        onComplete();
        return;
      }

      console.log('3. Getting current user...');
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        console.error('❌ Error getting user:', userError);
        throw userError;
      }
      
      if (!user) {
        console.error('❌ No user found');
        throw new Error('User not authenticated');
      }
      
      console.log('✅ User found:', user.id);

      const habitsToSave = habits
        .filter(habit => selectedHabits.has(habit.id))
        .map(habit => ({
          user_id: user.id,
          title: habit.text,
          description: habit.text,
          frequency: habit.frequency,
          is_active: true,
          next_due_date: habit.startDate.toISOString().split('T')[0],
          start_date: habit.startDate.toISOString().split('T')[0],
          notification_time: convertTo24Hour(habit.notificationTime) + ':00'
        }));

      console.log('5. Prepared habits for database insert:', habitsToSave);

      const { data, error } = await supabase
        .from('habits')
        .insert(habitsToSave)
        .select();

      if (error) {
        console.error('❌ Database insert error:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint
        });
        throw error;
      }

      console.log('✅ Habits saved successfully to database:', data);
      console.log('6. Calling onComplete()...');
      onComplete();
      console.log('=== HABIT SAVE PROCESS COMPLETE ===');
    } catch (error) {
      console.error('❌ HABIT SAVE FAILED:', error);
      console.error('Error stack:', error.stack);
    } finally {
      setIsSaving(false);
    }
  };

  if (!hasGenerated) {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="w-12 h-12 bg-gradient-to-br from-green-100 to-emerald-200 dark:from-green-900/30 dark:to-emerald-900/30 rounded-xl flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-6 h-6 text-green-600 dark:text-green-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">Ready to Build Habits!</h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
            Now let's transform your success strategies into daily habits that will make achievement automatic.
          </p>
        </div>

        <Button 
          onClick={generateHabits}
          disabled={isGenerating}
          className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl py-3 text-base font-semibold"
        >
          {isGenerating ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Generating Your Habits...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-5 w-5" />
              Generate Personalized Habits
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="w-12 h-12 bg-gradient-to-br from-green-100 to-emerald-200 dark:from-green-900/30 dark:to-emerald-900/30 rounded-xl flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-6 h-6 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">Your Personalized Habits</h3>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Select and customize the habits you want to track. All fields are editable.
        </p>
      </div>

      <div className="space-y-4">
        {habits.map((habit) => (
          <Card key={habit.id} className="border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 transition-all">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={selectedHabits.has(habit.id)}
                  onCheckedChange={() => handleHabitToggle(habit.id)}
                  className="mt-1 flex-shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-4">
                  {/* Habit Text */}
                  {editingId === habit.id ? (
                    <div className="space-y-3">
                      <Textarea
                        ref={(el) => {textareaRefs.current[habit.id] = el}}
                        value={editText}
                        onChange={(e) => {
                          setEditText(e.target.value);
                          adjustTextareaHeight(e.target);
                        }}
                        className="min-h-[60px] resize-none border-indigo-300 dark:border-indigo-600 focus:border-indigo-500 dark:focus:border-indigo-400 rounded-lg"
                        placeholder="Edit your habit..."
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => saveEdit(habit.id)}
                          className="bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg px-3 py-1.5 text-xs"
                        >
                          <Save className="w-3 h-3 mr-1" />
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={cancelEdit}
                          className="border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 text-xs"
                        >
                          <X className="w-3 h-3 mr-1" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors group"
                      onClick={() => startEditing(habit.id, habit.text)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex-1 break-words">{habit.text}</span>
                        <Edit3 className="w-3 h-3 text-gray-400 group-hover:text-indigo-500 flex-shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  )}

                  {/* Habit Settings */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Frequency */}
                    <div>
                      <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Frequency</label>
                      <Select 
                        value={habit.frequency} 
                        onValueChange={(value) => updateHabitField(habit.id, 'frequency', value)}
                      >
                        <SelectTrigger className="text-sm">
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

                    {/* Start Date */}
                    <div>
                      <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Start Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal text-sm",
                              !habit.startDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-3 w-3" />
                            {habit.startDate ? format(habit.startDate, "MMM d") : "Pick date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={habit.startDate}
                            onSelect={(date) => date && updateHabitField(habit.id, 'startDate', date)}
                            initialFocus
                            className="p-3 pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Notification Time */}
                    <div>
                      <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Time</label>
                      <Select 
                        value={habit.notificationTime} 
                        onValueChange={(value) => updateHabitField(habit.id, 'notificationTime', value)}
                      >
                        <SelectTrigger className="text-sm">
                          <Clock className="mr-2 h-3 w-3" />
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
              </div>
            </CardContent>
          </Card>
        ))}

        {/* Add Custom Habit Section */}
        {showCustomInput ? (
          <Card className="border-2 border-dashed border-indigo-300 dark:border-indigo-600">
            <CardContent className="p-4">
              <div className="space-y-3">
                <Textarea
                  value={customHabit}
                  onChange={(e) => setCustomHabit(e.target.value)}
                  placeholder="Enter your custom habit..."
                  className="min-h-[60px] resize-none border-indigo-300 dark:border-indigo-600 focus:border-indigo-500 dark:focus:border-indigo-400 rounded-lg"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={addCustomHabit}
                    disabled={!customHabit.trim()}
                    className="bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg px-3 py-1.5 text-xs"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add Habit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowCustomInput(false);
                      setCustomHabit('');
                    }}
                    className="border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 text-xs"
                  >
                    <X className="w-3 h-3 mr-1" />
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Button
            variant="outline"
            onClick={() => setShowCustomInput(true)}
            className="w-full border-2 border-dashed border-indigo-300 dark:border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl py-3"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Custom Habit
          </Button>
        )}
      </div>

      {selectedHabits.size > 0 && (
        <div className="space-y-3">
          <div className="text-center">
            <p className="text-sm text-indigo-600 dark:text-indigo-400 font-medium">
              {selectedHabits.size} habit{selectedHabits.size !== 1 ? 's' : ''} selected
            </p>
          </div>
          
          <Button
            onClick={saveSelectedHabits}
            disabled={isSaving}
            className="w-full bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white rounded-xl py-3 text-base font-semibold"
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Saving Habits...
              </>
            ) : (
              `Save ${selectedHabits.size} Selected Habit${selectedHabits.size !== 1 ? 's' : ''}`
            )}
          </Button>
        </div>
      )}

      <Button
        onClick={generateHabits}
        variant="outline"
        className="w-full border-indigo-300 dark:border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl py-3"
      >
        <Sparkles className="mr-2 h-4 w-4" />
        Generate New Habits
      </Button>
    </div>
  );
};

export default HabitGenerator;
