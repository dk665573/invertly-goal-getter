import React, { useState, useEffect } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle, X, RefreshCw } from 'lucide-react';
import { revenueCatService } from '@/services/revenueCatService';
import { isNativePlatform } from '@/services/platformDetection';
import { Capacitor } from '@capacitor/core';

interface IAPDiagnosticsState {
  revenueCatAvailable: boolean;
  offeringsLoaded: boolean;
  hasActiveEntitlement: boolean;
  hasChecked: boolean;
  error?: string;
}

export const IAPDiagnosticsBanner = () => {
  const [diagnostics, setDiagnostics] = useState<IAPDiagnosticsState>({
    revenueCatAvailable: false,
    offeringsLoaded: false,
    hasActiveEntitlement: false,
    hasChecked: false
  });
  const [isVisible, setIsVisible] = useState(false);
  const [isRechecking, setIsRechecking] = useState(false);

  const checkIAPStatus = async () => {
    if (!isNativePlatform()) return;
    
    try {
      const revenueCatAvailable = Capacitor.isNativePlatform();
      
      let offeringsLoaded = false;
      let hasActiveEntitlement = false;
      let error = undefined;

      if (revenueCatAvailable) {
        try {
          const offerings = await revenueCatService.getOfferings();
          offeringsLoaded = !!offerings?.current;
          hasActiveEntitlement = revenueCatService.hasActiveEntitlement('pro');
        } catch (e: any) {
          error = e.message || 'Failed to check RevenueCat status';
          console.error('RevenueCat check error:', e);
        }
      }
      
      const newDiagnostics = {
        revenueCatAvailable,
        offeringsLoaded,
        hasActiveEntitlement,
        hasChecked: true,
        error
      };
      
      setDiagnostics(newDiagnostics);
      
      // Show banner if there are issues
      const hasIssues = !revenueCatAvailable || !offeringsLoaded || !!error;
      setIsVisible(hasIssues);
    } catch (error) {
      console.error('IAP diagnostics check failed:', error);
      setDiagnostics(prev => ({ 
        ...prev, 
        hasChecked: true,
        error: 'Failed to run diagnostics'
      }));
      setIsVisible(true);
    }
  };

  const handleRecheck = async () => {
    setIsRechecking(true);
    await checkIAPStatus();
    setIsRechecking(false);
  };

  const copySetupChecklist = async () => {
    const checklist = `RevenueCat Setup Checklist:

App Bundle ID: com.invertly.goaltracker

Required Setup:
☐ RevenueCat project created at app.revenuecat.com
☐ iOS API Key added to SubscriptionContext.tsx
☐ App Store Connect products configured
☐ RevenueCat products linked to App Store Connect
☐ Entitlement "pro" created in RevenueCat dashboard
☐ Offerings configured with monthly and annual packages
☐ Webhook configured (optional but recommended)
☐ @revenuecat/purchases-capacitor installed
☐ npx cap sync ios run before building
☐ TestFlight build uploaded

Current Issues Detected:
${!diagnostics.revenueCatAvailable ? '⚠️ RevenueCat SDK not available' : '✅ RevenueCat SDK available'}
${!diagnostics.offeringsLoaded ? '⚠️ Offerings not loaded - check dashboard configuration' : '✅ Offerings loaded'}
${diagnostics.error ? `⚠️ Error: ${diagnostics.error}` : ''}`;

    try {
      await navigator.clipboard.writeText(checklist);
      console.log('📋 Setup checklist copied to clipboard');
    } catch (error) {
      console.log('📋 Setup checklist (copy failed):', checklist);
    }
  };

  useEffect(() => {
    if (isNativePlatform()) {
      // Initial check after a delay to let native initialize
      setTimeout(checkIAPStatus, 3000);
    }
  }, []);

  if (!isVisible || !diagnostics.hasChecked) return null;

  const allGood = diagnostics.revenueCatAvailable && 
                  diagnostics.offeringsLoaded && 
                  !diagnostics.error;

  if (allGood) return null;

  return (
    <Alert className="mx-4 mt-4 border-yellow-200 bg-yellow-50">
      <AlertTriangle className="h-4 w-4" />
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <AlertTitle>RevenueCat Configuration Issues Detected</AlertTitle>
          <AlertDescription className="mt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2">
                {diagnostics.revenueCatAvailable ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
                <span className="text-sm">RevenueCat SDK</span>
              </div>
              <div className="flex items-center gap-2">
                {diagnostics.offeringsLoaded ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
                <span className="text-sm">Offerings Loaded</span>
              </div>
            </div>
            
            {!diagnostics.revenueCatAvailable && (
              <div className="mt-2 p-2 bg-red-50 rounded text-sm">
                <strong>Missing SDK:</strong> Install @revenuecat/purchases-capacitor → npx cap sync ios → Clean → Rebuild
              </div>
            )}
            
            {diagnostics.revenueCatAvailable && !diagnostics.offeringsLoaded && (
              <div className="mt-2 p-2 bg-yellow-50 rounded text-sm">
                <strong>No Offerings:</strong> Configure offerings in RevenueCat dashboard with "pro" entitlement
              </div>
            )}

            {diagnostics.error && (
              <div className="mt-2 p-2 bg-red-50 rounded text-sm">
                <strong>Error:</strong> {diagnostics.error}
              </div>
            )}
          </AlertDescription>
        </div>
        
        <div className="flex items-center gap-2 ml-4">
          <Button
            size="sm"
            variant="outline"
            onClick={handleRecheck}
            disabled={isRechecking}
          >
            {isRechecking ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Recheck
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={copySetupChecklist}
          >
            Copy Checklist
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsVisible(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Alert>
  );
};
