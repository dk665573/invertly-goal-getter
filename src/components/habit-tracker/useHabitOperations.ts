
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './types';
import { convertTo24Hour } from './utils';
import { HabitNotifications } from "@/services/habitNotifications";

export const useHabitOperations = (
	setHabits: React.Dispatch<React.SetStateAction<Habit[]>>,
	setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>
) => {
	const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
		console.log(`🔄 [RESCHEDULE] ===== STARTING HABIT UPDATE =====`);
		console.log(`🔄 [RESCHEDULE] Habit ID: ${habitId}`);
		console.log(`🔄 [RESCHEDULE] Updates received:`, updates);


		const processedUpdates = { ...updates };
		let shouldRescheduleNotifications = false;


		if (updates.notification_time || updates.next_due_date || updates.frequency || updates.is_active !== undefined) {
			shouldRescheduleNotifications = true;
			console.log(`🔄 [RESCHEDULE] Reschedule needed - trigger fields changed:`, {
				notification_time: !!updates.notification_time,
				next_due_date: !!updates.next_due_date,
				frequency: !!updates.frequency,
				is_active_changed: updates.is_active !== undefined
			});


			if (updates.notification_time) {
				console.log(`🔄 [RESCHEDULE] Converting notification time: ${updates.notification_time}`);
				if (updates.notification_time.includes(' ')) {
					const converted = convertTo24Hour(updates.notification_time) + ':00';
					processedUpdates.notification_time = converted;
					console.log(`🔄 [RESCHEDULE] Converted to: ${processedUpdates.notification_time}`);
				} else {
					console.log(`🔄 [RESCHEDULE] Time already in correct format: ${updates.notification_time}`);
				}


				const currentHabits = await supabase
					.from('habits')
					.select('*')
					.eq('id', habitId)
					.single();

				if (currentHabits.data) {
					const habit = currentHabits.data;
					const [hours, minutes] = processedUpdates.notification_time.split(':').map(Number);
					const dueDateObj = new Date((updates.next_due_date || habit.next_due_date) + 'T00:00:00');
					dueDateObj.setHours(hours, minutes, 0, 0);
					(processedUpdates as any).notification_timestamp = dueDateObj.toISOString();
					console.log(`🔄 [RESCHEDULE] Updated notification timestamp: ${(processedUpdates as any).notification_timestamp}`);
				}
			}
		}

		try {
			console.log(`🔄 [RESCHEDULE] Updating database with:`, processedUpdates);

			const { error, data } = await supabase
				.from('habits')
				.update(processedUpdates)
				.eq('id', habitId)
				.select();

			if (error) {
				console.error('❌ [RESCHEDULE] Database update error:', error);
				throw new Error(`Failed to update habit: ${error.message}`);
			}

			if (!data || !data[0]) {
				console.error('❌ [RESCHEDULE] No data returned from habit update');
				throw new Error('No data returned from habit update');
			}

			const updatedHabit = data[0];
			console.log(`🔄 [RESCHEDULE] Updated habit from database:`, {
				id: updatedHabit.id,
				title: updatedHabit.title,
				notification_time: updatedHabit.notification_time,
				is_active: updatedHabit.is_active,
				next_due_date: updatedHabit.next_due_date
			});


			setHabits(prev => prev.map(h =>
				h.id === habitId ? { ...h, ...processedUpdates } : h
			));


			if (shouldRescheduleNotifications) {


				try {
					await HabitNotifications.rescheduleForHabit(updatedHabit);

				} catch (notificationError) {
					console.error('❌ [RESCHEDULE] Error rescheduling notifications:', notificationError);
					console.error('❌ [RESCHEDULE] Error type:', notificationError?.constructor?.name);
					console.error('❌ [RESCHEDULE] Error message:', notificationError?.message);
					console.error('❌ [RESCHEDULE] Full error:', notificationError);

				}

			} else {
				console.log(`⏭️ [RESCHEDULE] No rescheduling needed - no trigger fields changed`);
			}

		} catch (error) {
			console.error('❌ [RESCHEDULE] Error updating habit:', error);
			throw error;
		}
	};

	const deleteHabit = async (habitId: string) => {

		const habitToDelete = await supabase
			.from('habits')
			.select('title')
			.eq('id', habitId)
			.single();

		const { error } = await supabase
			.from('habits')
			.delete()
			.eq('id', habitId);

		if (!error) {
			setHabits(prev => prev.filter(h => h.id !== habitId));
			setCompletions(prev => prev.filter(c => c.habit_id !== habitId));


			try {
				await HabitNotifications.cancelForHabit(habitId);

			} catch (error) {
				console.error('Error cancelling notifications for deleted habit:', error);
			}
		}
	};

	return {
		updateHabit,
		deleteHabit
	};
};
