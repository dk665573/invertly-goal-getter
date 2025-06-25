import React, { useState, useRef, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Sparkles, Edit3, Save, X, Plus } from 'lucide-react';

interface HabitGeneratorProps {
  successes: string[];
  onComplete: () => void;
  onSaveAttempt: (habitsToSave?: string[]) => boolean;
  testMode: boolean;
}

const HabitGenerator = ({ successes, onComplete, onSaveAttempt, testMode }: HabitGeneratorProps) => {
  const [habits, setHabits] = useState<string[]>([]);
  const [selectedHabits, setSelectedHabits] = useState<Set<number>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [customHabit, setCustomHabit] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const textareaRefs = useRef<{ [key: number]: HTMLTextAreaElement | null }>({});

  const generateHabits = async () => {
    if (testMode) {
      const mockHabits = [
        "Review and update your daily schedule every morning to stay organized",
        "Set aside 30 minutes each day for focused learning in your field",
        "Practice mindfulness or meditation for 10 minutes daily to reduce stress",
        "Write down three priorities for tomorrow before ending your workday",
        "Take a 5-minute break every hour to stretch and refresh your mind"
      ];
      setHabits(mockHabits);
      // Select all habits by default
      setSelectedHabits(new Set(mockHabits.map((_, index) => index)));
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
        setHabits(data.habits);
        // Select all habits by default
        setSelectedHabits(new Set(data.habits.map((_, index) => index)));
        setHasGenerated(true);
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Error generating habits:', error);
      // Fallback to manual habits if generation fails
      const fallbackHabits = [
        "Review and update your daily priorities each morning",
        "Dedicate 30 minutes daily to skill development",
        "Practice regular breaks to maintain focus and energy",
        "Set clear boundaries for work and personal time",
        "Reflect on daily progress and plan for tomorrow"
      ];
      setHabits(fallbackHabits);
      // Select all habits by default
      setSelectedHabits(new Set(fallbackHabits.map((_, index) => index)));
      setHasGenerated(true);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleHabitToggle = (index: number) => {
    const newSelected = new Set(selectedHabits);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedHabits(newSelected);
  };

  const addCustomHabit = () => {
    if (customHabit.trim()) {
      const newHabits = [...habits, customHabit.trim()];
      const newIndex = newHabits.length - 1;
      setHabits(newHabits);
      setSelectedHabits(prev => new Set([...prev, newIndex]));
      setCustomHabit('');
      setShowCustomInput(false);
    }
  };

  const startEditing = (index: number, currentText: string) => {
    setEditingIndex(index);
    setEditText(currentText);
  };

  const saveEdit = (index: number) => {
    const newHabits = [...habits];
    newHabits[index] = editText.trim();
    setHabits(newHabits);
    setEditingIndex(null);
    setEditText('');
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditText('');
  };

  const adjustTextareaHeight = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  };

  useEffect(() => {
    if (editingIndex !== null && textareaRefs.current[editingIndex]) {
      const textarea = textareaRefs.current[editingIndex];
      if (textarea) {
        adjustTextareaHeight(textarea);
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      }
    }
  }, [editingIndex, editText]);

  const saveSelectedHabits = async () => {
    console.log('=== HABIT SAVE PROCESS START ===');
    console.log('1. Checking save attempt permission...');
    
    const selectedHabitTexts = Array.from(selectedHabits).map(index => habits[index]);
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

      // Calculate today's date for next_due_date
      const today = new Date().toISOString().split('T')[0];
      console.log('4. Using today as due date:', today);

      const habitsToSave = selectedHabitTexts.map(habit => ({
        user_id: user.id,
        title: habit,
        description: habit,
        frequency: 'daily',
        is_active: true,
        next_due_date: today,
        notification_time: '09:00:00'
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
          Select the habits you want to track. You can edit any habit by clicking on it.
        </p>
      </div>

      <div className="space-y-3">
        {habits.map((habit, index) => (
          <Card key={index} className="border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 transition-all">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={selectedHabits.has(index)}
                  onCheckedChange={() => handleHabitToggle(index)}
                  className="mt-1 flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  {editingIndex === index ? (
                    <div className="space-y-3">
                      <Textarea
                        ref={(el) => {textareaRefs.current[index] = el}}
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
                          onClick={() => saveEdit(index)}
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
                      onClick={() => startEditing(index, habit)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex-1 break-words">{habit}</span>
                        <Edit3 className="w-3 h-3 text-gray-400 group-hover:text-indigo-500 flex-shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  )}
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
