import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, CheckCircle2, XCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { revenueCatService } from '@/services/revenueCatService';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { supabase } from '@/integrations/supabase/client';

interface DiagnosticCheck {
  name: string;
  status: 'pass' | 'fail' | 'warning' | 'pending';
  message: string;
  details?: string;
}

export const IAPDiagnosticPanel: React.FC = () => {
  const [checks, setChecks] = useState<DiagnosticCheck[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const { isSubscribed, subscription } = useSubscription();
  const [isOpen, setIsOpen] = useState(true);

  const runDiagnostics = async () => {
    setIsRunning(true);
    const results: DiagnosticCheck[] = [];

    // Check 1: Platform Detection
    try {
      const isNative = revenueCatService.isNativePlatform();
      results.push({
        name: 'Platform Detection',
        status: isNative ? 'pass' : 'warning',
        message: isNative ? 'Running on native platform' : 'Running on web (IAP not available)',
        details: `Capacitor.isNativePlatform(): ${isNative}`
      });
    } catch (error) {
      results.push({
        name: 'Platform Detection',
        status: 'fail',
        message: 'Failed to detect platform',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 2: RevenueCat Initialization
    try {
      const customerInfo = await revenueCatService.getCustomerInfo();
      results.push({
        name: 'RevenueCat SDK',
        status: customerInfo ? 'pass' : 'warning',
        message: customerInfo ? 'SDK initialized successfully' : 'SDK not initialized',
        details: customerInfo ? `User ID: ${customerInfo.originalAppUserId}` : undefined
      });
    } catch (error) {
      results.push({
        name: 'RevenueCat SDK',
        status: 'fail',
        message: 'SDK initialization failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 3: Offerings Available
    try {
      const offerings = await revenueCatService.loadOfferings();
      const hasOfferings = offerings?.current?.availablePackages?.length > 0;
      results.push({
        name: 'Product Offerings',
        status: hasOfferings ? 'pass' : 'warning',
        message: hasOfferings 
          ? `${offerings.current.availablePackages.length} package(s) available` 
          : 'No offerings available',
        details: hasOfferings 
          ? offerings.current.availablePackages.map((p: any) => p.identifier).join(', ')
          : 'Check RevenueCat dashboard configuration'
      });
    } catch (error) {
      results.push({
        name: 'Product Offerings',
        status: 'fail',
        message: 'Failed to load offerings',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 4: Active Entitlements
    try {
      const hasEntitlement = await revenueCatService.hasActiveEntitlement('pro');
      results.push({
        name: 'Active Entitlements',
        status: hasEntitlement ? 'pass' : 'warning',
        message: hasEntitlement ? 'Pro entitlement active' : 'No active entitlements',
        details: `Subscription status: ${isSubscribed ? 'Active' : 'Inactive'}`
      });
    } catch (error) {
      results.push({
        name: 'Active Entitlements',
        status: 'fail',
        message: 'Failed to check entitlements',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 5: Database Connectivity
    try {
      const { data, error } = await supabase
        .from('native_purchases')
        .select('count')
        .limit(1);
      
      results.push({
        name: 'Database Connection',
        status: error ? 'fail' : 'pass',
        message: error ? 'Database connection failed' : 'Database connected',
        details: error?.message
      });
    } catch (error) {
      results.push({
        name: 'Database Connection',
        status: 'fail',
        message: 'Database query failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 6: User Authentication
    try {
      const { data: { user } } = await supabase.auth.getUser();
      results.push({
        name: 'User Authentication',
        status: user ? 'pass' : 'warning',
        message: user ? 'User authenticated' : 'No user session',
        details: user ? `User ID: ${user.id}` : 'Sign in required'
      });
    } catch (error) {
      results.push({
        name: 'User Authentication',
        status: 'fail',
        message: 'Auth check failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 7: Webhook Events
    try {
      const { data, error } = await supabase
        .from('revenuecat_webhook_events')
        .select('count')
        .limit(1);
      
      results.push({
        name: 'Webhook Integration',
        status: error ? 'warning' : 'pass',
        message: error ? 'Webhook table access issue' : 'Webhook table accessible',
        details: 'Webhook events will be logged here'
      });
    } catch (error) {
      results.push({
        name: 'Webhook Integration',
        status: 'warning',
        message: 'Could not check webhook status',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    setChecks(results);
    setIsRunning(false);
  };

  useEffect(() => {
    runDiagnostics();
  }, []);

  const getStatusIcon = (status: DiagnosticCheck['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'fail':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'warning':
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: DiagnosticCheck['status']) => {
    const variants: Record<DiagnosticCheck['status'], string> = {
      pass: 'bg-green-100 text-green-800',
      fail: 'bg-red-100 text-red-800',
      warning: 'bg-yellow-100 text-yellow-800',
      pending: 'bg-gray-100 text-gray-800'
    };
    
    return <Badge className={variants[status]}>{status.toUpperCase()}</Badge>;
  };

  return (
    <Card className="p-4 border-2 border-primary/20">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold">IAP Diagnostics</h3>
            <Button
              size="sm"
              variant="outline"
              onClick={runDiagnostics}
              disabled={isRunning}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isRunning ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm">
              <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </Button>
          </CollapsibleTrigger>
        </div>

        <CollapsibleContent>
          <div className="space-y-3">
            {checks.map((check, index) => (
              <div key={index} className="border rounded-lg p-3">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(check.status)}
                    <span className="font-medium">{check.name}</span>
                  </div>
                  {getStatusBadge(check.status)}
                </div>
                <p className="text-sm text-muted-foreground ml-7 mb-1">
                  {check.message}
                </p>
                {check.details && (
                  <p className="text-xs text-muted-foreground ml-7 font-mono bg-muted p-2 rounded">
                    {check.details}
                  </p>
                )}
              </div>
            ))}
          </div>

          {subscription && (
            <div className="mt-4 p-3 bg-muted rounded-lg">
              <h4 className="font-semibold mb-2">Current Subscription</h4>
              <div className="text-sm space-y-1">
                <p>Status: <Badge>{subscription.status}</Badge></p>
                {subscription.product_name && <p>Product: {subscription.product_name}</p>}
                {subscription.unit_amount && subscription.currency && (
                  <p>Price: {subscription.currency.toUpperCase()} {(subscription.unit_amount / 100).toFixed(2)}/{subscription.interval}</p>
                )}
                {subscription.current_period_end && (
                  <p>Expires: {new Date(subscription.current_period_end).toLocaleDateString()}</p>
                )}
              </div>
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
};
