/**
 * Security utilities and input validation functions
 */

/**
 * Sanitizes HTML content to prevent XSS attacks
 */
export const sanitizeHtml = (input: string): string => {
  if (!input || typeof input !== 'string') return '';
  
  // Basic HTML entity encoding
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Validates email format
 */
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 320; // RFC 5321 limit
};

/**
 * Validates password strength
 */
export const isValidPassword = (password: string): { isValid: boolean; message?: string } => {
  if (password.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long' };
  }
  
  if (password.length > 128) {
    return { isValid: false, message: 'Password must be less than 128 characters' };
  }
  
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  
  if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
    return { 
      isValid: false, 
      message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number' 
    };
  }
  
  return { isValid: true };
};

/**
 * Sanitizes user input for database storage
 */
export const sanitizeInput = (input: string, maxLength: number = 500): string => {
  if (!input || typeof input !== 'string') return '';
  
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ''); // Remove control characters
};

/**
 * Validates habit title input
 */
export const validateHabitTitle = (title: string): { isValid: boolean; message?: string } => {
  const sanitized = sanitizeInput(title, 200);
  
  if (sanitized.length < 3) {
    return { isValid: false, message: 'Habit title must be at least 3 characters long' };
  }
  
  if (sanitized.length > 200) {
    return { isValid: false, message: 'Habit title must be less than 200 characters' };
  }
  
  return { isValid: true };
};

/**
 * Validates goal input
 */
export const validateGoal = (goal: string): { isValid: boolean; message?: string } => {
  const sanitized = sanitizeInput(goal, 1000);
  
  if (sanitized.length < 10) {
    return { isValid: false, message: 'Goal must be at least 10 characters long' };
  }
  
  if (sanitized.length > 1000) {
    return { isValid: false, message: 'Goal must be less than 1000 characters' };
  }
  
  return { isValid: true };
};

/**
 * Rate limiting helper (client-side tracking)
 */
export const createRateLimiter = (maxRequests: number, windowMs: number) => {
  const requests: number[] = [];
  
  return (): boolean => {
    const now = Date.now();
    
    // Remove old requests outside the window
    while (requests.length > 0 && requests[0] <= now - windowMs) {
      requests.shift();
    }
    
    // Check if we've exceeded the limit
    if (requests.length >= maxRequests) {
      return false;
    }
    
    // Add current request
    requests.push(now);
    return true;
  };
};

/**
 * Security headers for enhanced protection
 */
export const getSecurityHeaders = () => ({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
});