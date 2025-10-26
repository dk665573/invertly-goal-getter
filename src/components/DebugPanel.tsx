import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { revenueCatService } from '@/services/revenueCatService';
import { getTestModeConfig, logTestModeStatus } from '@/services/testModeConfig';
import { isNativePlatform, getPlatform } from '@/services/platformDetection';
import { IAPLogsViewer } from './IAPLogsViewer';
import { Capacitor } from '@capacitor/core';

interface DebugPanelProps {
  isVisible: boolean;
  onClose: () => void;
}

export const DebugPanel: React.FC<DebugPanelProps> = ({ isVisible, onClose }) => {
  // Safe subscription context usage
  let subscriptionContext;
  try {
    subscriptionContext = useSubscription();
  } catch (e) {
    subscriptionContext = {
      isSubscribed: false,
      subscription: null,
      planType: 'none',
      refreshSubscription: async () => {}
    };
  }
  
  const { isSubscribed, subscription, planType, refreshSubscription } = subscriptionContext;
  const [debugInfo, setDebugInfo] = useState<any>({});
  const [showLogsViewer, setShowLogsViewer] = useState(false);
  const [revenueCatInfo, setRevenueCatInfo] = useState<any>(null);

  useEffect(() => {
    if (isVisible) {
      updateDebugInfo();
      const interval = setInterval(updateDebugInfo, 2000);
      return () => clearInterval(interval);
    }
  }, [isVisible]);

  const updateDebugInfo = async () => {
    const testConfig = getTestModeConfig();
    
    let rcInfo = null;
    if (Capacitor.isNativePlatform()) {
      try {
        const customerInfo = await revenueCatService.getCustomerInfo();
        rcInfo = {
          hasActiveEntitlement: revenueCatService.hasActiveEntitlement('pro'),
          activeSubscriptions: revenueCatService.getActiveSubscriptions().length,
          customerInfo: customerInfo ? {
            originalAppUserId: customerInfo.originalAppUserId,
            activeEntitlements: Object.keys(customerInfo.entitlements.active)
          } : null
        };
      } catch (e) {
        rcInfo = { error: 'Failed to fetch RevenueCat info' };
      }
    }

    setRevenueCatInfo(rcInfo);
    setDebugInfo({
      testConfig,
      platform: getPlatform(),
      isNative: isNativePlatform(),
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleLogStatus = () => {
    logTestModeStatus();
    console.log('Subscription Context:', { isSubscribed, subscription, planType });
    console.log('RevenueCat Info:', revenueCatInfo);
    console.log('Debug Info:', debugInfo);
  };

  const handleViewDatabaseLogs = async () => {
    try {
      console.log('📊 Fetching database logs...');
      console.log('📊 View logs in Supabase at: https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya/editor');
      
      // Show the logs viewer
      setShowLogsViewer(true);
    } catch (error) {
      console.error('❌ Error fetching database logs:', error);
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
          {/* Status Cards */}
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

            {revenueCatInfo && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">RevenueCat Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Badge variant={revenueCatInfo.hasActiveEntitlement ? "default" : "secondary"}>
                    {revenueCatInfo.hasActiveEntitlement ? "✅ PRO" : "❌ FREE"}
                  </Badge>
                  <p className="text-xs">Active Subs: {revenueCatInfo.activeSubscriptions || 0}</p>
                  {revenueCatInfo.customerInfo && (
                    <p className="text-xs text-muted-foreground">
                      User: {revenueCatInfo.customerInfo.originalAppUserId?.substring(0, 8)}...
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Test Actions */}
          <div className="space-y-2">
            <h3 className="font-semibold">Debug Actions</h3>
            <div className="flex flex-wrap gap-2">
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
                variant="outline" 
                onClick={handleViewDatabaseLogs}
              >
                📊 View Database Logs
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => setShowLogsViewer(true)}
              >
                📋 View Logs Panel
              </Button>
              {Capacitor.isNativePlatform() && (
                <Button 
                  size="sm" 
                  variant="default" 
                  onClick={async () => {
                    try {
                      const offerings = await revenueCatService.getOfferings();
                      console.log('📦 RevenueCat Offerings:', offerings);
                    } catch (e) {
                      console.error('❌ Failed to get offerings:', e);
                    }
                  }}
                >
                  🔍 Check RevenueCat Offerings
                </Button>
              )}
            </div>
          </div>

          {/* Subscription Object */}
          {subscription && (
            <div className="space-y-2">
              <h3 className="font-semibold">Subscription Object</h3>
              <div className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto">
                <pre>{JSON.stringify(subscription, null, 2)}</pre>
              </div>
            </div>
          )}

          {/* RevenueCat Info */}
          {revenueCatInfo && (
            <div className="space-y-2">
              <h3 className="font-semibold">RevenueCat Info</h3>
              <div className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto">
                <pre>{JSON.stringify(revenueCatInfo, null, 2)}</pre>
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
