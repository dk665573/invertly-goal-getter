import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/contexts/ThemeContext";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useNotifications } from "@/hooks/useNotifications";
import AuthModal from "./AuthModal";
import PaywallModal from "./PaywallModal";
import { revenueCatService } from "@/services/revenueCatService";
import RevenueCatPaywallModal from "./RevenueCatPaywallModal";
import ContactSupportModal from "./ContactSupportModal";
import PrivacyPolicyModal from "./PrivacyPolicyModal";
import TermsOfServiceModal from "./TermsOfServiceModal";
import DeleteAccountModal from "./DeleteAccountModal";
import {
  User,
  LogOut,
  Moon,
  Sun,
  Bell,
  BellOff,
  Bot,
  BotOff,
  Crown,
  CreditCard,
  HelpCircle,
  RotateCcw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

import { Capacitor } from "@capacitor/core";
type Tier = "monthly" | "annual" | null;
type Status = "trial" | "active" | "grace" | "cancelled" | "expired" | "none";

// local helpers (mirrors the ones used in the RC service)
const inferTier = (productId?: string | null): Tier => {
  const id = (productId || "").toLowerCase();
  if (id.includes("year") || id.includes("annual")) return "annual";
  if (id.includes("month")) return "monthly";
  return null;
};
const formatDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

const Account = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [autoGenerateHabits, setAutoGenerateHabits] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [showRevenueCatPaywall, setShowRevenueCatPaywall] = useState(false);
  const [showContactSupport, setShowContactSupport] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showTermsOfService, setShowTermsOfService] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { permission, requestPermission, isSupported } = useNotifications();
  const { planType, isSubscribed, refreshSubscription } = useSubscription();
  const { toast } = useToast();

  const [isTrial, setIsTrial] = useState(false);
  const [subInfo, setSubInfo] = useState<{
    tier: Tier;
    status: Status;
    willRenew: boolean | null;
    endDate: string | null; // renewal or expiration (RC expirationDate)
    store: string | null;
    productId: string | null;
  }>({
    tier: null,
    status: "none",
    willRenew: null,
    endDate: null,
    store: null,
    productId: null,
  });

  const deriveFromRC = async () => {
    // get fresh RC snapshot, then derive a single active entitlement
    const ci = await revenueCatService.getCustomerInfo();
    let active =
      revenueCatService.getActiveSubscriptions &&
      revenueCatService.getActiveSubscriptions()[0];

    // be defensive in case getActiveSubscriptions() returns nothing
    if (!active && (ci as any)?.entitlements?.active) {
      const first = Object.values((ci as any).entitlements.active)[0] as any;
      if (first) {
        active = {
          productId: first.productIdentifier,
          status:
            (String(first.periodType || "").toLowerCase() as Status) ||
            "active",
          tier: inferTier(first.productIdentifier),
          willRenew:
            typeof first.willRenew === "boolean" ? first.willRenew : null,
          expiresAt: first.expirationDate || null,
          store: first.store || null,
        } as any;
      }
    }

    if (!active) {
      setIsTrial(false);
      setSubInfo({
        tier: null,
        status: "none",
        willRenew: null,
        endDate: null,
        store: null,
        productId: null,
      });
      return;
    }

    const endISO =
      (active as any).expires_at ||
      (active as any).expiresAt ||
      (active as any).expirationDate ||
      null;

    const tier = (active as any).tier ?? inferTier((active as any).productId);
    const status = ((active as any).status || "active") as Status;
    const willRenew =
      (active as any).will_renew ?? (active as any).willRenew ?? null;

    setIsTrial(status === "trial");
    setSubInfo({
      tier,
      status,
      willRenew,
      endDate: endISO,
      store: (active as any).store || null,
      productId: (active as any).productId || null,
    });
  };

  const refreshLocalTrialAndInfo = async () => {
    try {
      await deriveFromRC();
    } catch {
      setIsTrial(false);
      setSubInfo((s) => ({ ...s, status: "none", tier: null }));
    }
  };

  useEffect(() => {
    const resetSubInfo = () => {
      setIsTrial(false);
      setSubInfo({
        tier: null,
        status: "none",
        willRenew: null,
        endDate: null,
        store: null,
        productId: null,
      });
    };

    const savedPreference = localStorage.getItem("autoGenerateHabits");
    if (savedPreference !== null)
      setAutoGenerateHabits(JSON.parse(savedPreference));

    const init = async () => {
      if (!user) {
        resetSubInfo();
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        await refreshLocalTrialAndInfo();
      } finally {
        setLoading(false);
      }
    };

    init();

    const onPurchasedOrUpdated = async () => {
      setLoading(true);
      try {
        await refreshLocalTrialAndInfo();
      } finally {
        setLoading(false);
      }
    };

    window.addEventListener(
      "purchase-completed",
      onPurchasedOrUpdated as EventListener
    );
    // 👇 NEW: also refresh when RC notifies us of any customerInfo change
    window.addEventListener(
      "rc-customer-info-updated",
      onPurchasedOrUpdated as EventListener
    );

    return () => {
      window.removeEventListener(
        "purchase-completed",
        onPurchasedOrUpdated as EventListener
      );
      window.removeEventListener(
        "rc-customer-info-updated",
        onPurchasedOrUpdated as EventListener
      );
    };
  }, [user?.id]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      localStorage.clear();

      const { error } = await supabase.auth.signOut({
        scope: "global",
      });
      if (error) {
        console.error("Sign out error:", error);
        toast({
          title: "Sign out failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        setAutoGenerateHabits(true);

        toast({
          title: "Signed out successfully",
          description: "You have been signed out of your account",
        });

        window.location.reload();
      }
    } catch (error) {
      console.error("Unexpected sign out error:", error);
      toast({
        title: "Sign out failed",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSigningOut(false);
    }
  };

  const handleNotificationToggle = async () => {
    if (permission === "granted") {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isAndroid = /Android/.test(navigator.userAgent);

      let instructions = "Go to your device settings to disable notifications.";
      if (isIOS) {
        instructions =
          "Go to Settings > Notifications > Inverso and turn off notifications.";
      } else if (isAndroid) {
        instructions =
          "Go to Settings > Apps > Inverso > Notifications and turn them off.";
      }

      toast({
        title: "To disable notifications",
        description: instructions,
        duration: 6000,
      });
    } else {
      await requestPermission();
    }
  };

  const handleAutoGenerateToggle = (enabled: boolean) => {
    setAutoGenerateHabits(enabled);
    localStorage.setItem("autoGenerateHabits", JSON.stringify(enabled));
    toast({
      title: enabled ? "Auto-generation enabled" : "Auto-generation disabled",
      description: enabled
        ? "Habits will be automatically generated from your success actions."
        : "You'll need to create habits manually.",
    });
  };

  const handleManageSubscription = () => {
    // Always show RevenueCat paywall on native platforms
    if (Capacitor.isNativePlatform()) {
      setShowRevenueCatPaywall(true);
    } else {
      // Subscriptions are only available on native mobile apps
      toast({
        title: "Mobile Only Feature",
        description:
          "Subscriptions are only available in our mobile apps. Please download the iOS or Android app to subscribe.",
        duration: 6000,
      });
    }
  };

  const handlePaywallClose = () => {
    setShowRevenueCatPaywall(false);
  };

  const handlePaywallUpgrade = async () => {
    setShowRevenueCatPaywall(false);

    setTimeout(() => {
      refreshSubscription();
    }, 2000);
  };

  const handleRestorePurchases = async () => {
    setLoading(true);
    try {
      const result = await revenueCatService.restorePurchases();
      if (
        result.success &&
        revenueCatService.getActiveSubscriptions().length > 0
      ) {
        toast({
          title: "Purchases restored!",
          description: "Your subscription has been restored successfully.",
        });
        await refreshSubscription(true);
        await refreshLocalTrialAndInfo();
      } else {
        toast({
          title: "No purchases found",
          description:
            "No active subscriptions were found to restore. If you believe this is an error, please contact support.",
          duration: 6000,
        });
      }
    } catch (error: any) {
      console.error("Restore purchases error:", error);
      toast({
        title: "Restore failed",
        description:
          "Failed to restore purchases. Please check your internet connection and try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-6 h-6 border border-primary/30 rounded-full animate-spin" style={{ borderTopColor: 'hsl(var(--primary))' }} />
      </div>
    );
  }

  const planLabel =
    subInfo.tier === "annual"
      ? "Annual Plan"
      : subInfo.tier === "monthly"
      ? "Monthly Plan"
      : null;

  const endLabel =
    subInfo.status === "trial"
      ? "Trial ends on"
      : subInfo.willRenew
      ? "Renews on"
      : "Expires on";

  const endDatePretty = formatDate(subInfo.endDate);

  const storePretty =
    (subInfo.store || "")
      .toString()
      .toUpperCase()
      .replace("_", " ")
      .replace("APP STORE", "App Store")
      .replace("PLAY STORE", "Google Play") || null;

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl font-light text-foreground mb-2">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your preferences and account
        </p>
      </div>

      {user ? (
        <>
          <div className="inverso-glass rounded-2xl overflow-hidden">
            {/* User Header */}
            <div className="p-5 border-b border-border/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-medium text-foreground truncate">
                    {user.user_metadata?.full_name ||
                      user.email?.split("@")[0] ||
                      "User"}
                  </p>
                  <p className="text-muted-foreground text-sm truncate">
                    {user.email}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  {isSubscribed ? (
                    isTrial ? (
                      <div className="flex items-center gap-1 bg-primary/10 px-2.5 py-1 rounded-full">
                        <Crown className="w-3 h-3 text-primary flex-shrink-0" />
                        <span className="text-xs font-medium text-primary whitespace-nowrap">
                          Trial
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 bg-primary/10 px-2.5 py-1 rounded-full">
                        <Crown className="w-3 h-3 text-primary flex-shrink-0" />
                        <span className="text-xs font-medium text-primary whitespace-nowrap">
                          Pro
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="flex items-center gap-1 bg-muted px-2.5 py-1 rounded-full">
                      <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                        Free
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {/* Subscription Section */}
              <div className="bg-primary/5 rounded-xl p-4 border border-primary/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <CreditCard className="w-4 h-4 text-primary flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {!isSubscribed
                          ? "Upgrade to Pro"
                          : "Pro Subscription"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {!isSubscribed
                          ? "Unlock unlimited habits and features"
                          : "Full access to all features"}
                      </p>

                      {isSubscribed && (
                        <div className="mt-2 space-y-1">
                          {planLabel && (
                            <p className="text-xs text-muted-foreground">
                              {planLabel}
                            </p>
                          )}
                          {endDatePretty && (
                            <p className="text-xs text-muted-foreground">
                              {endLabel}: {endDatePretty}
                            </p>
                          )}
                          {storePretty && (
                            <p className="text-xs text-muted-foreground/70">
                              via {storePretty}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    onClick={handleManageSubscription}
                    size="sm"
                    className="bg-primary/90 hover:bg-primary text-primary-foreground rounded-xl"
                  >
                    {!isSubscribed ? "Upgrade" : "Manage"}
                  </Button>
                </div>

                {/* Restore */}
                <div className="flex items-center justify-between gap-3 pt-3 mt-3 border-t border-primary/10">
                  <div className="flex items-center gap-2">
                    <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      Restore purchases
                    </span>
                  </div>
                  <Button
                    onClick={handleRestorePurchases}
                    disabled={loading}
                    size="sm"
                    variant="ghost"
                    className="text-xs h-7 text-muted-foreground hover:text-foreground"
                  >
                    {loading ? "..." : "Restore"}
                  </Button>
                </div>
              </div>

              {/* Dark mode */}
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  {theme === "dark" ? (
                    <Moon className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <Sun className="w-4 h-4 text-muted-foreground" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-foreground">Dark Mode</p>
                    <p className="text-xs text-muted-foreground">Toggle theme</p>
                  </div>
                </div>
                <Switch
                  checked={theme === "dark"}
                  onCheckedChange={toggleTheme}
                />
              </div>

              {/* Notifications */}
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  {permission === "granted" ? (
                    <Bell className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <BellOff className="w-4 h-4 text-muted-foreground" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-foreground">Notifications</p>
                    <p className="text-xs text-muted-foreground">
                      {permission === "granted" ? "Enabled" : "Get habit reminders"}
                    </p>
                  </div>
                </div>
                <Button
                  variant={permission === "granted" ? "secondary" : "outline"}
                  size="sm"
                  onClick={handleNotificationToggle}
                  className="text-xs h-8 rounded-lg"
                >
                  {permission === "granted" ? "Disable" : "Enable"}
                </Button>
              </div>

              {/* Help */}
              <div className="bg-muted/30 rounded-xl p-4 border border-border/50">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <HelpCircle className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Need Help?</p>
                      <p className="text-xs text-muted-foreground">Contact support</p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setShowContactSupport(true)}
                    size="sm"
                    className="bg-primary/90 hover:bg-primary text-primary-foreground rounded-xl"
                  >
                    Contact
                  </Button>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-border/50">
                <div className="flex justify-center flex-wrap gap-4 mb-4">
                  <button
                    onClick={() => setShowPrivacyPolicy(true)}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Privacy
                  </button>
                  <button
                    onClick={() => setShowTermsOfService(true)}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Terms
                  </button>
                  {Capacitor.getPlatform() === "ios" && (
                    <button
                      onClick={() =>
                        window.open(
                          "https://www.apple.com/legal/internet-services/itunes/dev/stdeula",
                          "_blank"
                        )
                      }
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      EULA
                    </button>
                  )}
                  <button
                    onClick={() => setShowDeleteAccount(true)}
                    className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                  >
                    Delete Account
                  </button>
                </div>
                <Button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  variant="ghost"
                  className="w-full text-destructive hover:text-destructive hover:bg-destructive/10 rounded-xl"
                >
                  <LogOut size={16} className="mr-2" />
                  {signingOut ? "Signing out..." : "Sign Out"}
                </Button>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="inverso-glass rounded-2xl p-8 text-center">
          <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <User className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-lg font-light text-foreground mb-2">
            Sign in to continue
          </h3>
          <p className="text-sm text-muted-foreground mb-6">
            Create an account or sign in to save your goals and track habits
          </p>
          <div className="flex gap-3 justify-center">
            <Button
              onClick={() => setShowAuthModal(true)}
              className="bg-primary/90 hover:bg-primary text-primary-foreground rounded-xl px-6 py-5 h-auto"
            >
              Sign In
            </Button>
            <Button
              onClick={() => setShowAuthModal(true)}
              variant="ghost"
              className="rounded-xl px-6 py-5 h-auto"
            >
              Sign Up
            </Button>
          </div>
        </div>
      )}

      {/* Web paywall */}
      {showPaywall &&
        !showAuthModal &&
        !showRevenueCatPaywall &&
        !showContactSupport && (
          <PaywallModal
            isOpen={showPaywall}
            onClose={handlePaywallClose}
            onUpgrade={handlePaywallUpgrade}
          />
        )}

      {/* Auth */}
      {showAuthModal &&
        !showPaywall &&
        !showRevenueCatPaywall &&
        !showContactSupport && (
          <AuthModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
            onSuccess={() => setShowAuthModal(false)}
          />
        )}

      {/* Native paywall */}
      {showRevenueCatPaywall &&
        !showPaywall &&
        !showAuthModal &&
        !showContactSupport && (
          <PaywallModal
            isOpen={showRevenueCatPaywall}
            onClose={handlePaywallClose}
            onUpgrade={handlePaywallUpgrade}
          />
        )}

      {/* Support + legal + delete */}
      {showContactSupport &&
        !showPaywall &&
        !showAuthModal &&
        !showRevenueCatPaywall &&
        !showPrivacyPolicy &&
        !showTermsOfService && (
          <ContactSupportModal
            isOpen={showContactSupport}
            onClose={() => setShowContactSupport(false)}
          />
        )}
      {showPrivacyPolicy && (
        <PrivacyPolicyModal
          isOpen={showPrivacyPolicy}
          onClose={() => setShowPrivacyPolicy(false)}
        />
      )}
      {showTermsOfService && (
        <TermsOfServiceModal
          isOpen={showTermsOfService}
          onClose={() => setShowTermsOfService(false)}
        />
      )}
      {showDeleteAccount && (
        <DeleteAccountModal
          isOpen={showDeleteAccount}
          onClose={() => setShowDeleteAccount(false)}
        />
      )}
    </div>
  );
};

export default Account;
