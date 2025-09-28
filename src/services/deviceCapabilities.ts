import { isNativePlatform, getPlatform } from './platformDetection';

export interface DeviceCapabilities {
  platform: {
    type: string;
    version: string;
    isNative: boolean;
    capacitorVersion?: string;
  };
  hardware: {
    memory?: number;
    cores?: number;
    deviceType: string;
    screenSize: { width: number; height: number };
    pixelRatio: number;
  };
  performance: {
    jsHeapSizeLimit?: number;
    jsHeapUsed?: number;
    benchmarkScore: number;
    renderingCapable: boolean;
  };
  storage: {
    localStorage: boolean;
    sessionStorage: boolean;
    indexedDB: boolean;
    quota?: number;
  };
  network: {
    connectionAPI: boolean;
    serviceWorker: boolean;
    webRTC: boolean;
  };
  security: {
    https: boolean;
    cookiesEnabled: boolean;
    doNotTrack?: boolean;
  };
  iapCompatibility: {
    nativeIAPSupported: boolean;
    storeKitAvailable: boolean;
    playBillingAvailable: boolean;
    webPaymentsSupported: boolean;
    issues: string[];
  };
}

class DeviceCapabilitiesService {
  private capabilities: DeviceCapabilities | null = null;

  async getCapabilities(): Promise<DeviceCapabilities> {
    if (this.capabilities) {
      return this.capabilities;
    }

    console.log('🔍 Analyzing device capabilities...');
    
    const capabilities: DeviceCapabilities = {
      platform: await this.analyzePlatform(),
      hardware: await this.analyzeHardware(),
      performance: await this.analyzePerformance(),
      storage: await this.analyzeStorage(),
      network: await this.analyzeNetwork(),
      security: await this.analyzeSecurity(),
      iapCompatibility: await this.analyzeIAPCompatibility()
    };

    this.capabilities = capabilities;
    console.log('📊 Device capabilities analysis complete:', capabilities);
    
    return capabilities;
  }

  private async analyzePlatform() {
    const capacitor = (window as any).Capacitor;
    
    return {
      type: getPlatform(),
      version: this.getOSVersion(),
      isNative: isNativePlatform(),
      capacitorVersion: capacitor?.version
    };
  }

  private async analyzeHardware() {
    const memory = (navigator as any).deviceMemory;
    const cores = navigator.hardwareConcurrency;
    
    return {
      memory,
      cores,
      deviceType: this.getDeviceType(),
      screenSize: { 
        width: window.screen.width, 
        height: window.screen.height 
      },
      pixelRatio: window.devicePixelRatio
    };
  }

  private async analyzePerformance() {
    const performanceMemory = (performance as any).memory;
    
    // Simple benchmark test
    const benchmarkScore = await this.runSimpleBenchmark();
    
    return {
      jsHeapSizeLimit: performanceMemory?.jsHeapSizeLimit,
      jsHeapUsed: performanceMemory?.usedJSHeapSize,
      benchmarkScore,
      renderingCapable: this.testRenderingCapability()
    };
  }

  private async analyzeStorage() {
    const localStorage = this.testLocalStorage();
    const sessionStorage = this.testSessionStorage();
    const indexedDB = this.testIndexedDB();
    
    let quota: number | undefined;
    try {
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        quota = estimate.quota;
      }
    } catch (error) {
      console.warn('Storage quota estimation failed:', error);
    }
    
    return {
      localStorage,
      sessionStorage,
      indexedDB,
      quota
    };
  }

  private async analyzeNetwork() {
    return {
      connectionAPI: 'connection' in navigator,
      serviceWorker: 'serviceWorker' in navigator,
      webRTC: 'webkitRTCPeerConnection' in window || 'RTCPeerConnection' in window
    };
  }

  private async analyzeSecurity() {
    return {
      https: window.location.protocol === 'https:',
      cookiesEnabled: navigator.cookieEnabled,
      doNotTrack: navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes'
    };
  }

  private async analyzeIAPCompatibility() {
    const issues: string[] = [];
    
    const nativeIAPSupported = isNativePlatform();
    const storeKitAvailable = !!(window as any).store || !!(window as any).CdvPurchase;
    const playBillingAvailable = storeKitAvailable && getPlatform() === 'android';
    const webPaymentsSupported = 'PaymentRequest' in window;

    // Check for IAP blocking issues
    if (nativeIAPSupported && !storeKitAvailable) {
      issues.push('Native platform but IAP plugin not available');
    }

    if (!this.capabilities?.security.https && nativeIAPSupported) {
      issues.push('HTTPS required for secure payments');
    }

    if (!this.capabilities?.storage.localStorage) {
      issues.push('Local storage required for purchase state');
    }

    if (!this.capabilities?.network.connectionAPI) {
      issues.push('Network connection API not available');
    }

    // Performance checks
    const performance = await this.analyzePerformance();
    if (performance.benchmarkScore < 100) { // Arbitrary threshold
      issues.push('Device performance may be too slow for smooth IAP');
    }

    // Memory checks
    if (performance.jsHeapUsed && performance.jsHeapSizeLimit) {
      const memoryUsage = performance.jsHeapUsed / performance.jsHeapSizeLimit;
      if (memoryUsage > 0.8) {
        issues.push('High memory usage may cause IAP failures');
      }
    }

    return {
      nativeIAPSupported,
      storeKitAvailable,
      playBillingAvailable,
      webPaymentsSupported,
      issues
    };
  }

  private getOSVersion(): string {
    const userAgent = navigator.userAgent;
    
    if (userAgent.includes('iPhone OS') || userAgent.includes('iOS')) {
      const match = userAgent.match(/OS (\d+_\d+)/);
      return match ? match[1].replace('_', '.') : 'unknown';
    }
    
    if (userAgent.includes('Android')) {
      const match = userAgent.match(/Android (\d+\.?\d*)/);
      return match ? match[1] : 'unknown';
    }
    
    return 'unknown';
  }

  private getDeviceType(): string {
    const userAgent = navigator.userAgent;
    
    if (/iPad|tablet/i.test(userAgent)) return 'tablet';
    if (/iPhone|iPod|Android.*Mobile/i.test(userAgent)) return 'mobile';
    return 'desktop';
  }

  private async runSimpleBenchmark(): Promise<number> {
    const start = performance.now();
    
    // Simple computational benchmark
    let result = 0;
    for (let i = 0; i < 100000; i++) {
      result += Math.sqrt(i) * Math.sin(i);
    }
    
    const duration = performance.now() - start;
    
    // Return score (higher is better, normalized to ~1000 for modern devices)
    return Math.round(10000 / duration);
  }

  private testRenderingCapability(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!(canvas.getContext && canvas.getContext('2d'));
    } catch (error) {
      return false;
    }
  }

  private testLocalStorage(): boolean {
    try {
      const test = 'test';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (error) {
      return false;
    }
  }

  private testSessionStorage(): boolean {
    try {
      const test = 'test';
      sessionStorage.setItem(test, test);
      sessionStorage.removeItem(test);
      return true;
    } catch (error) {
      return false;
    }
  }

  private testIndexedDB(): boolean {
    return 'indexedDB' in window;
  }

  validateForIAP(): { compatible: boolean; criticalIssues: string[]; warnings: string[] } {
    if (!this.capabilities) {
      return { 
        compatible: false, 
        criticalIssues: ['Device capabilities not analyzed'], 
        warnings: [] 
      };
    }

    const criticalIssues: string[] = [];
    const warnings: string[] = [];

    // Critical issues that prevent IAP
    if (this.capabilities.platform.isNative && !this.capabilities.iapCompatibility.storeKitAvailable) {
      criticalIssues.push('IAP plugin missing on native platform');
    }

    if (!this.capabilities.security.https && this.capabilities.platform.isNative) {
      criticalIssues.push('HTTPS required for secure payments');
    }

    if (!this.capabilities.storage.localStorage) {
      criticalIssues.push('Local storage required for purchase state management');
    }

    // Performance warnings
    if (this.capabilities.performance.benchmarkScore < 50) {
      warnings.push('Device performance is very slow - may cause timeouts');
    }

    if (this.capabilities.hardware.memory && this.capabilities.hardware.memory < 2) {
      warnings.push('Low device memory may cause IAP issues');
    }

    if (this.capabilities.hardware.screenSize.width < 320) {
      warnings.push('Very small screen may cause UI issues with payment sheets');
    }

    // Add IAP-specific issues
    criticalIssues.push(...this.capabilities.iapCompatibility.issues.filter(issue => 
      issue.includes('plugin') || issue.includes('HTTPS') || issue.includes('storage')
    ));

    warnings.push(...this.capabilities.iapCompatibility.issues.filter(issue => 
      issue.includes('performance') || issue.includes('memory')
    ));

    return {
      compatible: criticalIssues.length === 0,
      criticalIssues,
      warnings
    };
  }

  generateCapabilitiesReport(): string {
    if (!this.capabilities) {
      return 'Device capabilities not analyzed. Call getCapabilities() first.';
    }

    const validation = this.validateForIAP();

    return `# Device Capabilities Report
Generated: ${new Date().toISOString()}

## Platform
- Type: ${this.capabilities.platform.type}
- Version: ${this.capabilities.platform.version}
- Native: ${this.capabilities.platform.isNative ? 'Yes' : 'No'}
- Capacitor: ${this.capabilities.platform.capacitorVersion || 'N/A'}

## Hardware
- Memory: ${this.capabilities.hardware.memory || 'Unknown'} GB
- CPU Cores: ${this.capabilities.hardware.cores || 'Unknown'}
- Device Type: ${this.capabilities.hardware.deviceType}
- Screen: ${this.capabilities.hardware.screenSize.width}x${this.capabilities.hardware.screenSize.height}
- Pixel Ratio: ${this.capabilities.hardware.pixelRatio}

## Performance
- Benchmark Score: ${this.capabilities.performance.benchmarkScore}
- Heap Size: ${Math.round((this.capabilities.performance.jsHeapUsed || 0) / 1024 / 1024)}MB / ${Math.round((this.capabilities.performance.jsHeapSizeLimit || 0) / 1024 / 1024)}MB
- Rendering: ${this.capabilities.performance.renderingCapable ? 'OK' : 'Limited'}

## IAP Compatibility
- Native IAP: ${this.capabilities.iapCompatibility.nativeIAPSupported ? '✅' : '❌'}
- StoreKit: ${this.capabilities.iapCompatibility.storeKitAvailable ? '✅' : '❌'}
- Web Payments: ${this.capabilities.iapCompatibility.webPaymentsSupported ? '✅' : '❌'}

## Validation Results
- Compatible: ${validation.compatible ? '✅' : '❌'}
- Critical Issues: ${validation.criticalIssues.length}
${validation.criticalIssues.map(issue => `  ❌ ${issue}`).join('\n')}
- Warnings: ${validation.warnings.length}
${validation.warnings.map(warning => `  ⚠️ ${warning}`).join('\n')}
`;
  }
}

export const deviceCapabilities = new DeviceCapabilitiesService();