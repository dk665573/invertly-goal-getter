import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { 
  Play, 
  Square, 
  RefreshCw, 
  Download, 
  Activity,
  Zap,
  Monitor,
  Smartphone,
  Wifi,
  ShoppingCart,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock
} from 'lucide-react';

import { networkMonitor, NetworkStatus } from '@/services/networkMonitor';
import { deviceCapabilities, DeviceCapabilities } from '@/services/deviceCapabilities';
import { purchaseFlowSimulator, SimulationReport, SimulationStep } from '@/services/purchaseFlowSimulator';
import { isNativePlatform } from '@/services/platformDetection';

interface AdvancedIAPDebuggerProps {
  onClose: () => void;
}

export const AdvancedIAPDebugger: React.FC<AdvancedIAPDebuggerProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState('monitor');
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus | null>(null);
  const [deviceInfo, setDeviceInfo] = useState<DeviceCapabilities | null>(null);
  const [simulation, setSimulation] = useState<SimulationReport | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [realTimeEvents, setRealTimeEvents] = useState<any[]>([]);

  useEffect(() => {
    initializeDebugger();
    return () => {
      if (monitoringActive) {
        networkMonitor.stopMonitoring();
      }
    };
  }, []);

  const initializeDebugger = async () => {
    try {
      // Get initial device capabilities
      const capabilities = await deviceCapabilities.getCapabilities();
      setDeviceInfo(capabilities);

      // Get network status
      const status = await networkMonitor.getCurrentStatus();
      setNetworkStatus(status);

      // Start network monitoring
      networkMonitor.onStatusChange(setNetworkStatus);
      networkMonitor.startMonitoring(10000); // 10 second intervals
      setMonitoringActive(true);

    } catch (error) {
      console.error('Failed to initialize debugger:', error);
    }
  };

  const runPurchaseSimulation = async (productId: string, dryRun: boolean = true) => {
    setIsSimulating(true);
    try {
      const result = await purchaseFlowSimulator.simulateFullPurchaseFlow(productId, dryRun);
      setSimulation(result);
      setActiveTab('simulation');
    } catch (error) {
      console.error('Simulation failed:', error);
      addRealTimeEvent({
        type: 'error',
        message: `Simulation failed: ${error}`,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const runQuickHealthCheck = async () => {
    try {
      const result = await purchaseFlowSimulator.runQuickSimulation('pro_monthly');
      addRealTimeEvent({
        type: result.ready ? 'success' : 'warning',
        message: `Quick health check: ${result.ready ? 'READY' : 'ISSUES FOUND'}`,
        details: result.issues,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      addRealTimeEvent({
        type: 'error',
        message: `Health check failed: ${error}`,
        timestamp: new Date().toISOString()
      });
    }
  };

  const addRealTimeEvent = (event: any) => {
    setRealTimeEvents(prev => [event, ...prev.slice(0, 49)]); // Keep last 50 events
  };

  const downloadReport = () => {
    const report = generateComprehensiveReport();
    const blob = new Blob([report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iap-debug-report-${new Date().getTime()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateComprehensiveReport = (): string => {
    return `# Advanced IAP Debug Report
Generated: ${new Date().toISOString()}

## Network Status
${networkStatus ? `
- Online: ${networkStatus.online ? '✅' : '❌'}
- Connection Type: ${networkStatus.connectionType}
- Effective Type: ${networkStatus.effectiveType}
- Supabase Reachable: ${networkStatus.supabaseReachable ? '✅' : '❌'}
- Validator Reachable: ${networkStatus.validatorReachable ? '✅' : '❌'}
- Apple Reachable: ${networkStatus.appleReachable ? '✅' : '❌'}
` : 'Not available'}

## Device Capabilities
${deviceInfo ? deviceCapabilities.generateCapabilitiesReport() : 'Not available'}

## Latest Simulation
${simulation ? purchaseFlowSimulator.generateSimulationReport(simulation) : 'No simulation run'}

## Real-time Events (Last 20)
${realTimeEvents.slice(0, 20).map(event => 
  `- [${event.timestamp}] ${event.type.toUpperCase()}: ${event.message}${event.details ? '\n  Details: ' + JSON.stringify(event.details) : ''}`
).join('\n')}
`;
  };

  const getStepIcon = (step: SimulationStep) => {
    switch (step.status) {
      case 'success': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'warning': return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'running': return <RefreshCw className="w-4 h-4 animate-spin" />;
      default: return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  if (!isNativePlatform()) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle>Advanced IAP Debugger</CardTitle>
            <CardDescription>
              Advanced debugging is only available on native platforms (iOS/Android)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={onClose}>Close</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-7xl max-h-[95vh] flex flex-col">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Advanced IAP Debugger
                {monitoringActive && (
                  <Badge className="bg-green-100 text-green-800 animate-pulse">
                    Live Monitoring
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                Real-time IAP system analysis and purchase flow simulation
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={runQuickHealthCheck}>
                <Zap className="w-4 h-4 mr-2" />
                Quick Check
              </Button>
              <Button variant="outline" size="sm" onClick={downloadReport}>
                <Download className="w-4 h-4 mr-2" />
                Report
              </Button>
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="monitor">
                <Monitor className="w-4 h-4 mr-2" />
                Monitor
              </TabsTrigger>
              <TabsTrigger value="device">
                <Smartphone className="w-4 h-4 mr-2" />
                Device
              </TabsTrigger>
              <TabsTrigger value="network">
                <Wifi className="w-4 h-4 mr-2" />
                Network
              </TabsTrigger>
              <TabsTrigger value="simulation">
                <ShoppingCart className="w-4 h-4 mr-2" />
                Simulation
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 mt-4">
              <TabsContent value="monitor" className="h-full">
                <div className="space-y-4 h-full">
                  <div className="flex gap-4 mb-4">
                    <Card className="flex-1">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${networkStatus?.online ? 'bg-green-500' : 'bg-red-500'}`} />
                          <span className="font-medium">
                            {networkStatus?.online ? 'Online' : 'Offline'}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {networkStatus?.effectiveType || 'Unknown connection'}
                        </p>
                      </CardContent>
                    </Card>
                    
                    <Card className="flex-1">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2">
                          <Smartphone className="w-4 h-4" />
                          <span className="font-medium">Device Ready</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {deviceInfo?.iapCompatibility.nativeIAPSupported ? 'IAP Supported' : 'IAP Not Available'}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="flex-1">
                    <CardHeader>
                      <CardTitle className="text-lg">Real-time Events</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-64">
                        <div className="space-y-2">
                          {realTimeEvents.map((event, index) => (
                            <div key={index} className="flex items-start gap-2 p-2 rounded border">
                              {event.type === 'success' && <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />}
                              {event.type === 'error' && <XCircle className="w-4 h-4 text-red-500 mt-0.5" />}
                              {event.type === 'warning' && <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5" />}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium">{event.message}</p>
                                {event.details && (
                                  <p className="text-xs text-muted-foreground mt-1">
                                    {Array.isArray(event.details) ? event.details.join(', ') : event.details}
                                  </p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                  {new Date(event.timestamp).toLocaleTimeString()}
                                </p>
                              </div>
                            </div>
                          ))}
                          {realTimeEvents.length === 0 && (
                            <p className="text-sm text-muted-foreground text-center py-8">
                              No events yet. Run a quick check or simulation to see live data.
                            </p>
                          )}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="device" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    {deviceInfo ? (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">Platform</p>
                              <p className="text-lg">{deviceInfo.platform.type}</p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">Memory</p>
                              <p className="text-lg">{deviceInfo.hardware.memory || '?'} GB</p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">Performance</p>
                              <p className="text-lg">{deviceInfo.performance.benchmarkScore}</p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">IAP Ready</p>
                              <p className="text-lg">
                                {deviceInfo.iapCompatibility.nativeIAPSupported ? '✅' : '❌'}
                              </p>
                            </CardContent>
                          </Card>
                        </div>

                        {deviceInfo.iapCompatibility.issues.length > 0 && (
                          <Alert className="border-yellow-200 bg-yellow-50">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertTitle>Device Issues</AlertTitle>
                            <AlertDescription>
                              <ul className="mt-2 space-y-1">
                                {deviceInfo.iapCompatibility.issues.map((issue, index) => (
                                  <li key={index}>• {issue}</li>
                                ))}
                              </ul>
                            </AlertDescription>
                          </Alert>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-32">
                        <RefreshCw className="w-6 h-6 animate-spin" />
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="network" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    {networkStatus ? (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">Status</p>
                              <div className="flex items-center justify-center gap-2 mt-1">
                                <div className={`w-2 h-2 rounded-full ${networkStatus.online ? 'bg-green-500' : 'bg-red-500'}`} />
                                <span>{networkStatus.online ? 'Online' : 'Offline'}</span>
                              </div>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">Type</p>
                              <p className="text-lg">{networkStatus.effectiveType || 'Unknown'}</p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4 text-center">
                              <p className="text-sm font-medium">Speed</p>
                              <p className="text-lg">
                                {networkStatus.downlink ? `${networkStatus.downlink} Mbps` : 'Unknown'}
                              </p>
                            </CardContent>
                          </Card>
                        </div>

                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg">Endpoint Connectivity</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span>Supabase Backend</span>
                                {networkStatus.supabaseReachable ? 
                                  <CheckCircle className="w-4 h-4 text-green-500" /> : 
                                  <XCircle className="w-4 h-4 text-red-500" />
                                }
                              </div>
                              <div className="flex items-center justify-between">
                                <span>Receipt Validator</span>
                                {networkStatus.validatorReachable ? 
                                  <CheckCircle className="w-4 h-4 text-green-500" /> : 
                                  <XCircle className="w-4 h-4 text-red-500" />
                                }
                              </div>
                              <div className="flex items-center justify-between">
                                <span>Apple Servers</span>
                                {networkStatus.appleReachable ? 
                                  <CheckCircle className="w-4 h-4 text-green-500" /> : 
                                  <XCircle className="w-4 h-4 text-red-500" />
                                }
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-32">
                        <RefreshCw className="w-6 h-6 animate-spin" />
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="simulation" className="h-full">
                <div className="space-y-4 h-full">
                  <div className="flex gap-2">
                    <Button 
                      onClick={() => runPurchaseSimulation('pro_monthly', true)}
                      disabled={isSimulating}
                    >
                      {isSimulating ? (
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 mr-2" />
                      )}
                      Simulate Monthly Purchase
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => runPurchaseSimulation('pro_annual', true)}
                      disabled={isSimulating}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Simulate Annual Purchase
                    </Button>
                  </div>

                  {simulation && (
                    <Card className="flex-1">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg">
                            Simulation Results - {simulation.productId}
                          </CardTitle>
                          <Badge className={simulation.overallSuccess ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                            {simulation.overallSuccess ? 'SUCCESS' : 'FAILED'}
                          </Badge>
                        </div>
                        <CardDescription>
                          Duration: {simulation.totalDuration}ms | 
                          Steps: {simulation.summary.successfulSteps}/{simulation.steps.length}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ScrollArea className="h-64">
                          <div className="space-y-2">
                            {simulation.steps.map((step, index) => (
                              <div key={step.id} className="flex items-center gap-3 p-2 rounded border">
                                {getStepIcon(step)}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between">
                                    <span className="font-medium">{step.name}</span>
                                    <span className="text-sm text-muted-foreground">
                                      {step.duration}ms
                                    </span>
                                  </div>
                                  <p className="text-sm text-muted-foreground">{step.description}</p>
                                  {step.error && (
                                    <p className="text-sm text-red-600 mt-1">Error: {step.error}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>

                        {simulation.summary.criticalIssues.length > 0 && (
                          <Alert className="mt-4 border-red-200 bg-red-50">
                            <XCircle className="h-4 w-4" />
                            <AlertTitle>Critical Issues</AlertTitle>
                            <AlertDescription>
                              <ul className="mt-2 space-y-1">
                                {simulation.summary.criticalIssues.map((issue, index) => (
                                  <li key={index}>• {issue}</li>
                                ))}
                              </ul>
                            </AlertDescription>
                          </Alert>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};