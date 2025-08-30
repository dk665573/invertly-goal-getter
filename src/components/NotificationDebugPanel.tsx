import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useNotifications } from '@/hooks/useNotifications';
import { Capacitor } from '@capacitor/core';
import { Bug, Zap, Clock, Settings, CheckCircle } from 'lucide-react';

export const NotificationDebugPanel = () => {
  const { 
    permission, 
    debugNotifications, 
    scheduleTestNotification, 
    checkPendingNotifications, 
    requestPermission 
  } = useNotifications();
  
  const [testResults, setTestResults] = useState<string[]>([]);
  
  const addTestResult = (result: string) => {
    setTestResults(prev => [...prev, `${new Date().toLocaleTimeString()}: ${result}`]);
  };

  const handleComprehensiveDebug = async () => {
    addTestResult('Starting comprehensive debug...');
    await debugNotifications();
    addTestResult('Comprehensive debug completed - check console & database');
  };

  const handleTestNotification = async () => {
    addTestResult('Scheduling test notification for 30 seconds...');
    const testId = await scheduleTestNotification();
    if (testId) {
      addTestResult(`Test notification #${testId} scheduled - watch for delivery!`);
    }
  };

  const handlePendingCheck = async () => {
    addTestResult('Checking pending notifications...');
    await checkPendingNotifications();
    addTestResult('Pending notifications check completed - see console');
  };

  const handlePermissionRequest = async () => {
    addTestResult('Requesting notification permissions...');
    const granted = await requestPermission();
    addTestResult(`Permission ${granted ? 'GRANTED' : 'DENIED'}`);
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bug className="h-5 w-5" />
          Notification Debug Panel
        </CardTitle>
        <CardDescription>
          Debug notification delivery issues and test native functionality
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Status Info */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="font-semibold">Platform Status</h4>
            <Badge variant={Capacitor.isNativePlatform() ? "default" : "secondary"}>
              {Capacitor.getPlatform()}
            </Badge>
            <Badge variant={Capacitor.isNativePlatform() ? "default" : "outline"}>
              {Capacitor.isNativePlatform() ? "Native" : "Web"}
            </Badge>
          </div>
          
          <div className="space-y-2">
            <h4 className="font-semibold">Permission Status</h4>
            <Badge variant={
              permission === 'granted' ? "default" : 
              permission === 'denied' ? "destructive" : "secondary"
            }>
              {permission}
            </Badge>
          </div>
        </div>

        {/* Debug Actions */}
        <div className="space-y-3">
          <h4 className="font-semibold">Debug Actions</h4>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button 
              onClick={handlePermissionRequest}
              variant="outline" 
              size="sm"
              className="flex items-center gap-2"
            >
              <Settings className="h-4 w-4" />
              Request Permissions
            </Button>
            
            <Button 
              onClick={handleTestNotification}
              variant="outline" 
              size="sm"
              className="flex items-center gap-2"
            >
              <Zap className="h-4 w-4" />
              Test Notification (30s)
            </Button>
            
            <Button 
              onClick={handlePendingCheck}
              variant="outline" 
              size="sm"
              className="flex items-center gap-2"
            >
              <Clock className="h-4 w-4" />
              Check Pending
            </Button>
            
            <Button 
              onClick={handleComprehensiveDebug}
              variant="default" 
              size="sm"
              className="flex items-center gap-2"
            >
              <Bug className="h-4 w-4" />
              Full Debug
            </Button>
          </div>
        </div>

        {/* Test Results */}
        {testResults.length > 0 && (
          <div className="space-y-2">
            <h4 className="font-semibold">Test Results</h4>
            <div className="bg-muted p-3 rounded-md max-h-40 overflow-y-auto">
              {testResults.map((result, index) => (
                <div key={index} className="text-sm font-mono mb-1">
                  {result}
                </div>
              ))}
            </div>
            <Button 
              onClick={() => setTestResults([])}
              variant="ghost" 
              size="sm"
            >
              Clear Results
            </Button>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded-md">
          <h5 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">
            Debugging Steps:
          </h5>
          <ol className="text-sm text-blue-700 dark:text-blue-300 space-y-1 list-decimal list-inside">
            <li>Check permission status and request if needed</li>
            <li>Run "Test Notification" - watch for delivery in 30 seconds</li>
            <li>Use "Check Pending" to verify notifications are queued</li>
            <li>Run "Full Debug" for comprehensive device diagnostics</li>
            <li>Check console logs and database notification_logs table</li>
          </ol>
        </div>

        {/* Android-specific tips */}
        {Capacitor.getPlatform() === 'android' && (
          <div className="bg-orange-50 dark:bg-orange-950 p-3 rounded-md">
            <h5 className="font-semibold text-orange-800 dark:text-orange-200 mb-2">
              Android Troubleshooting:
            </h5>
            <ul className="text-sm text-orange-700 dark:text-orange-300 space-y-1 list-disc list-inside">
              <li>Disable battery optimization: Settings → Battery → Battery Optimization</li>
              <li>Allow background activity: Settings → Apps → [App] → Battery → Unrestricted</li>
              <li>Check Do Not Disturb is disabled</li>
              <li>Verify notification channel settings</li>
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};