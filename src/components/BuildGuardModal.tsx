import React, { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Copy, CheckCircle } from "lucide-react";
import { isNativePlatform } from "@/services/platformDetection";
import { revenueCatService } from "@/services/revenueCatService";
import { Capacitor } from "@capacitor/core";

export const BuildGuardModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasChecked, setHasChecked] = useState(false);
  const [copied, setCopied] = useState(false);

  const fixInstructions = `Fix Missing RevenueCat SDK:

1. Verify RevenueCat SDK is installed:
   npm list @revenuecat/purchases-capacitor

2. If missing, install it:
   npm install @revenuecat/purchases-capacitor

3. Sync Capacitor plugins:
   npx cap sync ios

4. Open Xcode:
   npx cap open ios

5. Clean Build Folder:
   Product → Clean Build Folder

6. Archive your app:
   Product → Archive

7. Upload new build to TestFlight

8. Wait for processing (5-10 minutes)

9. Install fresh build from TestFlight

The SDK may be missing if the build was created before syncing Capacitor plugins.`;

  const copyInstructions = async () => {
    try {
      await navigator.clipboard.writeText(fixInstructions);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.log("Copy failed, logging instructions:", fixInstructions);
    }
  };

  const waitForRcInit = () =>
    new Promise<boolean>((resolve) => {
      if (revenueCatService.getInitializationStatus()) return resolve(true);
      const onInit = () => {
        window.removeEventListener("rc-initialized", onInit);
        resolve(true);
      };
      window.addEventListener("rc-initialized", onInit, { once: true });
      setTimeout(() => {
        window.removeEventListener("rc-initialized", onInit);
        resolve(revenueCatService.getInitializationStatus());
      }, 15000); // give RC enough time on cold starts
    });

  const checkForMissingSDK = async () => {
    if (!isNativePlatform() || hasChecked) return;
    try {
      const initialized = await waitForRcInit();
      const shown = sessionStorage.getItem("buildGuardShown") === "true";
      if (!initialized && !shown) {
        console.warn(
          "[BuildGuard] RevenueCat failed to initialize - showing warning modal"
        );
        setIsOpen(true);
        sessionStorage.setItem("buildGuardShown", "true");
      }
    } finally {
      setHasChecked(true);
    }
  };
  useEffect(() => {
    if (isNativePlatform()) {
      checkForMissingSDK();
    }
  }, []);

  if (!isNativePlatform()) return null;

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            <AlertDialogTitle>RevenueCat SDK Check</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="space-y-3">
            <p>
              Checking RevenueCat SDK availability in this TestFlight build.
            </p>

            <div className="bg-orange-50 p-3 rounded text-sm">
              <p className="font-medium mb-2">If purchases aren't working:</p>
              <p>
                The build may have been uploaded before running{" "}
                <code className="bg-orange-100 px-1 rounded">
                  npx cap sync ios
                </code>
              </p>
            </div>

            <div className="bg-blue-50 p-3 rounded text-sm">
              <p className="font-medium mb-2">Quick fix:</p>
              <p>
                Install SDK → Sync plugins → Clean → Archive → Upload new build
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

          <Button onClick={() => setIsOpen(false)} className="w-full">
            Got It
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
