import React, { useState, useEffect } from 'react';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Copy, CheckCircle } from 'lucide-react';
import { isNativePlatform } from '@/services/platformDetection';
import { nativePurchaseService } from '@/services/nativePurchaseService';

export const BuildGuardModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasChecked, setHasChecked] = useState(false);
  const [copied, setCopied] = useState(false);

  const fixInstructions = `Fix Missing IAP Plugin:

1. Open Terminal in your project directory
2. Run: npx cap sync ios
3. Open Xcode
4. Product → Clean Build Folder
5. Archive your app
6. Upload new build to TestFlight
7. Wait for processing (5-10 minutes)
8. Install fresh build from TestFlight

The plugin is missing because the build was created before syncing Capacitor plugins.`;

  const copyInstructions = async () => {
    try {
      await navigator.clipboard.writeText(fixInstructions);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.log('Copy failed, logging instructions:', fixInstructions);
    }
  };

  const checkForMissingPlugin = async () => {
    if (!isNativePlatform() || hasChecked) return;
    
    try {
      // Wait a bit for native to initialize
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const diagnostics = nativePurchaseService.getDiagnosticsSnapshot();
      const hasStore = !!(window as any).store || !!(window as any).CdvPurchase;
      
      // Check if we've shown this modal before for this session
      const hasShownBuildGuard = sessionStorage.getItem('buildGuardShown');
      
      if (!hasStore && !hasShownBuildGuard) {
        setIsOpen(true);
        sessionStorage.setItem('buildGuardShown', 'true');
      }
      
      setHasChecked(true);
    } catch (error) {
      console.error('Build guard check failed:', error);
      setHasChecked(true);
    }
  };

  useEffect(() => {
    if (isNativePlatform()) {
      checkForMissingPlugin();
    }
  }, []);

  if (!isNativePlatform()) return null;

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            <AlertDialogTitle>IAP Plugin Missing</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="space-y-3">
            <p>
              The in-app purchase plugin is not present in this TestFlight build. 
              This means purchases cannot be processed.
            </p>
            
            <div className="bg-orange-50 p-3 rounded text-sm">
              <p className="font-medium mb-2">Most likely cause:</p>
              <p>
                The build was uploaded before running <code className="bg-orange-100 px-1 rounded">npx cap sync ios</code>
              </p>
            </div>
            
            <div className="bg-blue-50 p-3 rounded text-sm">
              <p className="font-medium mb-2">Quick fix:</p>
              <p>
                Sync plugins → Clean → Archive → Upload new build to TestFlight
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        
        <AlertDialogFooter className="flex-col gap-2">
          <Button
            onClick={copyInstructions}
            variant="outline"
            className="w-full"
            disabled={copied}
          >
            {copied ? (
              <>
                <CheckCircle className="h-4 w-4 mr-2" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" />
                Copy Fix Instructions
              </>
            )}
          </Button>
          
          <Button
            onClick={() => setIsOpen(false)}
            className="w-full"
          >
            Got It
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};