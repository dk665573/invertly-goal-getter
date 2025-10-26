import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { BUILD_INFO } from '@/config/buildInfo';

export interface DiagnosticSnapshot {
  // Build info
  buildTimestamp: string;
  buildId: string;
  codeVersion: string;
  commitHash: string;
  features: readonly string[];
  
  // Platform
  platform: string;
  isNativePlatform: boolean;
  
  // Device
  bundleId: string;
  
  // Capacitor
  capacitorVersion: string;
  
  // RevenueCat SDK
  rcSdkVersion: string;
  rcPluginAvailable: boolean;
  
  // User
  userId?: string;
  userEmail?: string;
  
  // Network
  isOnline: boolean;
  connectionType: string;
  
  // Timestamp
  snapshotTimestamp: string;
}

export interface MethodCallLog {
  method: string;
  timestamp: number;
  parameters?: any;
  duration?: number;
  success?: boolean;
  result?: any;
  error?: any;
}

export interface ErrorClassification {
  category: string;
  suggestedFix: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  documentation?: string;
}

class DiagnosticLogger {
  private methodCallLogs: MethodCallLog[] = [];
  private readonly MAX_LOGS = 100;

  /**
   * Capture comprehensive diagnostic snapshot
   */
  async captureSnapshot(): Promise<DiagnosticSnapshot> {
    const { data: { user } } = await supabase.auth.getUser();
    
    // Get connection type if available
    let connectionType = 'unknown';
    if ('connection' in navigator) {
      const conn = (navigator as any).connection;
      connectionType = conn?.effectiveType || conn?.type || 'unknown';
    }

    const snapshot: DiagnosticSnapshot = {
      // Build info
      buildTimestamp: BUILD_INFO.BUILD_TIMESTAMP,
      buildId: BUILD_INFO.BUILD_ID,
      codeVersion: BUILD_INFO.CODE_VERSION,
      commitHash: BUILD_INFO.COMMIT_HASH,
      features: BUILD_INFO.FEATURES,
      
      // Platform
      platform: Capacitor.getPlatform(),
      isNativePlatform: Capacitor.isNativePlatform(),
      
      // Device
      bundleId: 'com.invertly.goaltracker',
      
      // Capacitor - version from package would be ideal but hardcode for now
      capacitorVersion: '7.4.2',
      
      // RevenueCat SDK
      rcSdkVersion: '11.2.6',
      rcPluginAvailable: Capacitor.isNativePlatform(),
      
      // User
      userId: user?.id,
      userEmail: user?.email,
      
      // Network
      isOnline: navigator.onLine,
      connectionType,
      
      // Timestamp
      snapshotTimestamp: new Date().toISOString()
    };

    return snapshot;
  }

  /**
   * Log method call (before execution)
   */
  logMethodStart(method: string, parameters?: any): number {
    const timestamp = Date.now();
    const log: MethodCallLog = {
      method,
      timestamp,
      parameters: this.sanitizeParameters(parameters)
    };
    
    this.methodCallLogs.push(log);
    if (this.methodCallLogs.length > this.MAX_LOGS) {
      this.methodCallLogs.shift();
    }
    
    console.log(`[DiagnosticLogger] 🔵 ${method} started`, parameters ? { parameters: log.parameters } : '');
    return timestamp;
  }

  /**
   * Log method call success (after execution)
   */
  logMethodSuccess(method: string, startTimestamp: number, result?: any) {
    const duration = Date.now() - startTimestamp;
    const log = this.methodCallLogs.find(l => l.method === method && l.timestamp === startTimestamp);
    
    if (log) {
      log.duration = duration;
      log.success = true;
      log.result = this.sanitizeResult(result);
    }
    
    console.log(`[DiagnosticLogger] ✅ ${method} completed in ${duration}ms`, result ? { result: this.sanitizeResult(result) } : '');
  }

  /**
   * Log method call failure (after error)
   */
  logMethodError(method: string, startTimestamp: number, error: any) {
    const duration = Date.now() - startTimestamp;
    const log = this.methodCallLogs.find(l => l.method === method && l.timestamp === startTimestamp);
    
    if (log) {
      log.duration = duration;
      log.success = false;
      log.error = this.sanitizeError(error);
    }
    
    console.error(`[DiagnosticLogger] ❌ ${method} failed after ${duration}ms`, { error: this.sanitizeError(error) });
  }

  /**
   * Get recent method call logs
   */
  getMethodCallLogs(limit?: number): MethodCallLog[] {
    return limit ? this.methodCallLogs.slice(-limit) : [...this.methodCallLogs];
  }

  /**
   * Classify error and provide suggested fix
   */
  classifyError(error: any): ErrorClassification {
    const errorStr = JSON.stringify(error).toLowerCase();
    const message = error?.message?.toLowerCase() || '';

    // API Key Invalid
    if (message.includes('api key') || message.includes('invalid key') || message.includes('unauthorized')) {
      return {
        category: 'API_KEY_INVALID',
        suggestedFix: 'Verify RC_IOS_API_KEY in SubscriptionContext.tsx matches your RevenueCat dashboard',
        severity: 'critical',
        documentation: 'https://www.revenuecat.com/docs/getting-started/installation'
      };
    }

    // SDK Not Found
    if (message.includes('purchases is not defined') || message.includes('revenuecat') && message.includes('not found')) {
      return {
        category: 'SDK_NOT_FOUND',
        suggestedFix: 'Run: npm install @revenuecat/purchases-capacitor && npx cap sync ios',
        severity: 'critical',
        documentation: 'https://www.revenuecat.com/docs/capacitor'
      };
    }

    // Timeout Loading Offerings
    if (message.includes('timeout') || message.includes('timed out')) {
      return {
        category: 'TIMEOUT_LOADING_OFFERINGS',
        suggestedFix: 'Check RevenueCat dashboard: Are products linked? Is an offering set as CURRENT?',
        severity: 'high',
        documentation: 'https://www.revenuecat.com/docs/entitlements'
      };
    }

    // Network Error
    if (message.includes('network') || message.includes('offline') || message.includes('connection')) {
      return {
        category: 'NETWORK_ERROR',
        suggestedFix: 'Device offline or firewall blocking api.revenuecat.com',
        severity: 'medium'
      };
    }

    // No Active Offering
    if (message.includes('no current offering') || message.includes('offering') && message.includes('null')) {
      return {
        category: 'NO_ACTIVE_OFFERING',
        suggestedFix: 'Create "default" offering in RevenueCat dashboard and set it as CURRENT',
        severity: 'high',
        documentation: 'https://www.revenuecat.com/docs/entitlements'
      };
    }

    // User Cancelled
    if (error?.userCancelled || message.includes('user cancel')) {
      return {
        category: 'USER_CANCELLED',
        suggestedFix: 'User cancelled the purchase flow (not an error)',
        severity: 'low'
      };
    }

    // Configuration Error
    if (message.includes('configuration') || message.includes('configure')) {
      return {
        category: 'CONFIGURATION_ERROR',
        suggestedFix: 'Verify RevenueCat configuration in dashboard matches app bundle ID',
        severity: 'high',
        documentation: 'https://www.revenuecat.com/docs/getting-started/quickstart'
      };
    }

    // Unknown Error
    return {
      category: 'UNKNOWN_ERROR',
      suggestedFix: 'Check full error logs and RevenueCat dashboard configuration',
      severity: 'medium'
    };
  }

  /**
   * Sanitize parameters for logging (remove sensitive data)
   */
  private sanitizeParameters(params: any): any {
    if (!params) return undefined;
    
    const sanitized = { ...params };
    
    // Mask API keys
    if (sanitized.apiKey) {
      sanitized.apiKey = sanitized.apiKey.substring(0, 10) + '...';
    }
    
    return sanitized;
  }

  /**
   * Sanitize result for logging
   */
  private sanitizeResult(result: any): any {
    if (!result) return undefined;
    
    // If it's a large object, return summary
    if (typeof result === 'object') {
      return {
        type: result.constructor?.name || 'Object',
        keys: Object.keys(result).length,
        preview: JSON.stringify(result).substring(0, 100)
      };
    }
    
    return result;
  }

  /**
   * Sanitize error for logging
   */
  private sanitizeError(error: any): any {
    if (!error) return undefined;
    
    return {
      message: error.message || String(error),
      code: error.code,
      userCancelled: error.userCancelled,
      stack: error.stack?.split('\n').slice(0, 3).join('\n')
    };
  }

  /**
   * Clear all logs (for testing)
   */
  clearLogs() {
    this.methodCallLogs = [];
    console.log('[DiagnosticLogger] 🧹 Logs cleared');
  }
}

export const diagnosticLogger = new DiagnosticLogger();
