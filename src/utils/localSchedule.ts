// utils/localSchedule.ts
export function buildLocalDateFromParts(isoDate: string, time24: string): Date {
	const [y, m, d] = isoDate.split('-').map(Number);
	const [h, min] = time24.slice(0, 5).split(':').map(Number);
	return new Date(y, (m - 1), d, h, min, 0, 0); // ← local-time constructor
}

export function getHourMinute(time24: string): { hour: number; minute: number } {
	const [h, m] = time24.slice(0, 5).split(':').map(Number);
	return { hour: h, minute: m };
}

export function weekday1to7FromISO(isoDate: string): number {
	// JS: 0=Sun .. 6=Sat → Capacitor: 1=Sun .. 7=Sat
	const js = new Date(isoDate + 'T00:00:00').getDay();
	return (js === 0 ? 1 : js + 1);
}

export function dayOfMonthFromISO(isoDate: string): number {
	return Number(isoDate.slice(8, 10));
}
