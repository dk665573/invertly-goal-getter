import { supabase } from "@/integrations/supabase/client";

export const createDummyHabits = async () => {
  console.log("🚀 Starting dummy habits creation...");
  
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session?.user) {
    console.error("❌ No authenticated user found");
    throw new Error("No authenticated user");
  }

  console.log(`👤 User ID: ${session.user.id}`);

  const now = new Date();
  const habits = [];
  
  for (let i = 0; i < 10; i++) {
    // Calculate notification time with 2-minute intervals
    const notificationTime = new Date(now.getTime() + (i * 2 * 60 * 1000));
    const hours = notificationTime.getHours().toString().padStart(2, '0');
    const minutes = notificationTime.getMinutes().toString().padStart(2, '0');
    const timeString = `${hours}:${minutes}:00`;
    
    const today = new Date().toISOString().split('T')[0];
    
    habits.push({
      user_id: session.user.id,
      title: `Test Habit ${i + 1}`,
      description: `Dummy habit for testing notifications ${i + 1}`,
      frequency: 'daily',
      notification_time: timeString,
      start_date: today,
      next_due_date: today,
      is_active: true
    });
  }

  console.log(`📝 Prepared ${habits.length} habits for insertion`);
  console.log("Sample habit:", habits[0]);

  const { data, error } = await supabase
    .from('habits')
    .insert(habits)
    .select();

  if (error) {
    console.error("❌ Database insertion error:", error);
    throw error;
  }

  console.log(`✅ Successfully inserted ${data?.length || 0} habits into database`);
  console.log("Inserted habits:", data);

  return data;
};