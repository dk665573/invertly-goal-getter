import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  RefreshCw, 
  Copy, 
  Download,
  Wifi,
  Shield,
  Package,
  Settings,
  Smartphone
} from 'lucide-react';
import { iapDiagnosticsService, ComprehensiveDiagnostics } from '@/services/iapDiagnostics';
import { isNativePlatform } from '@/services/platformDetection';

interface EnhancedIAPDiagnosticsProps {
  onClose: () => void;
}

export const EnhancedIAPDiagnostics: React.FC<EnhancedIAPDiagnosticsProps> = ({ onClose }) => {
  const [diagnostics, setDiagnostics] = useState<ComprehensiveDiagnostics | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const runDiagnostics = async () => {
    setLoading(true);
    try {
      const result = await iapDiagnosticsService.runComprehensiveDiagnostics();
      setDiagnostics(result);
    } catch (error) {
      console.error('Failed to run diagnostics:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyReport = async () => {
    if (!diagnostics) return;
    
    try {
      const report = await iapDiagnosticsService.generateDiagnosticsReport();
      await navigator.clipboard.writeText(report);
      console.log('📋 Diagnostics report copied to clipboard');
    } catch (error) {
      console.error('Failed to copy report:', error);
    }
  };

  const StatusIcon: React.FC<{ status: boolean; className?: string }> = ({ status, className = "w-4 h-4" }) => {
    return status ? (
      <CheckCircle className={`${className} text-green-500`} />
    ) : (
      <XCircle className={`${className} text-red-500`} />
    );
  };

  useEffect(() => {
    if (isNativePlatform()) {
      runDiagnostics();
    } else {
      setLoading(false);
    }
  }, []);

  if (!isNativePlatform()) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle>IAP Diagnostics</CardTitle>
            <CardDescription>
              Diagnostics are only available on native platforms (iOS/Android)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={onClose}>Close</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
        <Card className="w-96 h-48 flex items-center justify-center">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
            <p>Running comprehensive diagnostics...</p>
          </div>
        </Card>
      </div>
    );
  }

  if (!diagnostics) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle>Diagnostics Failed</CardTitle>
            <CardDescription>
              Unable to run diagnostics. Please try again.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={runDiagnostics}>Retry</Button>
            <Button variant="outline" onClick={onClose}>Close</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const overallHealth = diagnostics.criticalIssues.length === 0;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-6xl max-h-[90vh] flex flex-col">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                🔍 Enhanced IAP Diagnostics
                {overallHealth ? (
                  <Badge className="bg-green-100 text-green-800">Healthy</Badge>
                ) : (
                  <Badge variant="destructive">Issues Found</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Generated: {new Date(diagnostics.timestamp).toLocaleString()}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={runDiagnostics}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
              <Button variant="outline" size="sm" onClick={copyReport}>
                <Copy className="w-4 h-4 mr-2" />
                Copy Report
              </Button>
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="platform">Platform</TabsTrigger>
              <TabsTrigger value="plugin">Plugin</TabsTrigger>
              <TabsTrigger value="network">Network</TabsTrigger>
              <TabsTrigger value="auth">Auth</TabsTrigger>
              <TabsTrigger value="products">Products</TabsTrigger>
            </TabsList>

            <div className="flex-1 mt-4">
              <TabsContent value="overview" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    {/* Critical Issues */}
                    {diagnostics.criticalIssues.length > 0 && (
                      <Alert className="border-red-200 bg-red-50">
                        <XCircle className="h-4 w-4" />
                        <AlertTitle>Critical Issues ({diagnostics.criticalIssues.length})</AlertTitle>
                        <AlertDescription>
                          <ul className="mt-2 space-y-1">
                            {diagnostics.criticalIssues.map((issue, index) => (
                              <li key={index} className="flex items-start gap-2">
                                <span className="text-red-600">•</span>
                                {issue}
                              </li>
                            ))}
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Recommendations */}
                    {diagnostics.recommendations.length > 0 && (
                      <Alert className="border-yellow-200 bg-yellow-50">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Recommendations ({diagnostics.recommendations.length})</AlertTitle>
                        <AlertDescription>
                          <ul className="mt-2 space-y-1">
                            {diagnostics.recommendations.map((rec, index) => (
                              <li key={index} className="flex items-start gap-2">
                                <span className="text-yellow-600">•</span>
                                {rec}
                              </li>
                            ))}
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* System Status Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card>
                        <CardContent className="p-4 text-center">
                          <Smartphone className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm font-medium">Platform</p>
                          <StatusIcon status={diagnostics.platform.isNative} className="w-6 h-6 mx-auto mt-1" />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-4 text-center">
                          <Package className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm font-medium">Plugin</p>
                          <StatusIcon status={diagnostics.plugin.present} className="w-6 h-6 mx-auto mt-1" />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-4 text-center">
                          <Wifi className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm font-medium">Network</p>
                          <StatusIcon status={diagnostics.network.online && diagnostics.network.supabaseReachable} className="w-6 h-6 mx-auto mt-1" />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-4 text-center">
                          <Shield className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm font-medium">Auth</p>
                          <StatusIcon status={diagnostics.authentication.userAuthenticated} className="w-6 h-6 mx-auto mt-1" />
                        </CardContent>
                      </Card>
                    </div>

                    {/* Success Status */}
                    {overallHealth && (
                      <Alert className="border-green-200 bg-green-50">
                        <CheckCircle className="h-4 w-4" />
                        <AlertTitle>All Systems Operational</AlertTitle>
                        <AlertDescription>
                          No critical issues detected. IAP should function correctly.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="platform" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium">Native Platform</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.platform.isNative} />
                          <span>{diagnostics.platform.isNative ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Platform Type</p>
                        <p className="text-sm text-muted-foreground">{diagnostics.platform.platform}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Capacitor Available</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.platform.capacitorAvailable} />
                          <span>{diagnostics.platform.capacitorAvailable ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Capacitor Version</p>
                        <p className="text-sm text-muted-foreground">{diagnostics.platform.capacitorVersion || 'Unknown'}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm font-medium">User Agent</p>
                      <p className="text-xs text-muted-foreground break-all">{diagnostics.platform.userAgent}</p>
                    </div>
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="plugin" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium">Plugin Present</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.plugin.present} />
                          <span>{diagnostics.plugin.present ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Store Available</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.plugin.storeAvailable} />
                          <span>{diagnostics.plugin.storeAvailable ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">CdvPurchase Available</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.plugin.cdvPurchaseAvailable} />
                          <span>{diagnostics.plugin.cdvPurchaseAvailable ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Initialization Time</p>
                        <p className="text-sm text-muted-foreground">
                          {diagnostics.plugin.initializationTime ? `${diagnostics.plugin.initializationTime}ms` : 'N/A'}
                        </p>
                      </div>
                    </div>
                    {diagnostics.plugin.storeProperties.length > 0 && (
                      <div>
                        <p className="text-sm font-medium">Store Properties</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {diagnostics.plugin.storeProperties.map((prop, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {prop}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="network" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium">Online Status</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.network.online} />
                          <span>{diagnostics.network.online ? 'Online' : 'Offline'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Connection Type</p>
                        <p className="text-sm text-muted-foreground">{diagnostics.network.connectionType || 'Unknown'}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Supabase Reachable</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.network.supabaseReachable} />
                          <span>{diagnostics.network.supabaseReachable ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Validator Reachable</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.network.validatorReachable} />
                          <span>{diagnostics.network.validatorReachable ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="auth" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium">Has Session</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.authentication.hasSession} />
                          <span>{diagnostics.authentication.hasSession ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Session Valid</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.authentication.sessionValid} />
                          <span>{diagnostics.authentication.sessionValid ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">User Authenticated</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.authentication.userAuthenticated} />
                          <span>{diagnostics.authentication.userAuthenticated ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Token Expiry</p>
                        <p className="text-sm text-muted-foreground">
                          {diagnostics.authentication.tokenExpiry ? 
                            new Date(diagnostics.authentication.tokenExpiry).toLocaleString() : 
                            'Unknown'
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="products" className="h-full">
                <ScrollArea className="h-full">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium">Load Attempted</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.products.loadAttempted} />
                          <span>{diagnostics.products.loadAttempted ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Load Successful</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.products.loadSuccessful} />
                          <span>{diagnostics.products.loadSuccessful ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Monthly Product Valid</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.products.monthlyValid} />
                          <span>{diagnostics.products.monthlyValid ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Annual Product Valid</p>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={diagnostics.products.annualValid} />
                          <span>{diagnostics.products.annualValid ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                    </div>

                    {diagnostics.products.loadErrors.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-red-600">Load Errors</p>
                        <ul className="mt-1 space-y-1">
                          {diagnostics.products.loadErrors.map((error, index) => (
                            <li key={index} className="text-sm text-red-600">• {error}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {diagnostics.products.productDetails.length > 0 && (
                      <div>
                        <p className="text-sm font-medium">Product Details</p>
                        <div className="mt-2 space-y-2">
                          {diagnostics.products.productDetails.map((product, index) => (
                            <Card key={index} className="p-3">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-medium">{product.identifier || product.id}</span>
                                  <StatusIcon status={product.valid} />
                                </div>
                                {product.title && <p className="text-sm text-muted-foreground">{product.title}</p>}
                                {product.priceString && <p className="text-sm">{product.priceString}</p>}
                                {product.state && <Badge variant="outline">{product.state}</Badge>}
                                {product.error && <p className="text-sm text-red-600">{product.error}</p>}
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </div>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};