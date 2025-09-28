import { supabase } from '@/integrations/supabase/client';

export interface NetworkStatus {
  online: boolean;
  effectiveType: string;
  downlink?: number;
  rtt?: number;
  connectionType: string;
  supabaseReachable: boolean;
  validatorReachable: boolean;
  appleReachable: boolean;
  lastChecked: string;
}

export interface NetworkRequirements {
  minDownlink: number; // Mbps
  maxRtt: number; // ms
  requiredEndpoints: string[];
}

class NetworkMonitorService {
  private statusCallbacks: ((status: NetworkStatus) => void)[] = [];
  private currentStatus: NetworkStatus | null = null;
  private monitoringInterval: NodeJS.Timeout | null = null;

  // Network requirements for IAP operations
  private readonly requirements: NetworkRequirements = {
    minDownlink: 0.1, // Very conservative - 100 kbps
    maxRtt: 5000, // 5 seconds max round trip
    requiredEndpoints: [
      'supabase',
      'apple-app-store',
      'validator'
    ]
  };

  async getCurrentStatus(): Promise<NetworkStatus> {
    const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    
    const baseStatus: NetworkStatus = {
      online: navigator.onLine,
      effectiveType: connection?.effectiveType || 'unknown',
      downlink: connection?.downlink,
      rtt: connection?.rtt,
      connectionType: connection?.type || 'unknown',
      supabaseReachable: false,
      validatorReachable: false,
      appleReachable: false,
      lastChecked: new Date().toISOString()
    };

    if (baseStatus.online) {
      // Test critical endpoints
      const [supabaseReachable, validatorReachable, appleReachable] = await Promise.all([
        this.testSupabaseConnectivity(),
        this.testValidatorConnectivity(),
        this.testAppleConnectivity()
      ]);

      baseStatus.supabaseReachable = supabaseReachable;
      baseStatus.validatorReachable = validatorReachable;
      baseStatus.appleReachable = appleReachable;
    }

    this.currentStatus = baseStatus;
    this.notifyCallbacks(baseStatus);
    return baseStatus;
  }

  private async testSupabaseConnectivity(): Promise<boolean> {
    try {
      const startTime = Date.now();
      const { error } = await supabase.from('profiles').select('id').limit(1);
      const duration = Date.now() - startTime;
      
      console.log(`🌐 Supabase connectivity test: ${duration}ms, error:`, error);
      return !error && duration < this.requirements.maxRtt;
    } catch (error) {
      console.error('Supabase connectivity test failed:', error);
      return false;
    }
  }

  private async testValidatorConnectivity(): Promise<boolean> {
    try {
      const startTime = Date.now();
      const { error } = await supabase.functions.invoke('verify-ios-receipt', {
        body: { receiptData: 'test', test: true }
      });
      const duration = Date.now() - startTime;
      
      console.log(`🔍 Validator connectivity test: ${duration}ms, error:`, error);
      // Even if it returns an error, if it's reachable that's what matters
      return duration < this.requirements.maxRtt;
    } catch (error) {
      console.error('Validator connectivity test failed:', error);
      return false;
    }
  }

  private async testAppleConnectivity(): Promise<boolean> {
    // Test Apple's App Store connectivity (simplified check)
    try {
      const startTime = Date.now();
      // Use a lightweight request to Apple's servers
      const response = await fetch('https://apps.apple.com/favicon.ico', {
        method: 'HEAD',
        cache: 'no-cache'
      });
      const duration = Date.now() - startTime;
      
      console.log(`🍎 Apple connectivity test: ${duration}ms, status:`, response.status);
      return response.ok && duration < this.requirements.maxRtt;
    } catch (error) {
      console.error('Apple connectivity test failed:', error);
      return false;
    }
  }

  validateNetworkForPurchase(): { suitable: boolean; issues: string[] } {
    if (!this.currentStatus) {
      return { suitable: false, issues: ['Network status not available'] };
    }

    const issues: string[] = [];
    
    if (!this.currentStatus.online) {
      issues.push('No internet connection');
    }

    if (!this.currentStatus.supabaseReachable) {
      issues.push('Cannot reach Supabase backend');
    }

    if (!this.currentStatus.validatorReachable) {
      issues.push('Cannot reach receipt validator');
    }

    if (this.currentStatus.rtt && this.currentStatus.rtt > this.requirements.maxRtt) {
      issues.push(`Network too slow (${this.currentStatus.rtt}ms RTT)`);
    }

    if (this.currentStatus.downlink && this.currentStatus.downlink < this.requirements.minDownlink) {
      issues.push(`Insufficient bandwidth (${this.currentStatus.downlink} Mbps)`);
    }

    if (this.currentStatus.effectiveType === 'slow-2g') {
      issues.push('Very slow network detected - purchases may fail');
    }

    return {
      suitable: issues.length === 0,
      issues
    };
  }

  startMonitoring(intervalMs: number = 30000) {
    this.stopMonitoring();
    
    // Initial check
    this.getCurrentStatus();
    
    // Set up periodic checks
    this.monitoringInterval = setInterval(() => {
      this.getCurrentStatus();
    }, intervalMs);

    // Listen for network changes
    window.addEventListener('online', () => this.getCurrentStatus());
    window.addEventListener('offline', () => this.getCurrentStatus());

    console.log(`📡 Network monitoring started (${intervalMs}ms interval)`);
  }

  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    window.removeEventListener('online', () => this.getCurrentStatus());
    window.removeEventListener('offline', () => this.getCurrentStatus());

    console.log('📡 Network monitoring stopped');
  }

  onStatusChange(callback: (status: NetworkStatus) => void) {
    this.statusCallbacks.push(callback);
    
    // Call immediately with current status if available
    if (this.currentStatus) {
      callback(this.currentStatus);
    }
  }

  private notifyCallbacks(status: NetworkStatus) {
    this.statusCallbacks.forEach(callback => {
      try {
        callback(status);
      } catch (error) {
        console.error('Network status callback failed:', error);
      }
    });
  }

  async runNetworkDiagnostics() {
    console.log('🔍 Running comprehensive network diagnostics...');
    
    const diagnostics = {
      timestamp: new Date().toISOString(),
      basicStatus: await this.getCurrentStatus(),
      speedTests: await this.runSpeedTests(),
      endpointTests: await this.runEndpointTests(),
      purchaseReadiness: this.validateNetworkForPurchase()
    };

    console.log('📊 Network diagnostics complete:', diagnostics);
    return diagnostics;
  }

  private async runSpeedTests() {
    const tests: any[] = [];
    
    try {
      // Simple speed test using small image downloads
      const testUrls = [
        'https://httpbin.org/bytes/1024', // 1KB
        'https://httpbin.org/bytes/10240', // 10KB
      ];

      for (const url of testUrls) {
        const startTime = Date.now();
        try {
          const response = await fetch(url);
          await response.blob();
          const duration = Date.now() - startTime;
          const sizeKB = url.includes('1024') ? 1 : 10;
          const speedKbps = (sizeKB * 8) / (duration / 1000);
          
          tests.push({
            url,
            duration,
            sizeKB,
            speedKbps: Math.round(speedKbps)
          });
        } catch (error) {
          tests.push({
            url,
            error: error instanceof Error ? error.message : String(error)
          });
        }
      }
    } catch (error) {
      console.warn('Speed tests failed:', error);
    }

    return tests;
  }

  private async runEndpointTests() {
    const endpoints = [
      { name: 'Supabase', test: () => this.testSupabaseConnectivity() },
      { name: 'Validator', test: () => this.testValidatorConnectivity() },
      { name: 'Apple', test: () => this.testAppleConnectivity() }
    ];

    const results = [];
    
    for (const endpoint of endpoints) {
      const startTime = Date.now();
      try {
        const reachable = await endpoint.test();
        const duration = Date.now() - startTime;
        
        results.push({
          name: endpoint.name,
          reachable,
          duration,
          status: reachable ? 'OK' : 'FAILED'
        });
      } catch (error) {
        results.push({
          name: endpoint.name,
          reachable: false,
          duration: Date.now() - startTime,
          status: 'ERROR',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return results;
  }
}

export const networkMonitor = new NetworkMonitorService();