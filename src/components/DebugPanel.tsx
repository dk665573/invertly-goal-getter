import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { nativePurchaseService } from '@/services/nativePurchaseService';
import { getTestModeConfig, logTestModeStatus } from '@/services/testModeConfig';
import { isNativePlatform, getPlatform } from '@/services/platformDetection';
import { IAPLogsViewer } from './IAPLogsViewer';

interface DebugPanelProps {
  isVisible: boolean;
  onClose: () => void;
}

export const DebugPanel: React.FC<DebugPanelProps> = ({ isVisible, onClose }) => {
  const { isSubscribed, subscription, planType, refreshSubscription } = useSubscription();
  const [entitlement, setEntitlement] = useState(nativePurchaseService.getEntitlement());
  const [debugInfo, setDebugInfo] = useState<any>({});
  const [showLogsViewer, setShowLogsViewer] = useState(false);

  useEffect(() => {
    if (isVisible) {
      updateDebugInfo();
      const interval = setInterval(updateDebugInfo, 2000);
      return () => clearInterval(interval);
    }
  }, [isVisible]);

  const updateDebugInfo = () => {
    const testConfig = getTestModeConfig();
    const currentEntitlement = nativePurchaseService.getEntitlement();
    
    setEntitlement(currentEntitlement);
    setDebugInfo({
      testConfig,
      platform: getPlatform(),
      isNative: isNativePlatform(),
      localStorage: {
        entitlement: localStorage.getItem('entitlement'),
        backup: localStorage.getItem('entitlement_backup'),
        canceled: localStorage.getItem('subscription_canceled'),
        lastPurchase: localStorage.getItem('last_mock_purchase')
      },
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleMockPurchase = async (productId: string) => {
    console.log('🧪 Debug: Triggering mock purchase for', productId);
    try {
      await nativePurchaseService.purchaseProduct(productId);
      await refreshSubscription();
      updateDebugInfo();
    } catch (error) {
      console.error('Debug purchase failed:', error);
    }
  };

  const handleClearData = () => {
    console.log('🧹 Debug: Clearing all subscription data');
    localStorage.removeItem('entitlement');
    localStorage.removeItem('entitlement_backup');
    localStorage.removeItem('subscription_canceled');
    localStorage.removeItem('subscription_end_date');
    localStorage.removeItem('last_mock_purchase');
    refreshSubscription();
    updateDebugInfo();
  };

  const handleLogStatus = () => {
    logTestModeStatus();
    console.log('Current Entitlement:', entitlement);
    console.log('Subscription Context:', { isSubscribed, subscription, planType });
    console.log('Debug Info:', debugInfo);
  };

  const handleCopyDiagnostics = async () => {
    const diagnostics = nativePurchaseService.getDiagnosticsSnapshot();
    const diagnosticsText = JSON.stringify(diagnostics, null, 2);
    
    try {
      await navigator.clipboard.writeText(diagnosticsText);
      console.log('📋 IAP Diagnostics copied to clipboard');
      console.log('🔍 FULL IAP DIAGNOSTICS:', diagnostics);
    } catch (error) {
      console.log('📋 Copy to clipboard failed, logging full diagnostics:', error);
      console.log('🔍 FULL IAP DIAGNOSTICS:', diagnostics);
    }
  };

  const handlePreflight = async () => {
    try {
      const result = await nativePurchaseService.preflight();
      console.log('🛫 IAP Preflight result:', result);
    } catch (e) {
      console.error('❌ Preflight failed:', e);
    }
  };

  const handleRecheckProducts = async () => {
    try {
      console.log('🔄 Re-checking products...');
      const result = await nativePurchaseService.recheckProducts();
      console.log('🔄 Product recheck result:', result);
    } catch (e) {
      console.error('❌ Product recheck failed:', e);
    }
  };

  const handleCopyASCChecklist = async () => {
    const checklist = `App Store Connect IAP Checklist for Inverso:

Bundle ID: com.invertly.goaltracker
Product IDs:
- pro_monthly (Monthly Pro Subscription)
- pro_annual (Annual Pro Subscription)

Required Setup:
☐ Products exist in App Store Connect with exact IDs above
☐ Products status: "Ready for Sale" or "Approved for Testing"
☐ Pricing configured for all supported regions
☐ Paid Applications Agreement signed
☐ Banking & Tax information complete
☐ Products belong to bundle ID: com.invertly.goaltracker
☐ TestFlight build uploaded AFTER running 'npx cap sync ios'

Next Steps:
1. Verify each item above in App Store Connect
2. If plugin missing: npx cap sync ios → clean → rebuild
3. If products invalid: Fix ASC configuration and wait for propagation`;

    try {
      await navigator.clipboard.writeText(checklist);
      console.log('📋 ASC Checklist copied to clipboard');
    } catch (error) {
      console.log('📋 ASC Checklist (copy failed):', checklist);
    }
  };

  const handleViewDatabaseLogs = async () => {
    try {
      console.log('📊 Fetching comprehensive database logs...');
      
      // Get comprehensive logging data
      const diagnostics = await nativePurchaseService.getDatabaseDiagnostics();
      const recentLogs = await nativePurchaseService.getRecentDatabaseLogs();
      
      console.group('📊 COMPREHENSIVE IAP DATABASE LOGS');
      console.log('🔍 Database Diagnostics Snapshot:', diagnostics);
      console.log('📋 Recent Database Logs (4 hours):', recentLogs);
      console.log('📊 Session ID:', diagnostics?.sessionId);
      console.log('🌍 Environment:', diagnostics?.environment);
      console.log('📱 Current State:', diagnostics?.currentState);
      console.log('🛒 Recent Purchase Attempts:', diagnostics?.recentPurchaseAttempts);
      
      // Log specific issues for iPhone debugging
      if (recentLogs?.length === 0) {
        console.warn('⚠️ No recent database logs found - possible auth or network issue');
      }
      
      const iosLogs = recentLogs?.filter((log: any) => 
        log.environment_info?.userAgent?.includes('iPhone') || 
        log.environment_info?.userAgent?.includes('iPad')
      );
      
      if (iosLogs?.length > 0) {
        console.log('📱 iOS Device Logs Found:', iosLogs.length);
        console.log('📱 Latest iOS Log:', iosLogs[0]);
      } else {
        console.warn('⚠️ No iOS device logs found in recent logs');
      }
      
      console.log('📊 View logs in Supabase at: https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya/editor');
      console.groupEnd();
      
      setDebugInfo(prev => ({
        ...prev,
        databaseDiagnostics: diagnostics,
        recentDatabaseLogs: recentLogs,
        lastDbLogFetch: new Date().toISOString()
      }));
      
    } catch (error) {
      console.error('❌ Error fetching database logs:', error);
    }
  };

  const handleComprehensiveDiagnostics = async () => {
    try {
      const diagnostics = await nativePurchaseService.getDatabaseDiagnostics();
      console.log('🔍 COMPREHENSIVE IAP DIAGNOSTICS:', diagnostics);
      
      // Also try to copy to clipboard
      try {
        await navigator.clipboard.writeText(JSON.stringify(diagnostics, null, 2));
        console.log('📋 Comprehensive diagnostics copied to clipboard');
      } catch (clipErr) {
        console.log('📋 Could not copy to clipboard, but logged above');
      }
    } catch (e) {
      console.error('❌ Failed to get comprehensive diagnostics:', e);
    }
  };

  const handleDeepIapProbe = async () => {
    try {
      console.log('🔬 Running deep IAP probe...');
      const result = await nativePurchaseService.deepIapProbe();
      
      console.group('🔬 DEEP IAP PROBE RESULTS');
      console.log('[canMakePayments]', result.canMakePayments);
      console.log('Product Updates:', result.productUpdates);
      console.log(result.productsLine);
      if (result.error) {
        console.error('Probe Error:', result.error);
      }
      console.groupEnd();

      // Format for easy copy-paste
      const summary = [
        `[canMakePayments] ${result.canMakePayments}`,
        ...result.productUpdates,
        result.productsLine
      ].join('\n');

      try {
        await navigator.clipboard.writeText(summary);
        console.log('✅ Probe results copied to clipboard');
      } catch {
        console.log('📋 Results (manual copy):', summary);
      }

      alert('Deep IAP Probe completed! Check console for results (copied to clipboard).');
    } catch (e) {
      console.error('❌ Deep IAP probe failed:', e);
      alert('Deep IAP Probe failed. Check console for details.');
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>🧪 Subscription Debug Panel</CardTitle>
            <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Subscription Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant={isSubscribed ? "default" : "secondary"}>
                  {isSubscribed ? "✅ SUBSCRIBED" : "❌ FREE"}
                </Badge>
                <p className="text-xs">Plan: {planType}</p>
                <p className="text-xs">Native: {debugInfo.isNative ? "Yes" : "No"}</p>
                <p className="text-xs">Platform: {debugInfo.platform}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Environment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant="secondary">
                  {process.env.NODE_ENV?.toUpperCase()}
                </Badge>
                <p className="text-xs">Platform: {debugInfo.platform}</p>
                <p className="text-xs">Hostname: {window.location.hostname}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Entitlement</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant={entitlement.isPro ? "default" : "secondary"}>
                  {entitlement.isPro ? "✅ PRO" : "❌ FREE"}
                </Badge>
                <p className="text-xs">Plan: {entitlement.currentPlan || "none"}</p>
                <p className="text-xs">Source: {entitlement.source}</p>
                <p className="text-xs">Last Check: {entitlement.lastChecked.toLocaleTimeString()}</p>
              </CardContent>
            </Card>
          </div>

          {}
          <div className="space-y-2">
            <h3 className="font-semibold">Test Actions</h3>
            <div className="flex flex-wrap gap-2">
              <Button 
                size="sm" 
                onClick={() => handleMockPurchase('pro_monthly')}
                disabled={!debugInfo.testConfig?.isTestMode}
              >
                Mock Monthly Purchase
              </Button>
              <Button 
                size="sm" 
                onClick={() => handleMockPurchase('pro_annual')}
                disabled={!debugInfo.testConfig?.isTestMode}
              >
                Mock Annual Purchase
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => refreshSubscription(true)}
              >
                Refresh Subscription
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleLogStatus}
              >
                Log to Console
              </Button>
              <Button 
                size="sm" 
                variant="destructive" 
                onClick={handleClearData}
              >
                Clear All Data
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleCopyDiagnostics}
              >
                Copy IAP Diagnostics
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleViewDatabaseLogs}
              >
                📊 Console DB Logs
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => setShowLogsViewer(true)}
              >
                📋 View DB Logs Panel
              </Button>
              <Button 
                size="sm" 
                variant="default" 
                onClick={handleComprehensiveDiagnostics}
              >
                🔬 Full DB Diagnostics
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={async () => {
                  try {
                    console.log('🔄 Testing database logger directly...');
                    await (await import('@/services/iapDatabaseLogger')).iapDatabaseLogger.logEvent(
                      'debug_panel_test', 
                      { 
                        testType: 'manual_trigger',
                        timestamp: new Date().toISOString(),
                        userAgent: navigator.userAgent,
                        platform: (window as any).Capacitor?.getPlatform?.() || 'web'
                      },
                      {
                        isNative: !!(window as any).Capacitor || !!(window as any).cordova,
                        hasCapacitor: !!(window as any).Capacitor,
                        hasCordova: !!(window as any).cordova
                      }
                    );
                    console.log('✅ Test log sent successfully');
                  } catch (error) {
                    console.error('❌ Test log failed:', error);
                  }
                }}
              >
                🧪 Test DB Logger
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handlePreflight}
              >
                🛫 IAP Preflight
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleRecheckProducts}
              >
                🔄 Re-check Products
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleCopyASCChecklist}
              >
                📋 Copy ASC Checklist
              </Button>
              <Button 
                size="sm" 
                variant="default" 
                onClick={handleDeepIapProbe}
              >
                🔬 Run Deep IAP Probe
              </Button>
            </div>
          </div>

          {}
          <div className="space-y-2">
            <h3 className="font-semibold">localStorage Data</h3>
            <div className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto">
              <pre>{JSON.stringify(debugInfo.localStorage, null, 2)}</pre>
            </div>
          </div>

          {}
          {subscription && (
            <div className="space-y-2">
              <h3 className="font-semibold">Subscription Object</h3>
              <div className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto">
                <pre>{JSON.stringify(subscription, null, 2)}</pre>
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Last updated: {debugInfo.timestamp} | Access via ?debug=true URL parameter
          </p>
        </CardContent>
      </Card>
      
      {/* IAP Logs Viewer Modal */}
      {showLogsViewer && (
        <IAPLogsViewer onClose={() => setShowLogsViewer(false)} />
      )}
    </div>
  );
};