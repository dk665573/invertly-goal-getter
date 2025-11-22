// Capacitor Local Notifications, duplicate-proof scheduling for Habits
// Works in LOCAL TIME. No Supabase realtime listeners. No background logs.

import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

import type { Habit } from "@/components/habit-tracker/types";


// --- Small helpers -----------------------------------------------------------

const isNative = () => Capacitor.isNativePlatform();

const hash = (s: string) => {
	// stable 31-bit int hash for string IDs (habit.id is uuid)
	let h = 5381;
	for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
	return Math.abs(h >>> 0); // positive int
};

const ymdToParts = (ymd: string) => {
	// "YYYY-MM-DD" -> { y,m,d }
	const y = Number(ymd.slice(0, 4));
	const m = Number(ymd.slice(5, 7));
	const d = Number(ymd.slice(8, 10));
	return { y, m, d };
};

const hhmmssToParts = (hhmmss: string) => {
	const [hh, mm, ss = "00"] = hhmmss.slice(0, 8).split(":");
	return { H: Number(hh), M: Number(mm), S: Number(ss) };
};

const toLocalDate = (ymd: string, hhmmss: string) => {
	const { y, m, d } = ymdToParts(ymd);
	const { H, M, S } = hhmmssToParts(hhmmss);
	return new Date(y, m - 1, d, H, M, S, 0); // LOCAL time
};

const weekday1to7 = (date: Date) => {
	// Capacitor uses 1..7 (Sun=1 ... Sat=7)
	const js = date.getDay(); // 0..6 (Sun=0)
	return js === 0 ? 1 : js + 1;
};

const sameDayOrAfterNow = (dt: Date) => dt.getTime() > Date.now();

// Deterministic IDs (numbers, required by plugin)
const repeatIdFor = (habitId: string) => hash(`habit:${habitId}:repeat`);
const firstIdFor = (habitId: string, firstKey: string) =>
	hash(`habit:${habitId}:first:${firstKey}`);




// --- Public API --------------------------------------------------------------

export const HabitNotifications = {
	async permission() {
		if (!isNative()) return "granted"; // treat web as no-op success
		const r = await LocalNotifications.requestPermissions();
		// r.display is "granted" | "denied" | "prompt"
		return r.display;
	},

	async ensurePermission(): Promise<boolean> {
		if (!isNative()) return true;
		const r = await LocalNotifications.requestPermissions();
		console.log('r', r);
		return r.display === 'granted';
	},

	async getPendingIds(): Promise<number[]> {
		if (!isNative()) return [];
		const res = await LocalNotifications.getPending();
		return (res.notifications || []).map((n) => n.id);
	},

	async cancelForHabit(habitId: string) {
		if (!isNative()) return;

		// cancel repeat + any firsts we can predict
		const ids = new Set<number>();
		ids.add(repeatIdFor(habitId));
		// We don't know prior "first" keys; let plugin clear all IDs with our prefix by brute-force check:
		const pending = await this.getPendingIds();
		pending.forEach((id) => {
			// cheap heuristic: our hashes are deterministic; can't reverse.
			// But we also store a tag in extra to help: we'll cancel by matching extra.habitId below
		});

		// Safer: inspect pending including extra.habitId (requires reading full objects)

		const full = await LocalNotifications.getPending();
		full.notifications?.forEach((n) => {
			const h = (n.extra as any)?.habitId;
			if (h === habitId) ids.add(n.id);
		});

		if (ids.size) {
			await LocalNotifications.cancel({ notifications: [...ids].map((id) => ({ id })) });
		}
	},

	/**
	 * Schedules notifications for a habit:
	 * - one-shot "first" if the first occurrence is still in the future
	 * - a "repeat" notification (daily/weekly/monthly)
	 * Duplicate-proof via deterministic IDs and pending check.
	 */
	async scheduleForHabit(habit: Habit) {



		if (!habit?.is_active) return;
		if (!habit.notification_time || !habit.next_due_date) return;

		const perm = await this.permission();
		if (perm !== "granted") {
			const ok = await this.ensurePermission();
			if (!ok) return;
		}
		if (!isNative()) return;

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


		// First occurrence in LOCAL time from next_due_date + notification_time
		const firstLocal = toLocalDate(habit.next_due_date, habit.notification_time);

		const now = new Date();
		const isSameCalendarDay = (a: Date, b: Date) =>
			a.getFullYear() === b.getFullYear() &&
			a.getMonth() === b.getMonth() &&
			a.getDate() === b.getDate();

		const freqRaw = habit.frequency || "daily";
		const freq = freqRaw.toLowerCase();
		// Treat anything except "once" (or similar) as repeating
		const isNonRepeating =
			freq === "once" || freq === "one_time" || freq === "one-time";

		const hour = firstLocal.getHours();
		const minute = firstLocal.getMinutes();

		type OnSpec = { hour: number; minute: number; weekday?: number; day?: number };
		const on: OnSpec = { hour, minute };

		const repeats = true as const;

		// 🔁 Build a repeat schedule using ONLY `on + repeats`
		// (Avoid `every: "day"` which is unreliable with a fixed time.)
		let repeatSchedule: any;
		if (freq === "daily") {
			repeatSchedule = { on: { hour, minute }, repeats };
		} else if (freq === "weekly") {
			repeatSchedule = { on: { weekday: weekday1to7(firstLocal), hour, minute }, repeats };
		} else {
			// monthly/quarterly/etc → pin to day-of-month at HH:MM
			repeatSchedule = { on: { day: firstLocal.getDate(), hour, minute }, repeats };
		}

		// Duplicate-proofing: skip if repeat already exists
		const repeatId = repeatIdFor(habit.id);
		const pending = await this.getPendingIds();
		const hasRepeat = pending.includes(repeatId);

		// Common payload
		const common = {
			title: randomMessage || "Habit reminder",
			body: "Time to complete your habit.",
			extra: { habitId: habit.id, frequency: freq },
			sound: undefined as any,
			actionTypeId: undefined as any,
			smallIcon: undefined as any,
			largeIcon: undefined as any,
			// Helps Android 8+ use the right channel if you've created it
			channelId: "habit-reminders",
		};

		const toSchedule: any[] = [];

		// 1) One-shot "first"
		// We ONLY schedule this if:
		// - it's in the future, AND
		// - EITHER this is a non-repeating habit
		//   OR the first date is NOT today (to avoid double firing with the repeat)
		const shouldScheduleFirst =
			sameDayOrAfterNow(firstLocal) &&
			(isNonRepeating || !isSameCalendarDay(firstLocal, now));

		if (shouldScheduleFirst) {
			const firstKey = [
				firstLocal.getFullYear(),
				String(firstLocal.getMonth() + 1).padStart(2, "0"),
				String(firstLocal.getDate()).padStart(2, "0"),
				String(hour).padStart(2, "0"),
				String(minute).padStart(2, "0"),
			].join("");

			const firstId = firstIdFor(habit.id, firstKey);
			if (!pending.includes(firstId)) {
				toSchedule.push({
					id: firstId,
					...common,
					schedule: { at: firstLocal },
				});
			}
		}


		// 2) Repeating schedule (ensures tomorrow/next occurrences)
		if (!hasRepeat) {
			toSchedule.push({
				id: repeatId,
				...common,
				schedule: repeatSchedule,
			});
		}


		if (toSchedule.length) {
			await LocalNotifications.schedule({ notifications: toSchedule });
			// Optional sanity log
			const dbg = await LocalNotifications.getPending();
			console.log("[LN] pending after schedule:", dbg.notifications?.map(n => ({ id: n.id, schedule: n.schedule, extra: n.extra })));
		}
	},


	async rescheduleForHabit(habit: Habit) {
		await this.cancelForHabit(habit.id);
		await this.scheduleForHabit(habit);
	},

	/**
	 * Reconcile on app start:
	 * - ensures permission
	 * - reads habits from DB (only once)
	 * - checks pending and schedules missing ones
	 */
	async reconcileAllForUser(habits: Habit[]) {
		if (isNative()) await this.ensurePermission();


		console.log('habits', habits);
		// Only active habits with time + next date
		const list = habits.filter(
			(h) => h.is_active && !!h.notification_time && !!h.next_due_date
		);

		// Schedule each defensively (service is idempotent)
		for (const h of list) {
			// If first date is in the past, we still create the REPEAT;
			// scheduleForHabit handles that.
			await this.scheduleForHabit(h);
			// tiny gap to avoid back-to-back plugin calls on low-end devices
			await new Promise((r) => setTimeout(r, 40));
		}
	},
};
