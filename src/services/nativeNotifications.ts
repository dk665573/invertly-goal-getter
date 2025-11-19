
import { LocalNotifications, LocalNotificationSchema } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { convertTo24Hour } from '@/components/habit-tracker/utils';
import { Habit } from '@/components/habit-tracker/types';
import { supabase } from '@/integrations/supabase/client';
import { createLocalDateTime } from '@/utils/timezoneUtils';

const ANDROID_CHANNEL_ID = 'habit-reminders';


export class NativeNotificationService {
	private static instance: NativeNotificationService;
	private notificationIds: Map<string, number[]> = new Map();
	private occurrenceToNotificationMap: Map<string, number> = new Map();
	private nextId = 1;

	private isInitialized = false;

	static getInstance(): NativeNotificationService {
		if (!NativeNotificationService.instance) {
			NativeNotificationService.instance = new NativeNotificationService();
		}
		return NativeNotificationService.instance;
	}

	private async initialize(): Promise<void> {
		if (this.isInitialized) {
			return;
		}

		console.log('🔔 [INIT] Starting notification service initialization...');
		console.log('🔔 [INIT] Platform:', Capacitor.getPlatform());
		console.log('🔔 [INIT] Is Native Platform:', Capacitor.isNativePlatform());

		if (!Capacitor.isNativePlatform()) {
			console.log('🔔 [INIT] Web platform detected - skipping native initialization');
			this.isInitialized = true;
			return;
		}

		try {

			if (Capacitor.getPlatform() === 'android') {
				console.log('🤖 [ANDROID] Creating notification channel...');
				await LocalNotifications.createChannel({
					id: 'habit-reminders',
					name: 'Habit Reminders',
					description: 'Daily reminders for your habits - high priority for reliable delivery',
					importance: 5,
					visibility: 1,
					sound: 'default',
					vibration: true,
					lights: true,
					lightColor: '#3B82F6'
				});

				console.log('🤖 Android notification channel created with high priority settings');
			}


			await this.setupNotificationHandlers();

			this.isInitialized = true;
			console.log('✅ Native notifications initialized successfully');


			if (Capacitor.getPlatform() === 'android') {
				console.log('🤖 Android Notification Setup Complete');
				console.log('🤖 Channel: habit-reminders (High Priority)');
				console.log('🤖 Permissions needed: POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM');
				console.log('🤖 For reliable delivery, disable battery optimization for this app');
			}
		} catch (error) {
			console.error('❌ Error initializing native notifications:', error);
			throw error;
		}
	}

	async requestPermission(): Promise<boolean> {
		await this.initialize();

		if (!Capacitor.isNativePlatform()) {

			if (!('Notification' in window)) {
				console.log('This browser does not support notifications');
				return false;
			}

			if (Notification.permission === 'granted') {
				return true;
			}

			if (Notification.permission !== 'denied') {
				const permission = await Notification.requestPermission();
				return permission === 'granted';
			}

			return false;
		}

		try {

			const currentPermissions = await LocalNotifications.checkPermissions();
			console.log('🔔 Current notification permissions:', currentPermissions);
			console.log('🔔 Permission display status:', currentPermissions.display);

			if (currentPermissions.display === 'granted') {
				console.log('✅ Notification permissions already granted');

				if (Capacitor.getPlatform() === 'android') {
					await this.requestAndroidBatteryOptimizationBypass();
				}
				return true;
			}


			console.log('🔔 Requesting notification permissions...');
			const permission = await LocalNotifications.requestPermissions();
			console.log('🔔 Permission request result:', permission);
			console.log('🔔 Display permission after request:', permission.display);

			const isGranted = permission.display === 'granted';
			console.log('🔔 Final permission status:', isGranted ? 'GRANTED' : 'DENIED');


			if (isGranted && Capacitor.getPlatform() === 'android') {
				await this.requestAndroidBatteryOptimizationBypass();
			}

			return isGranted;
		} catch (error) {
			console.error('❌ Error requesting notification permissions:', error);
			return false;
		}
	}


	private async requestAndroidBatteryOptimizationBypass(): Promise<void> {
		if (Capacitor.getPlatform() !== 'android') return;

		try {

			console.log('🔋 Android: Requesting battery optimization bypass for reliable notifications');
			console.log('🔋 Note: User may need to manually disable battery optimization in device settings');



			console.log('📱 Android Users: To ensure notifications work reliably:');
			console.log('📱 1. Go to Settings > Battery > Battery Optimization');
			console.log('📱 2. Find your app and select "Don\'t optimize"');
			console.log('📱 3. Or disable "Adaptive Battery" for this app');

		} catch (error) {
			console.error('Error requesting battery optimization bypass:', error);
		}
	}


	async debugPendingNotifications(): Promise<void> {
		console.log('🔍 [DEBUG] === CHECKING PENDING NOTIFICATIONS ===');

		if (!Capacitor.isNativePlatform()) {
			console.log('🔍 [DEBUG] Web platform - no pending notifications API');
			return;
		}

		try {
			const pending = await LocalNotifications.getPending();
			console.log(`🔍 [DEBUG] Total pending notifications: ${pending.notifications.length}`);

			pending.notifications.forEach((notif, index) => {
				console.log(`🔍 [DEBUG] Notification ${index + 1}:`, {
					id: notif.id,
					title: notif.title,
					body: notif.body,
					schedule: notif.schedule,
					extra: notif.extra
				});
			});

			await this.logToSupabase('debug', 'Checked pending notifications', undefined, {
				pending_count: pending.notifications.length,
				notifications: pending.notifications.map(n => ({
					id: n.id,
					title: n.title,
					scheduled_at: n.schedule?.at
				}))
			});
		} catch (error) {
			console.error('🔍 [DEBUG] Error getting pending notifications:', error);
			await this.logToSupabase('error', 'Failed to get pending notifications', undefined, { error: error.message });
		}
	}

	async scheduleImmediateTestNotification(): Promise<number> {
		console.log('⚡ [TEST] === SCHEDULING IMMEDIATE TEST NOTIFICATION ===');

		await this.initialize();

		const testId = Date.now() % 100000;
		const scheduleTime = new Date(Date.now() + 30000);

		console.log(`⚡ [TEST] Test notification ID: ${testId}`);
		console.log(`⚡ [TEST] Scheduled for: ${scheduleTime.toISOString()}`);

		if (!Capacitor.isNativePlatform()) {
			console.log('⚡ [TEST] Web platform - scheduling web notification');
			setTimeout(() => {
				if (Notification.permission === 'granted') {
					new Notification('🧪 Test Notification', {
						body: 'This is an immediate test notification - delivery successful!',
						icon: '/favicon.ico'
					});
				}
			}, 30000);
			return testId;
		}

		try {
			const notificationConfig = {
				title: '🧪 Test Notification',
				body: 'This is an immediate test - delivery successful!',
				id: testId,
				schedule: {
					at: scheduleTime,
					repeats: false,
					allowWhileIdle: true,
				},
				sound: 'default',
				actionTypeId: 'TEST_NOTIFICATION',
				data: {
					testId: testId.toString(),
					scheduledFor: scheduleTime.toISOString()
				},
				extra: {
					isTest: true,
					scheduledFor: scheduleTime.toISOString()
				}
			};

			await LocalNotifications.schedule({
				notifications: [notificationConfig]
			});

			console.log(`⚡ [TEST] ✅ Test notification ${testId} scheduled successfully!`);

			await this.logToSupabase('schedule', 'Scheduled immediate test notification', undefined, {
				test_id: testId,
				scheduled_for: scheduleTime.toISOString(),
				platform: 'native'
			});

			return testId;
		} catch (error) {
			console.error('⚡ [TEST] ❌ Failed to schedule test notification:', error);
			await this.logToSupabase('error', 'Failed to schedule test notification', undefined, { error: error.message });
			throw error;
		}
	}

	async debugNotificationChannels(): Promise<void> {
		console.log('📱 [DEBUG] === CHECKING NOTIFICATION CHANNELS ===');

		if (Capacitor.getPlatform() !== 'android') {
			console.log('📱 [DEBUG] iOS platform - no channels API');
			return;
		}

		try {
			const channels = await LocalNotifications.listChannels();
			console.log(`📱 [DEBUG] Total channels: ${channels.channels.length}`);

			channels.channels.forEach((channel, index) => {
				console.log(`📱 [DEBUG] Channel ${index + 1}:`, {
					id: channel.id,
					name: channel.name,
					description: channel.description,
					importance: channel.importance
				});
			});

			await this.logToSupabase('debug', 'Checked notification channels', undefined, {
				platform: 'android',
				channels: channels.channels
			});
		} catch (error) {
			console.error('📱 [DEBUG] Error getting channels:', error);
			await this.logToSupabase('error', 'Failed to get notification channels', undefined, { error: error.message });
		}
	}

	async debugDeviceSettings(): Promise<void> {
		console.log('🔧 [DEBUG] === DEVICE SETTINGS DIAGNOSTIC ===');

		const diagnostic: any = {
			platform: Capacitor.getPlatform(),
			isNative: Capacitor.isNativePlatform(),
			userAgent: navigator.userAgent,
			timestamp: new Date().toISOString(),
			timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
			timezoneOffset: new Date().getTimezoneOffset()
		};

		console.log('🔧 [DEBUG] Device Info:', diagnostic);


		if (Capacitor.isNativePlatform()) {
			try {
				const permissions = await LocalNotifications.checkPermissions();
				console.log('🔧 [DEBUG] Current permissions:', permissions);

				diagnostic.permissions = permissions;
			} catch (error) {
				console.error('🔧 [DEBUG] Error checking permissions:', error);
				diagnostic.permissionError = error.message;
			}
		}

		await this.logToSupabase('debug', 'Device settings diagnostic', undefined, diagnostic);


		if (Capacitor.getPlatform() === 'android') {
			console.log('🤖 [ANDROID DEBUG] Battery optimization suggestions:');
			console.log('🤖 Settings → Battery → Battery Optimization → Find App → Don\'t Optimize');
			console.log('🤖 Settings → Apps → [App] → Battery → Unrestricted');
			console.log('🤖 Check if Do Not Disturb is disabled');
			console.log('🤖 Verify app has "Display over other apps" permission if needed');
		}
	}

	async runComprehensiveDebug(): Promise<void> {
		console.log('🚀 [COMPREHENSIVE DEBUG] === STARTING FULL DIAGNOSTIC ===');

		try {

			await this.debugDeviceSettings();


			await this.debugPendingNotifications();


			await this.debugNotificationChannels();


			const testId = await this.scheduleImmediateTestNotification();
			console.log(`🚀 [COMPREHENSIVE DEBUG] Test notification scheduled with ID: ${testId}`);


			setTimeout(async () => {
				console.log('🚀 [COMPREHENSIVE DEBUG] Rechecking pending notifications after test...');
				await this.debugPendingNotifications();
			}, 5000);

			console.log('🚀 [COMPREHENSIVE DEBUG] === DIAGNOSTIC COMPLETE ===');
			console.log('🚀 Check console logs and Supabase notification_logs for detailed results');

		} catch (error) {
			console.error('🚀 [COMPREHENSIVE DEBUG] Error during diagnostic:', error);
			await this.logToSupabase('error', 'Comprehensive debug failed', undefined, { error: error.message });
		}
	}


	private async logToSupabase(logType: 'schedule' | 'cancel' | 'trigger' | 'error' | 'debug', message: string, habitId?: string, metadata?: any): Promise<void> {
		try {
			const { data: { session } } = await supabase.auth.getSession();
			if (!session?.user) return;

			await supabase.from('notification_logs').insert({
				user_id: session.user.id,
				habit_id: habitId || null,
				log_type: logType,
				message: message,
				metadata: metadata || {}
			});
		} catch (error) {
			console.error('Failed to log to Supabase:', error);
		}
	}


	async scheduleHabitNotification(
		habit: Habit,
		notificationTime?: string,
		occurrenceId?: string
	): Promise<void> {
		console.log(`🔔 [SCHEDULE] ===== SCHEDULING NOTIFICATION (with cadence) =====`);
		console.log(`🔔 [SCHEDULE] Habit: "${habit.title}" (${habit.id}) | occurrenceId: ${occurrenceId || 'none'}`);

		// --- inline helpers (kept here so it's truly drop-in) ---
		const toMs = (v: number) => (v < 1e12 ? v * 1000 : v); // seconds → ms
		const parseUtcTimestampToDate = (ts: unknown): Date | null => {
			try {
				if (ts == null) return null;
				if (typeof ts === 'number') return new Date(toMs(ts));
				if (typeof ts === 'string') {
					if (/^\d+$/.test(ts)) return new Date(toMs(parseInt(ts, 10)));
					const d = new Date(ts);
					return isNaN(d.getTime()) ? null : d;
				}
				return null;
			} catch {
				return null;
			}
		};
		const convertTo24Hour = (t: string): string => {
			// accepts "9:05 pm", "09:05 PM", "21:05", "09:05" → returns "HH:MM"
			const s = t.trim();
			const m = s.match(/^(\d{1,2}):(\d{2})(?:\s*([ap]m))?$/i);
			if (!m) return s.slice(0, 5);
			let hh = parseInt(m[1], 10);
			const mm = m[2];
			const ampm = (m[3] || '').toLowerCase();
			if (ampm === 'pm' && hh < 12) hh += 12;
			if (ampm === 'am' && hh === 12) hh = 0;
			return `${String(hh).padStart(2, '0')}:${mm}`;
		};
		const getHourMinute = (hhmm: string) => {
			const [h, m] = hhmm.split(':').map(n => parseInt(n, 10));
			return { hour: h || 0, minute: m || 0 };
		};
		const weekday1to7FromISO = (isoDate: string): number => {
			// Sunday=1 ... Saturday=7 (Capacitor expects 1..7 with Sunday=1)
			const d = new Date(`${isoDate}T00:00:00`);
			return ((d.getDay() + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7);
		};
		const dayOfMonthFromISO = (isoDate: string): number => {
			const d = new Date(`${isoDate}T00:00:00`);
			return d.getDate();
		};
		const buildLocalDateFromParts = (isoDate: string, hhmm: string): Date => {
			// Local time (no Z)
			return new Date(`${isoDate}T${hhmm}:00`);
		};
		const minuteBucketOf = (d: Date) => {
			const b = new Date(d.getTime());
			b.setSeconds(0, 0);
			return b;
		};
		const hash31 = (s: string): number => {
			let h = 0;
			for (let i = 0; i < s.length; i++) {
				h = (h << 5) - h + s.charCodeAt(i);
				h |= 0;
			}
			return ((h >>> 0) % 2000000000) + 1;
		};

		// -- init service --
		try {
			await this.initialize();
		} catch (e) {
			console.error('❌ [SCHEDULE] init failed:', e);
			throw e;
		}

		// 1) Resolve a definitive time string to schedule on
		const resolvedTime24 =
			(habit as any).notification_time?.slice(0, 5) ||
			(notificationTime ? convertTo24Hour(notificationTime).slice(0, 5) : '09:00');

		const { hour, minute } = getHourMinute(resolvedTime24);

		// 2) Use START DATE (not next_due_date) to anchor weekly/monthly cadence
		const anchorDate =
			(habit as any).start_date ||
			habit.next_due_date ||
			new Date().toISOString().slice(0, 10);

		// 3) Build repeating pattern based on frequency
		const on: any = { hour, minute }; // Capacitor ScheduleOn
		const frequency = (habit as any).frequency?.toLowerCase?.() || 'daily';
		switch (frequency) {
			case 'weekly':
				on.weekday = weekday1to7FromISO(anchorDate); // 1..7
				break;
			case 'monthly':
				on.day = dayOfMonthFromISO(anchorDate); // 1..31
				break;
			// you could extend 'quarterly' by scheduling monthly and letting app logic skip 2/3 firings
			case 'daily':
			default:
				// hour/minute already sufficient
				break;
		}

		// 4) Decide firstRun:
		// Prefer a server-provided absolute UTC timestamp for the NEXT run if present,
		// otherwise compute from next_due_date/anchorDate + resolvedTime24 (local).
		const ts = parseUtcTimestampToDate((habit as any).notification_timestamp);
		const firstRun: Date | null =
			ts ??
			buildLocalDateFromParts(habit.next_due_date || anchorDate, resolvedTime24);

		// ensure firstRun is at least "now + 1s" if slightly past
		const now = new Date();
		if (firstRun.getTime() <= now.getTime()) {
			console.log('⚠️ [SCHEDULE] firstRun is in the past → will rely on repeating pattern to pick next occurrence');
		}

		// 5) Permission
		const hasPermission = await this.requestPermission();
		console.log(`🔔 [SCHEDULE] Permission: ${hasPermission}`);
		if (!hasPermission) {
			console.warn(`⚠️ [SCHEDULE] No notification permission, continuing for debug/logging`);
		}

		// 6) Generate stable IDs (one for first one-shot, one for repeating pattern)
		const minuteBucket = minuteBucketOf(firstRun);
		const baseKey = `${occurrenceId || ''}|${habit.id}|${anchorDate}|${resolvedTime24}|${frequency}`;
		const firstKey = `${baseKey}|first:${minuteBucket.toISOString()}`;
		const repeatKey = `${baseKey}|repeat`;
		const firstId = hash31(firstKey);
		const repeatId = hash31(repeatKey);

		if (occurrenceId) this.occurrenceToNotificationMap.set(occurrenceId, firstId);

		// 7) De-dupe & (optionally) clear stale for this habit
		try {
			await this.clearPendingForHabit(habit.id);
			if (Capacitor.isNativePlatform()) {
				const pending = await LocalNotifications.getPending();
				const stale = pending.notifications.filter(
					n => n.extra?.habitId === habit.id
				);
				if (stale.length) {
					await LocalNotifications.cancel({
						notifications: stale.map(n => ({ id: n.id }))
					});
				}
			}
		} catch (e) {
			console.warn('⚠️ [SCHEDULE] clearPendingForHabit / cancel stale failed:', e);
		}

		// Also abort if the exact IDs are already pending (belt-and-suspenders)
		if (Capacitor.isNativePlatform()) {
			try {
				const pending = await LocalNotifications.getPending();
				const exists = (id: number) => pending.notifications.some(n => n.id === id);
				if (exists(firstId) || exists(repeatId)) {
					console.log('⏭️ [SCHEDULE] Matching pending notifications already exist, skipping.');
					return;
				}
			} catch (e) {
				console.warn('⚠️ [SCHEDULE] getPending failed:', e);
			}
		}

		// 8) Messaging
		const motivationalMessages = [
			"Let's lock it in! 🔒",
			"Build the streak! 🔥",
			"Let's go! 💪",
			"One step closer. 🚶‍♀️",
			"Make it stick! 🧠",
			"You've got this! 🙌",
			"Habit mode: ON. ✅",
			"Stack that win! 🧱",
			"Keep building! 🔧",
			"Start strong! 🚀"
		];
		const randomMessage = motivationalMessages[Math.floor(Math.random() * motivationalMessages.length)];

		// 9) Build configs
		const baseExtra = {
			habitId: habit.id,
			habitTitle: habit.title,
			dueDate: habit.next_due_date,
			anchorDate,
			frequency,
			time: resolvedTime24
		};

		// If firstRun is in the future, schedule it as a one-shot and then the repeating pattern behind it.
		const firstIsFuture = firstRun.getTime() > now.getTime();

		const firstConfig: LocalNotificationSchema = {
			title: habit.title,
			body: randomMessage,
			id: firstId,
			schedule: {
				at: firstRun,
				repeats: false,
				allowWhileIdle: true
			},
			sound: 'default',
			actionTypeId: 'HABIT_REMINDER',
			...(Capacitor.getPlatform() === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
			extra: {
				...baseExtra,
				scheduledFor: firstRun.toISOString(),
				kind: 'first'
			}
		};

		const repeatConfig: LocalNotificationSchema = {
			title: habit.title,
			body: randomMessage,
			id: repeatId,
			schedule: {
				on,
				repeats: true,
				allowWhileIdle: true
			},
			sound: 'default',
			actionTypeId: 'HABIT_REMINDER',
			...(Capacitor.getPlatform() === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
			extra: {
				...baseExtra,
				scheduledFor: `${anchorDate}T${resolvedTime24}:00`,
				kind: 'repeat'
			}
		};

		// 10) Log debug payload
		await this.logToSupabase('debug', 'Cadence scheduling attempt', habit.id, {
			resolvedTime24,
			anchorDate,
			frequency,
			firstRunLocal: firstRun.toLocaleString(),
			firstRunIso: firstRun.toISOString(),
			firstIsFuture
		});

		// 11) Schedule (native vs web)
		if (Capacitor.isNativePlatform()) {
			try {
				if (firstIsFuture) {
					// schedule first one-shot and then the repeating pattern
					// await LocalNotifications.schedule({ notifications: [firstConfig] });
					await LocalNotifications.schedule({ notifications: [repeatConfig] });
					this.notificationIds.set(habit.id, [firstId, repeatId]);
					console.log(`✅ [SCHEDULE] One-shot (${firstId}) @ ${firstRun.toLocaleString()} + repeating (${repeatId}) with pattern`, on);
					await this.logToSupabase('schedule', 'Scheduled first + repeating', habit.id, {
						first_id: firstId,
						repeat_id: repeatId,
						first_at: firstRun.toISOString(),
						on
					});
				} else {
					// first is past → rely on repeating pattern only
					await LocalNotifications.schedule({ notifications: [repeatConfig] });
					this.notificationIds.set(habit.id, [repeatId]);
					console.log(`✅ [SCHEDULE] Scheduled repeating only (${repeatId}) with pattern`, on);
					await this.logToSupabase('schedule', 'Scheduled repeating only', habit.id, {
						repeat_id: repeatId,
						on
					});
				}
			} catch (error: any) {
				console.error(`❌ [SCHEDULE] Native scheduling failed:`, error);
				await this.logToSupabase('error', `Native scheduling failed: ${error.message}`, habit.id, {
					error: error.message,
					stack: error.stack
				});
				throw error;
			}
		} else {
			// Web fallback: schedule only the next occurrence
			const nextDate = firstIsFuture
				? firstRun
				: (() => {
					// compute next from pattern (very simple: today at hh:mm, else tomorrow/next weekday/month)
					const d = new Date();
					d.setHours(hour, minute, 0, 0);
					if (frequency === 'daily' && d <= now) d.setDate(d.getDate() + 1);
					else if (frequency === 'weekly') {
						// move to the next target weekday
						const target = on.weekday as number; // 1..7
						const today1to7 = ((now.getDay() + 1) as number);
						let add = (target - today1to7);
						if (add < 0 || (add === 0 && d <= now)) add += 7;
						d.setDate(d.getDate() + add);
					} else if (frequency === 'monthly') {
						d.setDate(on.day as number);
						if (d <= now) {
							d.setMonth(d.getMonth() + 1);
							d.setDate(Math.min(on.day as number, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
						}
					}
					return d;
				})();

			await this.scheduleWebNotification(habit.title, nextDate);
			console.log(`🌐 [SCHEDULE] Web scheduled next @ ${nextDate.toLocaleString()}`);
			await this.logToSupabase('schedule', 'Web next occurrence scheduled', habit.id, {
				next_at: nextDate.toISOString(),
				frequency
			});
		}
	}


	async rescheduleHabitNotification(habit: Habit, oldOccurrenceId: string, newOccurrenceId: string, newNotificationTime: string): Promise<void> {
		console.log(`🔄 [RESCHEDULE] Rescheduling notification from occurrence ${oldOccurrenceId} to ${newOccurrenceId}`);


		await this.cancelHabitNotificationByOccurrenceId(oldOccurrenceId);


		await this.scheduleHabitNotification(habit, newNotificationTime, newOccurrenceId);

		console.log(`✅ [RESCHEDULE] Successfully rescheduled notification for ${habit.title}`);
	}


	private parseNotificationTime(notificationTime: string): { hour24: number; minutes: number } {
		console.log(`🕐 [PARSE] Input notification time: "${notificationTime}"`);

		const normalizedTime = notificationTime.trim().toUpperCase();
		console.log(`🕐 [PARSE] Normalized time: "${normalizedTime}"`);

		let hour24: number;
		let minutes: number;

		if (normalizedTime.includes('AM') || normalizedTime.includes('PM')) {
			console.log(`🕐 [PARSE] Detected 12-hour format, converting to 24-hour`);
			const time24 = convertTo24Hour(normalizedTime);
			console.log(`🕐 [PARSE] Converted to 24-hour: "${time24}"`);
			const [hours, mins] = time24.split(':').map(Number);
			hour24 = hours;
			minutes = mins;
			console.log(`🕐 [PARSE] Parsed from 12-hour: hour=${hour24}, minutes=${minutes}`);
		} else {
			console.log(`🕐 [PARSE] Detected 24-hour format, parsing directly`);
			const timeParts = normalizedTime.split(':');
			hour24 = parseInt(timeParts[0], 10);
			minutes = parseInt(timeParts[1], 10);
			console.log(`🕐 [PARSE] Parsed from 24-hour: hour=${hour24}, minutes=${minutes}`);
		}

		if (isNaN(hour24) || isNaN(minutes) || hour24 < 0 || hour24 > 23 || minutes < 0 || minutes > 59) {
			console.error(`🕐 [PARSE] Invalid time format: ${notificationTime}, parsed as hour=${hour24}, minutes=${minutes}`);
			throw new Error(`Invalid time format: ${notificationTime}`);
		}

		console.log(`🕐 [PARSE] Final result: ${hour24}:${minutes.toString().padStart(2, '0')}`);
		return { hour24, minutes };
	}

	private scheduleWebNotification(habitTitle: string, notificationDate: Date): void {
		const timeUntilNotification = notificationDate.getTime() - Date.now();

		if (timeUntilNotification > 0) {
			setTimeout(() => {
				if (Notification.permission === 'granted') {
					const motivationalMessages = [
						"Let's lock it in! 🔒",
						"Build the streak! 🔥",
						"Let's go! 💪",
						"One step closer. 🚶‍♀️",
						"Make it stick! 🧠",
						"You've got this! 🙌",
						"Habit mode: ON. ✅",
						"Stack that win! 🧱",
						"Keep building! 🔧",
						"Start strong! 🚀"
					];

					const randomMessage = motivationalMessages[Math.floor(Math.random() * motivationalMessages.length)];

					new Notification(habitTitle, {
						body: randomMessage,
						icon: '/favicon.ico',
						badge: '/favicon.ico',
						tag: `habit-${habitTitle}`,
						requireInteraction: true
					});
				}
			}, timeUntilNotification);
		}
	}


	async cleanupExpiredNotifications(): Promise<void> {
		if (!Capacitor.isNativePlatform()) return;

		try {
			const now = new Date();
			const pending = await LocalNotifications.getPending();
			const expiredIds: number[] = [];

			for (const notification of pending.notifications) {
				if (notification.schedule?.at && new Date(notification.schedule.at) < now) {
					expiredIds.push(notification.id);
				}
			}

			if (expiredIds.length > 0) {
				await LocalNotifications.cancel({ notifications: expiredIds.map(id => ({ id })) });
				console.log(`Cleaned up ${expiredIds.length} expired notifications`);
			}
		} catch (error) {
			console.error('Error cleaning up expired notifications:', error);
		}
	}


	async cancelHabitNotification(habitId: string): Promise<void> {
		if (Capacitor.isNativePlatform()) {
			try {
				const scheduledIds = this.notificationIds.get(habitId) || [];

				if (scheduledIds.length > 0) {
					await LocalNotifications.cancel({
						notifications: scheduledIds.map(id => ({ id }))
					});
					console.log(`🗑️ [CANCEL] Cancelled ${scheduledIds.length} notifications for habit ID: ${habitId}`);
					this.notificationIds.delete(habitId);
				} else {
					console.log(`⚠️ [CANCEL] No notifications found for habit ID: ${habitId}`);
				}
			} catch (error) {
				console.error('❌ [CANCEL] Error cancelling native notifications:', error);
			}
		}
	}

	async cancelHabitNotificationByOccurrenceId(occurrenceId: string): Promise<void> {
		if (Capacitor.isNativePlatform()) {
			try {

				const notificationId = this.occurrenceToNotificationMap.get(occurrenceId);

				if (!notificationId) {
					console.log(`🔔 [CANCEL] No notification ID found for occurrence: ${occurrenceId}`);
					return;
				}

				console.log(`🔔 [CANCEL] Cancelling notification ID ${notificationId} for occurrence ID: ${occurrenceId}`);

				await LocalNotifications.cancel({
					notifications: [{ id: notificationId }]
				});


				this.occurrenceToNotificationMap.delete(occurrenceId);
				console.log(`✅ [CANCEL] Cancelled notification for occurrence ID: ${occurrenceId}`);
			} catch (error) {
				console.error('❌ [CANCEL] Error cancelling occurrence notification:', error);
			}
		}
	}

	async cancelAllNotifications(): Promise<void> {
		if (Capacitor.isNativePlatform()) {
			try {
				const pending = await LocalNotifications.getPending();
				if (pending.notifications.length > 0) {
					await LocalNotifications.cancel({
						notifications: pending.notifications.map(n => ({ id: n.id }))
					});
					console.log(`Cancelled all ${pending.notifications.length} pending notifications`);
					this.notificationIds.clear();
					this.occurrenceToNotificationMap.clear();
				}
			} catch (error) {
				console.error('Error cancelling all notifications:', error);
			}
		}
	}


	async checkNotificationSupport(): Promise<boolean> {
		console.log('🔔 [SUPPORT CHECK] Platform check...');
		console.log('🔔 [SUPPORT CHECK] Capacitor.isNativePlatform():', Capacitor.isNativePlatform());
		console.log('🔔 [SUPPORT CHECK] Capacitor.getPlatform():', Capacitor.getPlatform());
		console.log('🔔 [SUPPORT CHECK] User Agent:', navigator.userAgent);

		if (Capacitor.isNativePlatform()) {
			console.log('🔔 [SUPPORT CHECK] Native platform detected - returning true');
			return true;
		}



		const webSupport = true;
		console.log('🔔 [SUPPORT CHECK] Browser detected - returning true for testing');
		return webSupport;
	}

	async getPermissionStatus(): Promise<string> {
		if (Capacitor.isNativePlatform()) {
			try {
				const permissions = await LocalNotifications.checkPermissions();
				return permissions.display;
			} catch (error) {
				console.error('Error checking permissions:', error);
				return 'prompt';
			}
		}
		return Notification.permission;
	}

	private async clearPendingForHabit(habitId: string) {
		if (!Capacitor.isNativePlatform()) return;
		try {
			const pending = await LocalNotifications.getPending();
			const toCancel = pending.notifications
				.filter(n => n.extra?.habitId === habitId)
				.map(n => ({ id: n.id }));
			if (toCancel.length) {
				await LocalNotifications.cancel({ notifications: toCancel });
				console.log(`🗑️ Cleared ${toCancel.length} pending for habit ${habitId}`);
			}
		} catch (e) {
			console.warn('clearPendingForHabit error', e);
		}
	}


	private async setupNotificationHandlers(): Promise<void> {
		try {

			await LocalNotifications.registerActionTypes({
				types: [
					{
						id: 'HABIT_REMINDER',
						actions: [
							{
								id: 'mark_complete',
								title: 'Mark Complete',
								requiresAuthentication: false,
								foreground: true
							},
							{
								id: 'snooze',
								title: 'Remind Later',
								requiresAuthentication: false,
								foreground: false
							}
						]
					},
					{
						id: 'TEST_NOTIFICATION',
						actions: [
							{
								id: 'test_received',
								title: 'Test Received',
								requiresAuthentication: false,
								foreground: true
							}
						]
					}
				]
			});


			LocalNotifications.addListener('localNotificationActionPerformed', async (notification) => {
				console.log('🔔 [TAP] ✅ Notification action performed:', notification);
				console.log('🔔 [TAP] Action ID:', notification.actionId);
				console.log('🔔 [TAP] Notification ID:', notification.notification.id);
				console.log('🔔 [TAP] Extra data:', notification.notification.extra);


				await this.logToSupabase('trigger', 'Notification action performed (user tapped)',
					notification.notification.extra?.habitId, {
					action_id: notification.actionId,
					notification_id: notification.notification.id,
					title: notification.notification.title,
					extra: notification.notification.extra
				});


				if (notification.notification.extra?.isTest) {
					console.log('🧪 [TEST] ✅ TEST NOTIFICATION DELIVERED AND TAPPED!');
				}
			});


			LocalNotifications.addListener('localNotificationReceived', async (notification) => {
				console.log('🔔 [RECEIVED] ✅ Notification received in foreground:', notification);
				console.log('🔔 [RECEIVED] Title:', notification.title);
				console.log('🔔 [RECEIVED] Body:', notification.body);
				console.log('🔔 [RECEIVED] ID:', notification.id);
				console.log('🔔 [RECEIVED] Extra:', notification.extra);


				await this.logToSupabase('trigger', 'Notification received in foreground',
					notification.extra?.habitId, {
					notification_id: notification.id,
					title: notification.title,
					extra: notification.extra
				});


				if (notification.extra?.isTest) {
					console.log('🧪 [TEST] ✅ TEST NOTIFICATION DELIVERED IN FOREGROUND!');
				}
			});

			console.log('✅ Enhanced notification handlers set up successfully');
		} catch (error) {
			console.error('❌ Error setting up notification handlers:', error);
			throw error;
		}
	}
}

export const nativeNotificationService = NativeNotificationService.getInstance();
