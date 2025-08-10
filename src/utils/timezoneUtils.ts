/**
 * Timezone utilities for handling local date/time operations
 * Ensures consistent timezone handling across the application
 */

/**
 * Parse a YYYY-MM-DD date string as a local date (not UTC)
 * This prevents timezone shift issues when working with date-only strings
 */
export const parseLocalDate = (dateString: string): Date => {
  if (!dateString) return new Date();
  
  // If it's a YYYY-MM-DD format, parse as local date
  if (typeof dateString === 'string' && dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day); // month is 0-indexed
  }
  
  // If it contains time info, use regular Date parsing
  if (dateString.includes('T')) {
    return new Date(dateString);
  }
  
  return new Date(dateString);
};

/**
 * Format a Date object as YYYY-MM-DD in local timezone
 * Avoids timezone shifts that occur with toISOString()
 */
export const formatLocalDate = (date: Date): string => {
  if (!date || isNaN(date.getTime())) {
    return new Date().toLocaleDateString('en-CA'); // en-CA gives YYYY-MM-DD format
  }
  
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

/**
 * Create a Date object at a specific time on a given date (all in local timezone)
 * This ensures notifications are scheduled for the correct local time
 */
export const createLocalDateTime = (dateString: string, hour: number, minute: number): Date => {
  const localDate = parseLocalDate(dateString);
  const dateTime = new Date(localDate);
  dateTime.setHours(hour, minute, 0, 0);
  return dateTime;
};

/**
 * Get the user's timezone info for debugging
 */
export const getTimezoneInfo = () => {
  const now = new Date();
  return {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    offset: now.getTimezoneOffset(),
    offsetHours: now.getTimezoneOffset() / 60,
    localTime: now.toLocaleString(),
    utcTime: now.toISOString(),
    localTimeString: now.toLocaleTimeString('en-US', { hour12: false }),
    localDateString: now.toLocaleDateString('en-CA') // YYYY-MM-DD format
  };
};

/**
 * Convert a time string (HH:MM or HH:MM:SS) to user's local time for display
 * This ensures time displays consistently in the user's timezone
 */
export const formatTimeForDisplay = (timeString: string): string => {
  if (!timeString) return '';
  
  // Parse the time string
  const [hours, minutes] = timeString.split(':').map(Number);
  
  // Create a date object for today with the given time
  const today = new Date();
  today.setHours(hours, minutes, 0, 0);
  
  // Return formatted time in user's locale
  return today.toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true 
  });
};