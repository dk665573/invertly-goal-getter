
export const formatTime12Hour = (time24: string) => {
  const [hours, minutes] = time24.split(':');
  const hour24 = parseInt(hours, 10);
  const hour12 = hour24 % 12 || 12;
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  return `${hour12.toString()}:${minutes} ${ampm}`;
};

export const convertTo24Hour = (time12h: string) => {
  const [time, modifier] = time12h.split(' ');
  let [hours, minutes] = time.split(':');
  
  // Handle 12 AM (midnight) and 12 PM (noon) correctly
  if (modifier === 'AM') {
    if (hours === '12') {
      hours = '00'; // 12 AM = 00:xx
    }
  } else if (modifier === 'PM') {
    if (hours !== '12') {
      hours = (parseInt(hours, 10) + 12).toString(); // 1 PM = 13:xx, 11 PM = 23:xx
    }
    // 12 PM stays as 12:xx
  }
  
  return `${hours.padStart(2, '0')}:${minutes}`;
};

export const generateTimeOptions = () => {
  const times = [];
  for (let hour = 6; hour <= 23; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      let displayHour = hour % 12;
      displayHour = displayHour ? displayHour : 12;
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const minuteStr = minute.toString().padStart(2, '0');
      const timeString = `${displayHour.toString()}:${minuteStr} ${ampm}`;
      times.push(timeString);
    }
  }
  return times;
};

export const formatDueDate = (dueDateStr: string) => {
  const dueDate = new Date(dueDateStr);
  const today = new Date();
  const diffTime = dueDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays === -1) return "Yesterday";
  if (diffDays < 0) return `${Math.abs(diffDays)} days overdue`;
  if (diffDays <= 7) return `In ${diffDays} days`;
  
  return dueDate.toLocaleDateString();
};

// Helper function to parse date strings as local dates (not UTC)
export const parseLocalDate = (dateString: string): Date => {
  if (!dateString) return new Date();
  
  // If it's already a YYYY-MM-DD format, parse it as local date
  if (typeof dateString === 'string' && dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day); // month is 0-indexed in Date constructor
  }
  
  return new Date(dateString);
};

// Helper function to format date as YYYY-MM-DD in local timezone
export const formatLocalDate = (date: Date): string => {
  if (!date || isNaN(date.getTime())) return new Date().toLocaleDateString('en-CA');
  
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};
