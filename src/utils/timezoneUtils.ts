


export const parseLocalDate = (dateString: string): Date => {
  if (!dateString) return new Date();
  
  
  if (typeof dateString === 'string' && dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day); 
  }
  
  
  if (dateString.includes('T')) {
    return new Date(dateString);
  }
  
  return new Date(dateString);
};


export const formatLocalDate = (date: Date): string => {
  if (!date || isNaN(date.getTime())) {
    return new Date().toLocaleDateString('en-CA'); 
  }
  
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};


export const createLocalDateTime = (dateString: string, hour: number, minute: number): Date => {
  const localDate = parseLocalDate(dateString);
  const dateTime = new Date(localDate);
  dateTime.setHours(hour, minute, 0, 0);
  return dateTime;
};


export const getTimezoneInfo = () => {
  const now = new Date();
  return {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    offset: now.getTimezoneOffset(),
    offsetHours: now.getTimezoneOffset() / 60,
    localTime: now.toLocaleString(),
    utcTime: now.toISOString(),
    localTimeString: now.toLocaleTimeString('en-US', { hour12: false }),
    localDateString: now.toLocaleDateString('en-CA') 
  };
};


export const formatTimeForDisplay = (timeString: string): string => {
  if (!timeString) return '';
  
  
  const [hours, minutes] = timeString.split(':').map(Number);
  
  
  const today = new Date();
  today.setHours(hours, minutes, 0, 0);
  
  
  return today.toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true 
  });
};