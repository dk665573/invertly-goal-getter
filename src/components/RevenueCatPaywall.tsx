import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Check, X, Loader2 } from "lucide-react";
import { revenueCatService } from "@/services/revenueCatService";
import { useToast } from "@/hooks/use-toast";
import { iapLogger } from "@/services/iapLogger";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { Capacitor } from "@capacitor/core";

interface RevenueCatPaywallProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

/* ======================== helpers ======================== */

const APPLE_EULA_URL =
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

// Replace these with your real URLs or env variables:
const PRIVACY_POLICY_URL =
  "https://www.notion.so/Privacy-Policy-Inverso-24fb622ddbf6800c8eedd1e015b3745c";

const TERMS_PAGE_PATH = "/terms-of-service";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseISOPeriod(p?: string | null) {
  // Supports P<number><Y|M|W|D>
  if (!p) return null;
  const m = String(p)
    .toUpperCase()
    .match(/^P(\d+)([YMWD])$/);
  if (!m) return null;
  const count = parseInt(m[1], 10);
  const unit = m[2] as "Y" | "M" | "W" | "D";
  return { count, unit };
}

function humanizePeriod(p?: string | null) {
  const parsed = parseISOPeriod(p);
  if (!parsed) return "";
  const map: Record<"Y" | "M" | "W" | "D", string> = {
    Y: "year",
    M: "month",
    W: "week",
    D: "day",
  };
  const label = map[parsed.unit];
  return parsed.count === 1 ? label : `${parsed.count} ${label}s`;
}

function daysLeftFrom(expirationISO?: string | null) {
  if (!expirationISO) return null;
  const diff = new Date(expirationISO).getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / MS_PER_DAY);
}

/** Read free-trial (or 0-cost intro) from a store product */
function getProductTrialLabel(product: any): string | null {
  // RevenueCat (Capacitor) exposes intro as `introPrice` (iOS & Android).
  const ip = product?.introPrice ?? product?.introductoryPrice ?? null;

  // The ISO-8601 period string is under `.period` (not `.subscriptionPeriod`)
  const periodISO: string | null =
    ip?.period ?? product?.freeTrialPeriod ?? product?.trialPeriod ?? null;

  if (!periodISO) return null;

  // Treat as a true trial if RC marks it as "trial" or the price is zero
  const type = String(ip?.type ?? "").toLowerCase(); // "trial" | "introductory" | "unknown"
  const isFree =
    type === "trial" ||
    ip?.price === 0 ||
    (typeof ip?.priceString === "string" &&
      /(^\$?0(\.00)?$|free)/i.test(ip.priceString));

  if (!isFree) return null;

  const nice = humanizePeriod(periodISO);
  return nice ? `${nice} free trial` : "Free trial";
}

/* ======================== component ======================== */

const RevenueCatPaywall: React.FC<RevenueCatPaywallProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [offerings, setOfferings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [purchasingProductId, setPurchasingProductId] = useState<string | null>(
    null
  );
  const [isRestoring, setIsRestoring] = useState(false);
  const isAnyProcessing = purchasingProductId !== null || isRestoring;

  // productId -> { daysLeft, until, kind }
  const [activeTrials, setActiveTrials] = useState<
    Record<string, { daysLeft: number; until: string; kind: "trial" | "intro" }>
  >({});

  const { toast } = useToast();
  const { subscription } = useSubscription();

  const activeTier = subscription?.tier ?? null; // "annual" | "monthly" | null

  const platform = Capacitor.getPlatform();
  const storeName =
    platform === "ios"
      ? "the App Store"
      : platform === "android"
      ? "Google Play"
      : "your device's app store";

  useEffect(() => {
    if (isOpen) loadOfferings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  function formatUnitPrice(product: any): string | null {
    const period = parseISOPeriod(product?.subscriptionPeriod);
    const price = typeof product?.price === "number" ? product.price : null;
    if (!period || price == null) return null;

    let units = 1;
    let unitLabel = "";

    switch (period.unit) {
      case "Y":
        units = period.count * 12;
        unitLabel = "month";
        break;
      case "M":
        units = period.count;
        unitLabel = "month";
        break;
      case "W":
        units = period.count;
        unitLabel = "week";
        break;
      case "D":
        units = period.count;
        unitLabel = "day";
        break;
    }

    if (!units || !unitLabel) return null;

    const perUnit = price / units;
    const currencyCode = product?.currencyCode;

    // Best-effort currency formatting
    if (currencyCode) {
      try {
        const fmt = new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: currencyCode,
          maximumFractionDigits: 2,
        });
        return `${fmt.format(perUnit)} per ${unitLabel}`;
      } catch {
        // fall through to generic
      }
    }

    return `${perUnit.toFixed(2)} per ${unitLabel}`;
  }

  const isMonthlyPkg = (pkg: any) => {
    const period = pkg?.product?.subscriptionPeriod as string | undefined;
    const id = (pkg?.product?.identifier || "").toLowerCase();
    const h = humanizePeriod(period);
    return id.includes("month") || h === "month" || h?.endsWith("months");
  };

  const isAnnualPkg = (pkg: any) => {
    const period = pkg?.product?.subscriptionPeriod as string | undefined;
    const id = (pkg?.product?.identifier || "").toLowerCase();
    const h = humanizePeriod(period);
    return (
      id.includes("year") ||
      id.includes("annual") ||
      h === "year" ||
      h?.endsWith("years")
    );
  };

  const isHigherThanActive = (pkg: any) => {
    if (!activeTier) return true;
    if (activeTier === "monthly" && isAnnualPkg(pkg)) return true;
    return false;
  };

  async function computeActiveTrialMap() {
    try {
      const ci = await revenueCatService.getCustomerInfo();
      const map: Record<
        string,
        { daysLeft: number; until: string; kind: "trial" | "intro" }
      > = {};
      if (ci?.entitlements?.active) {
        const actives = Object.values(ci.entitlements.active) as any[];
        for (const ent of actives) {
          const kind = String(ent.periodType || "").toLowerCase(); // "trial" | "intro" | "normal"
          if ((kind === "trial" || kind === "intro") && ent.expirationDate) {
            const days = daysLeftFrom(ent.expirationDate) ?? 0;
            map[ent.productIdentifier] = {
              daysLeft: Math.max(0, days),
              until: ent.expirationDate,
              kind: kind as "trial" | "intro",
            };
          }
        }
      }
      setActiveTrials(map);
    } catch {
      setActiveTrials({});
    }
  }

  const loadOfferings = async () => {
    let timeoutId: any = null;
    try {
      setLoading(true);
      timeoutId = setTimeout(() => {
        setLoading(false);
        setOfferings(null);
        toast({
          title: "Loading timed out",
          description: "Please check your connection and try again",
          variant: "destructive",
        });
      }, 20000);

      await iapLogger.productLoad({ action: "load_start" });

      const isInitialized = revenueCatService.getInitializationStatus();
      if (!isInitialized)
        throw new Error("RevenueCat not initialized. Please restart the app.");

      const start = Date.now();
      const result = await revenueCatService.getOfferings();
      clearTimeout(timeoutId);

      setOfferings(result);
      await iapLogger.productLoad({
        action: "load_success",
        hasOfferings: !!result,
        packageCount: result?.current?.availablePackages?.length || 0,
        loadTimeMs: Date.now() - start,
      });

      if (!result?.current?.availablePackages?.length) {
        throw new Error(
          "No subscription packages available. Please check RevenueCat dashboard configuration."
        );
      }

      await computeActiveTrialMap();
    } catch (err: any) {
      if (timeoutId) clearTimeout(timeoutId);
      await iapLogger.purchaseError({
        error: err?.message || "Unknown error",
        stage: "load_offerings",
        isTimeout: /timed out/i.test(err?.message || ""),
      });
      toast({
        title: "Failed to load subscription options",
        description: err?.message || "Unknown error",
        variant: "destructive",
      });
      setOfferings(null);
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async (pkg: any) => {
    const productId = pkg.product?.identifier ?? pkg.identifier;

    try {
      setPurchasingProductId(productId);

      await iapLogger.purchaseStart({
        productId: pkg.product?.identifier,
        price: pkg.product?.priceString,
      });

      const result = await revenueCatService.purchasePackage(pkg);

      if (result.success) {
        await iapLogger.purchaseVerified({
          productId: pkg.product?.identifier,
          hasEntitlements:
            revenueCatService.getActiveSubscriptions().length > 0,
        });

        onSuccess?.();
        onClose?.();
      } else if ((result as any).error?.userCancelled) {
        await iapLogger.purchaseCancelled({
          productId: pkg.product?.identifier,
        });
      } else {
        throw (result as any).error;
      }
    } catch (err: any) {
      await iapLogger.purchaseError({
        error: err?.message || "Unknown error",
        stage: "purchase",
        productId: pkg.product?.identifier,
      });
      toast({
        title: "Purchase Failed",
        description: err?.message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setPurchasingProductId(null);
    }
  };

  const handleRestore = async () => {
    try {
      setIsRestoring(true);
      await iapLogger.restoreStart();

      const result = await revenueCatService.restorePurchases();

      if (result.success) {
        const hasActive = revenueCatService.getActiveSubscriptions().length > 0;

        await iapLogger.restoreComplete({
          hasActiveSubscriptions: hasActive,
          subscriptionCount: revenueCatService.getActiveSubscriptions().length,
        });

        if (hasActive) {
          toast({
            title: "Restored!",
            description: "Your subscription has been restored",
          });

          // Let parent handle DB sync + closing
          onSuccess?.();
        } else {
          toast({
            title: "No Purchases Found",
            description: "We couldn't find any active subscriptions",
            variant: "destructive",
          });
        }
      }
    } catch (err: any) {
      await iapLogger.purchaseError({
        error: err?.message || "Unknown error",
        stage: "restore",
      });
      toast({
        title: "Restore Failed",
        description: err?.message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setIsRestoring(false);
    }
  };
  if (!revenueCatService.isNativePlatform()) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Choose a Plan</DialogTitle>
          </DialogHeader>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground mb-4">
              Native subscriptions are only available on iOS and Android apps.
            </p>
            <Button onClick={onClose} className="w-full">
              Close
            </Button>
          </CardContent>
        </DialogContent>
      </Dialog>
    );
  }

  const visiblePackages =
    offerings?.current?.availablePackages?.filter((pkg: any) => {
      if (activeTier === "annual" && isMonthlyPkg(pkg)) return false;
      return true;
    }) || [];

  const headerTitle = activeTier ? "Your Subscription" : "Choose a Plan";

  const isIOS = platform === "ios";
  const termsHref = isIOS ? APPLE_EULA_URL : TERMS_PAGE_PATH;
  const termsTarget = isIOS ? "_blank" : undefined;
  const termsRel = isIOS ? "noopener noreferrer" : undefined;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto bg-card border-border rounded-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-light tracking-tight text-foreground">
            <Crown className="text-primary" /> {headerTitle}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-primary" size={48} />
          </div>
        ) : offerings?.current ? (
          <div className="space-y-6">
            <Card className="border border-primary/20 bg-primary/5">
              <CardContent className="p-6">
                <h3 className="font-medium text-foreground mb-4 text-sm uppercase tracking-wide">Premium Features</h3>
                <ul className="space-y-3">
                  {[
                    "Unlimited habits tracking",
                    "Unlimited goal sessions",
                    "Advanced analytics",
                    "Custom reminders",
                    "Ad-free experience",
                  ].map((f, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check
                        className="text-primary mt-0.5 flex-shrink-0"
                        size={18}
                      />
                      <span className="text-foreground/80">{f}</span>
                    </li>
                  ))}
                </ul>
                
                {/* Free tier comparison */}
                <div className="mt-4 pt-4 border-t border-border/30">
                  <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide">Free Plan Includes</p>
                  <p className="text-sm text-muted-foreground">5 habits • 3 goal sessions</p>
                </div>
              </CardContent>
            </Card>

            {visiblePackages.map((pkg: any) => {
              const isActiveHere =
                (activeTier === "annual" && isAnnualPkg(pkg)) ||
                (activeTier === "monthly" && isMonthlyPkg(pkg));
              const canPurchase = !isActiveHere && isHigherThanActive(pkg);

              const periodHuman = humanizePeriod(
                pkg.product?.subscriptionPeriod
              );
              const productTrialLabel = getProductTrialLabel(pkg.product);
              const activeTrial = activeTrials[pkg.product?.identifier];
              const showSubscribedTrial =
                isActiveHere && activeTrial && activeTrial.daysLeft > 0;

              const unitPriceLabel = formatUnitPrice(pkg.product);
              const isMonthly = isMonthlyPkg(pkg);
              const shouldShowUnitPrice = unitPriceLabel && !isMonthly;
              const productId = pkg.product?.identifier ?? pkg.identifier;
              const isThisProcessing = purchasingProductId === productId;

              const displayTitle =
                pkg.product?.title ||
                (isAnnualPkg(pkg)
                  ? "Annual Premium Subscription"
                  : isMonthlyPkg(pkg)
                  ? "Monthly Premium Subscription"
                  : `${pkg.packageType} Subscription`);

              return (
                <Card
                  key={pkg.identifier}
                  className={`border ${
                    isActiveHere
                      ? "border-primary bg-primary/10"
                      : "border-border bg-muted/30"
                  }`}
                >
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        {/* Title of auto-renewing subscription */}
                        <h4 className="font-medium text-lg text-foreground">{displayTitle}</h4>

                        {/* Price + length */}
                        <p className="text-sm text-muted-foreground">
                          {pkg.product.priceString}
                          {periodHuman ? ` / ${periodHuman}` : ""}
                        </p>

                        {/* Price per unit, if appropriate */}
                        {shouldShowUnitPrice && (
                          <p className="text-xs text-muted-foreground mt-1">
                            ~ {unitPriceLabel}
                          </p>
                        )}

                        {/* Trial / intro text */}
                        {showSubscribedTrial ? (
                          <p className="mt-1 text-xs font-medium text-primary/80">
                            {activeTrial.kind === "intro"
                              ? "Intro price active — "
                              : "Trial active — "}
                            {activeTrial.daysLeft}{" "}
                            {activeTrial.daysLeft === 1 ? "day" : "days"} left
                          </p>
                        ) : !isActiveHere && productTrialLabel ? (
                          <p className="mt-1 text-xs font-medium text-primary/70">
                            {productTrialLabel}
                          </p>
                        ) : null}

                        {/* Subscribed badge */}
                        {isActiveHere && !showSubscribedTrial && (
                          <p className="mt-2 text-xs font-medium text-primary">
                            Subscribed
                          </p>
                        )}

                        {/* Auto-renew info */}
                        {/* <p className="mt-2 text-[11px] text-muted-foreground">
                          Auto-renewing{" "}
                          {periodHuman
                            ? `${periodHuman} subscription`
                            : "subscription"}
                          . You can cancel anytime in your {storeName} account
                          settings.
                        </p> */}
                      </div>

                      {canPurchase && (
                        <Button
                          onClick={() => handlePurchase(pkg)}
                          disabled={isAnyProcessing}
                          className="ml-4"
                        >
                          {isThisProcessing ? (
                            <>
                              <Loader2
                                className="animate-spin mr-2"
                                size={16}
                              />{" "}
                              Processing...
                            </>
                          ) : (
                            `Subscribe ${pkg.product.priceString}`
                          )}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            <div className="space-y-2">
              <Button
                variant="ghost"
                onClick={handleRestore}
                disabled={isRestoring || isAnyProcessing}
                className="w-full text-muted-foreground hover:text-foreground hover:bg-muted/50"
              >
                {isRestoring ? (
                  <>
                    <Loader2 className="animate-spin mr-2" size={16} />{" "}
                    Restoring...
                  </>
                ) : (
                  "Restore Purchases"
                )}
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Manage your subscription using {storeName}. Subscriptions
                automatically renew; you can cancel anytime in your account.
              </p>

              <p className="text-[11px] text-center text-muted-foreground/70 mt-2 space-x-1">
                <span>By subscribing, you agree to our</span>
                <a
                  href={PRIVACY_POLICY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-muted-foreground hover:text-primary transition-colors"
                >
                  Privacy Policy
                </a>
                <span>and</span>
                <a
                  href={termsHref}
                  target={termsTarget}
                  rel={termsRel}
                  className="underline text-muted-foreground hover:text-primary transition-colors"
                >
                  Terms of Use (EULA)
                </a>
                <span>.</span>
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 space-y-4">
            <X className="mx-auto text-destructive" size={48} />
            <div>
              <p className="text-muted-foreground mb-2">
                Unable to load subscription options
              </p>
              <p className="text-sm text-muted-foreground">
                Please check your connection and try again
              </p>
            </div>
            <div className="space-y-2">
              <Button onClick={loadOfferings} className="w-full">
                Retry
              </Button>
              <Button onClick={onClose} variant="outline" className="w-full">
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RevenueCatPaywall;
