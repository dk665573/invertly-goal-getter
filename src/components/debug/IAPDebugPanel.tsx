import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { diagnosticLogger } from '@/services/diagnosticLogger';
import { revenueCatService } from '@/services/revenueCatService';
import { BUILD_INFO } from '@/config/buildInfo';
import { RefreshCw, Copy, CheckCircle, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface IAPDebugPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const IAPDebugPanel: React.FC<IAPDebugPanelProps> = ({ isOpen, onClose }) => {
  const [snapshot, setSnapshot] = useState<any>(null);
  const [methodLogs, setMethodLogs] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { toast } = useToast();

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      const newSnapshot = await diagnosticLogger.captureSnapshot();
      setSnapshot(newSnapshot);
      setMethodLogs(diagnosticLogger.getMethodCallLogs(50));
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshData();
    }
  }, [isOpen]);

  const copyToClipboard = async (data: any) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      toast({
        title: 'Copied to clipboard',
        description: 'Debug data copied successfully'
      });
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const copyDiagnosticReport = async () => {
    const report = {
      buildInfo: BUILD_INFO,
      snapshot,
      methodLogs: methodLogs.slice(-20),
      revenueCatStatus: {
        isInitialized: revenueCatService.getInitializationStatus(),
        hasActiveEntitlement: revenueCatService.hasActiveEntitlement('pro')
      },
      timestamp: new Date().toISOString()
    };
    
    await copyToClipboard(report);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>IAP Debug Panel</span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={copyDiagnosticReport}
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy Report
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={refreshData}
                disabled={isRefreshing}
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="build" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="build">Build Info</TabsTrigger>
            <TabsTrigger value="snapshot">Snapshot</TabsTrigger>
            <TabsTrigger value="logs">Method Logs</TabsTrigger>
            <TabsTrigger value="status">RC Status</TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[500px] mt-4">
            <TabsContent value="build" className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="font-semibold">Build Timestamp:</span>
                  <span className="font-mono text-sm">{BUILD_INFO.BUILD_TIMESTAMP}</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="font-semibold">Build ID:</span>
                  <span className="font-mono text-sm">{BUILD_INFO.BUILD_ID}</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="font-semibold">Code Version:</span>
                  <span className="font-mono text-sm">{BUILD_INFO.CODE_VERSION}</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="font-semibold">Commit Hash:</span>
                  <span className="font-mono text-sm">{BUILD_INFO.COMMIT_HASH}</span>
                </div>
                <div className="p-2 bg-muted rounded">
                  <span className="font-semibold">Features:</span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {BUILD_INFO.FEATURES.map(feature => (
                      <Badge key={feature} variant="secondary">{feature}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="snapshot" className="space-y-4">
              {snapshot && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 bg-muted rounded">
                      <div className="font-semibold text-sm mb-1">Platform</div>
                      <div className="font-mono text-xs">{snapshot.platform}</div>
                    </div>
                    <div className="p-2 bg-muted rounded">
                      <div className="font-semibold text-sm mb-1">Native</div>
                      <div className="flex items-center gap-2">
                        {snapshot.isNativePlatform ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                        <span className="text-xs">{snapshot.isNativePlatform ? 'Yes' : 'No'}</span>
                      </div>
                    </div>
                    <div className="p-2 bg-muted rounded">
                      <div className="font-semibold text-sm mb-1">RC Plugin</div>
                      <div className="flex items-center gap-2">
                        {snapshot.rcPluginAvailable ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                        <span className="text-xs">{snapshot.rcPluginAvailable ? 'Available' : 'Not Available'}</span>
                      </div>
                    </div>
                    <div className="p-2 bg-muted rounded">
                      <div className="font-semibold text-sm mb-1">Network</div>
                      <div className="flex items-center gap-2">
                        {snapshot.isOnline ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                        <span className="text-xs">{snapshot.connectionType}</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-2 bg-muted rounded">
                    <div className="font-semibold text-sm mb-1">User</div>
                    <div className="font-mono text-xs">{snapshot.userEmail || 'Not authenticated'}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => copyToClipboard(snapshot)}
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Snapshot JSON
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="logs" className="space-y-2">
              {methodLogs.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  No method logs yet
                </div>
              ) : (
                methodLogs.map((log, index) => (
                  <div key={index} className="p-3 bg-muted rounded text-sm">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold font-mono">{log.method}</span>
                      <div className="flex items-center gap-2">
                        {log.duration && (
                          <Badge variant="secondary">{log.duration}ms</Badge>
                        )}
                        {log.success === true && (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        )}
                        {log.success === false && (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                    </div>
                    {log.error && (
                      <div className="text-xs text-red-600 mt-1">
                        {log.error.message}
                      </div>
                    )}
                  </div>
                ))
              )}
            </TabsContent>

            <TabsContent value="status" className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 bg-muted rounded">
                  <span className="font-semibold">SDK Initialized</span>
                  {revenueCatService.getInitializationStatus() ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded">
                  <span className="font-semibold">Pro Entitlement</span>
                  {revenueCatService.hasActiveEntitlement('pro') ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                </div>
                <div className="p-3 bg-muted rounded">
                  <div className="font-semibold mb-2">Active Subscriptions</div>
                  <div className="text-sm">
                    {revenueCatService.getActiveSubscriptions().length === 0 ? (
                      <span className="text-muted-foreground">None</span>
                    ) : (
                      revenueCatService.getActiveSubscriptions().map((sub: any, idx) => (
                        <div key={idx} className="font-mono text-xs">
                          {sub.productIdentifier}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
