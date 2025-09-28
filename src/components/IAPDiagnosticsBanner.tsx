import React, { useState, useEffect } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle, X, RefreshCw } from 'lucide-react';
import { nativePurchaseService } from '@/services/nativePurchaseService';
import { isNativePlatform } from '@/services/platformDetection';

interface IAPDiagnosticsState {
  pluginPresent: boolean;
  storeExists: boolean;
  productsValid: { [key: string]: boolean };
  productErrors: { [key: string]: string };
  hasChecked: boolean;
}

export const IAPDiagnosticsBanner = () => {
  const [diagnostics, setDiagnostics] = useState<IAPDiagnosticsState>({
    pluginPresent: false,
    storeExists: false,
    productsValid: {},
    productErrors: {},
    hasChecked: false
  });
  const [isVisible, setIsVisible] = useState(false);
  const [isRechecking, setIsRechecking] = useState(false);

  const checkIAPStatus = async () => {
    if (!isNativePlatform()) return;
    
    try {
      const preflightResult = await nativePurchaseService.preflight();
      const nativeStatus = nativePurchaseService.getLastNativeStatus();
      const snapshot = nativePurchaseService.getDiagnosticsSnapshot();
      
      // Extract product validity from preflight result
      const monthlyProduct = preflightResult.products?.monthly;
      const annualProduct = preflightResult.products?.annual;
      
      const monthlyValid = typeof monthlyProduct === 'object' && monthlyProduct.valid === true;
      const annualValid = typeof annualProduct === 'object' && annualProduct.valid === true;
      
      const pluginPresent = preflightResult.pluginPresent ?? (preflightResult.hasStore || nativeStatus?.storeExists || nativeStatus?.cdvPurchaseExists);
      
      const newDiagnostics = {
        pluginPresent,
        storeExists: preflightResult.hasStore,
        productsValid: {
          pro_monthly: monthlyValid,
          pro_annual: annualValid
        },
        productErrors: {
          pro_monthly: !monthlyValid ? 'Product not available in App Store Connect or region restricted' : '',
          pro_annual: !annualValid ? 'Product not available in App Store Connect or region restricted' : ''
        },
        hasChecked: true
      };
      
      setDiagnostics(newDiagnostics);
      
      // Show banner if there are issues
      const hasIssues = !newDiagnostics.pluginPresent || 
                       !newDiagnostics.storeExists || 
                       !newDiagnostics.productsValid.pro_monthly || 
                       !newDiagnostics.productsValid.pro_annual;
      
      setIsVisible(hasIssues);
    } catch (error) {
      console.error('IAP diagnostics check failed:', error);
      setDiagnostics(prev => ({ ...prev, hasChecked: true }));
      setIsVisible(true);
    }
  };

  const handleRecheck = async () => {
    setIsRechecking(true);
    await checkIAPStatus();
    setIsRechecking(false);
  };

  const copyASCChecklist = async () => {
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

Current Issues Detected:
${!diagnostics.pluginPresent ? '⚠️ Plugin not present in build - Run: npx cap sync ios → clean → rebuild' : '✅ Plugin present'}
${!diagnostics.storeExists ? '⚠️ Store not accessible' : '✅ Store accessible'}
${!diagnostics.productsValid.pro_monthly ? '⚠️ pro_monthly not valid' : '✅ pro_monthly valid'}
${!diagnostics.productsValid.pro_annual ? '⚠️ pro_annual not valid' : '✅ pro_annual valid'}`;

    try {
      await navigator.clipboard.writeText(checklist);
      console.log('📋 ASC Checklist copied to clipboard');
    } catch (error) {
      console.log('📋 ASC Checklist (copy failed):', checklist);
    }
  };

  useEffect(() => {
    if (isNativePlatform()) {
      // Initial check after a delay to let native initialize
      setTimeout(checkIAPStatus, 3000);
    }
  }, []);

  if (!isVisible || !diagnostics.hasChecked) return null;

  const allGood = diagnostics.pluginPresent && 
                  diagnostics.storeExists && 
                  diagnostics.productsValid.pro_monthly && 
                  diagnostics.productsValid.pro_annual;

  if (allGood) return null;

  return (
    <Alert className="mx-4 mt-4 border-yellow-200 bg-yellow-50">
      <AlertTriangle className="h-4 w-4" />
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <AlertTitle>IAP Configuration Issues Detected</AlertTitle>
          <AlertDescription className="mt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2">
                {diagnostics.pluginPresent ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
                <span className="text-sm">Plugin Present</span>
              </div>
              <div className="flex items-center gap-2">
                {diagnostics.storeExists ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
                <span className="text-sm">Store Access</span>
              </div>
              <div className="flex items-center gap-2">
                {diagnostics.productsValid.pro_monthly ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
                <span className="text-sm">Monthly Product</span>
              </div>
              <div className="flex items-center gap-2">
                {diagnostics.productsValid.pro_annual ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
                <span className="text-sm">Annual Product</span>
              </div>
            </div>
            
            {!diagnostics.pluginPresent && (
              <div className="mt-2 p-2 bg-red-50 rounded text-sm">
                <strong>Missing Plugin:</strong> Run <code>npx cap sync ios</code> → Clean Build Folder → Archive → Upload new TestFlight build
              </div>
            )}
            
            {diagnostics.pluginPresent && (!diagnostics.productsValid.pro_monthly || !diagnostics.productsValid.pro_annual) && (
              <div className="mt-2 p-2 bg-yellow-50 rounded text-sm">
                <strong>Invalid Products:</strong> Check App Store Connect - products must be "Ready for Sale" with exact IDs: pro_monthly, pro_annual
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
            onClick={copyASCChecklist}
          >
            Copy ASC Checklist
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