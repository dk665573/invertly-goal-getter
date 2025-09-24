import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';

interface IAPLog {
  id: string;
  user_id: string;
  session_id: string;
  event_type: string;
  event_data: any;
  environment_info: any;
  error_info: any;
  event_timestamp: string;
}

interface PurchaseAttempt {
  id: string;
  product_id: string;
  attempt_status: string;
  apple_transaction_id?: string;
  error_message?: string;
  environment_data: any;
  attempt_started_at: string;
  last_updated_at: string;
}

export const IAPLogsViewer: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [logs, setLogs] = useState<IAPLog[]>([]);
  const [attempts, setAttempts] = useState<PurchaseAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'logs' | 'attempts'>('logs');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch logs
      const { data: logsData, error: logsError } = await supabase.rpc('get_recent_iap_logs', {
        hours_back: 48,
        limit_count: 50
      });

      if (logsError) {
        console.error('Error fetching logs:', logsError);
      } else {
        setLogs(logsData || []);
      }

      // Fetch purchase attempts
      const { data: attemptsData, error: attemptsError } = await supabase
        .from('iap_purchase_attempts')
        .select('*')
        .order('attempt_started_at', { ascending: false })
        .limit(20);

      if (attemptsError) {
        console.error('Error fetching attempts:', attemptsError);
      } else {
        setAttempts(attemptsData || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const getEventTypeBadgeColor = (eventType: string) => {
    if (eventType.includes('error') || eventType.includes('failed')) return 'destructive';
    if (eventType.includes('success') || eventType.includes('verified')) return 'default';
    if (eventType.includes('init') || eventType.includes('start')) return 'secondary';
    return 'outline';
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'finished':
      case 'verified': return 'default';
      case 'failed':
      case 'cancelled': return 'destructive';
      case 'initiated': return 'secondary';
      default: return 'outline';
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
        <Card className="w-96 h-48 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
            <p>Loading IAP logs...</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-6xl max-h-[90vh] flex flex-col">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>📊 IAP Database Logs</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={fetchData}>
                Refresh
              </Button>
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant={activeTab === 'logs' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('logs')}
            >
              Event Logs ({logs.length})
            </Button>
            <Button
              variant={activeTab === 'attempts' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('attempts')}
            >
              Purchase Attempts ({attempts.length})
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            {activeTab === 'logs' ? (
              <div className="space-y-3">
                {logs.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No IAP logs found. Try using the app on iPhone and then refresh.
                  </div>
                ) : (
                  logs.map((log) => (
                    <Card key={log.id} className="p-3">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={getEventTypeBadgeColor(log.event_type)}>
                            {log.event_type}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatTimestamp(log.event_timestamp)}
                          </span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          Session: {log.session_id.slice(-8)}
                        </Badge>
                      </div>
                      
                      {/* Environment Info */}
                      {log.environment_info && Object.keys(log.environment_info).length > 0 && (
                        <div className="mb-2">
                          <p className="text-xs font-medium mb-1">Environment:</p>
                          <div className="text-xs bg-muted p-2 rounded font-mono">
                            <div>Platform: {log.environment_info.platform}</div>
                            <div>Native: {log.environment_info.isNativePlatform ? 'Yes' : 'No'}</div>
                            <div>Server URL: {log.environment_info.serverUrl || 'unknown'}</div>
                            <div>Hostname: {log.environment_info.hostname}</div>
                            {log.environment_info.bundleId && (
                              <div>Bundle ID: {log.environment_info.bundleId}</div>
                            )}
                          </div>
                        </div>
                      )}
                      
                      {/* Event Data */}
                      {log.event_data && Object.keys(log.event_data).length > 0 && (
                        <div className="mb-2">
                          <p className="text-xs font-medium mb-1">Event Data:</p>
                          <div className="text-xs bg-muted p-2 rounded font-mono max-h-32 overflow-auto">
                            <pre>{JSON.stringify(log.event_data, null, 2)}</pre>
                          </div>
                        </div>
                      )}
                      
                      {/* Error Info */}
                      {log.error_info && Object.keys(log.error_info).length > 0 && (
                        <div>
                          <p className="text-xs font-medium mb-1 text-destructive">Error Info:</p>
                          <div className="text-xs bg-destructive/10 p-2 rounded font-mono">
                            <pre>{JSON.stringify(log.error_info, null, 2)}</pre>
                          </div>
                        </div>
                      )}
                    </Card>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {attempts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No purchase attempts found.
                  </div>
                ) : (
                  attempts.map((attempt) => (
                    <Card key={attempt.id} className="p-3">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={getStatusBadgeColor(attempt.attempt_status)}>
                            {attempt.attempt_status.toUpperCase()}
                          </Badge>
                          <span className="font-medium">{attempt.product_id}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {formatTimestamp(attempt.attempt_started_at)}
                        </span>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        {attempt.apple_transaction_id && (
                          <div>
                            <span className="font-medium">Transaction ID: </span>
                            <code className="text-xs">{attempt.apple_transaction_id}</code>
                          </div>
                        )}
                        
                        {attempt.error_message && (
                          <div>
                            <span className="font-medium text-destructive">Error: </span>
                            <span className="text-xs">{attempt.error_message}</span>
                          </div>
                        )}
                        
                        <div className="text-xs text-muted-foreground">
                          Last Updated: {formatTimestamp(attempt.last_updated_at)}
                        </div>
                        
                        {attempt.environment_data && (
                          <details className="text-xs">
                            <summary className="cursor-pointer font-medium">Environment Data</summary>
                            <div className="mt-1 bg-muted p-2 rounded font-mono">
                              <pre>{JSON.stringify(attempt.environment_data, null, 2)}</pre>
                            </div>
                          </details>
                        )}
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};