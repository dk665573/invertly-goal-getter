import React from 'react';
import { IAPDiagnosticPanel } from '@/components/IAPDiagnosticPanel';
import { IAPTestingChecklist } from '@/components/IAPTestingChecklist';

const IAPTesting: React.FC = () => {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">IAP Testing Dashboard</h1>
        <p className="text-muted-foreground">
          Comprehensive diagnostics and testing checklist for RevenueCat in-app purchases
        </p>
      </div>

      <IAPDiagnosticPanel />
      <IAPTestingChecklist />

      <div className="bg-muted p-4 rounded-lg">
        <h3 className="font-semibold mb-2">Quick Start Guide</h3>
        <ol className="list-decimal list-inside space-y-1 text-sm">
          <li>Add your RevenueCat API key in <code className="bg-background px-1 rounded">src/contexts/SubscriptionContext.tsx</code></li>
          <li>Configure products and entitlements in RevenueCat dashboard</li>
          <li>Set up webhook pointing to your Supabase edge function</li>
          <li>Run diagnostics above to verify configuration</li>
          <li>Use checklist to systematically test all functionality</li>
          <li>Test on TestFlight with sandbox account</li>
        </ol>
      </div>
    </div>
  );
};

export default IAPTesting;
