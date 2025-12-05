import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/contexts/ThemeContext";
import { useSubscription } from "@/contexts/SubscriptionContext";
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
import { HabitNotifications } from "@/services/habitNotifications";

import { Capacitor } from "@capacitor/core";
type Tier = "monthly" | "annual" | null;
type Status = "trial" | "active" | "grace" | "cancelled" | "expired" | "none";
type Perm = "granted" | "denied" | "prompt" | "prompt-with-rationale";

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
  const { planType, isSubscribed, refreshSubscription } = useSubscription();
  const { toast } = useToast();

  const [notifPerm, setNotifPerm] = useState<Perm>("prompt");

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

  useEffect(() => {
    (async () => {
      const p = await HabitNotifications.permission();
      setNotifPerm(p);
    })();
  }, []);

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
    if (notifPerm === "granted") {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isAndroid = /Android/.test(navigator.userAgent);
      let instructions = "Go to your device settings to disable notifications.";
      if (isIOS) {
        instructions =
          "Settings → Notifications → Inverso → turn off notifications.";
      } else if (isAndroid) {
        instructions = "Settings → Apps → Inverso → Notifications → turn off.";
      }
      toast({
        title: "To disable notifications",
        description: instructions,
        duration: 6000,
      });
      return;
    }

    const ok = await HabitNotifications.ensurePermission();
    setNotifPerm(ok ? "granted" : "denied");
    toast({
      title: ok ? "Notifications enabled" : "Notifications blocked",
      description: ok
        ? "You’ll get habit reminders at your scheduled times."
        : "Please allow notifications from system settings.",
      duration: 5000,
    });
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
        <div className="w-8 h-8 border-2 border-violet-200 rounded-full animate-spin border-t-violet-500"></div>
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
    <div className="w-full space-y-4 sm:space-y-6">
      <div className="text-center mb-4 sm:mb-8">
        <h1 className="text-xl sm:text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">
          Account Settings
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Manage your preferences and account
        </p>
      </div>

      {user ? (
        <>
          <Card className="bg-card/95 backdrop-blur-xl border-0 shadow-lg rounded-xl sm:rounded-2xl">
            <CardHeader className="bg-gradient-to-r from-green-50/90 to-emerald-50/90 dark:from-emerald-900/20 dark:to-green-900/20 border-b border-gray-100 dark:border-gray-700 p-4 sm:p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl sm:rounded-2xl flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base sm:text-xl font-bold text-card-foreground truncate">
                    Hi,{" "}
                    {user.user_metadata?.full_name ||
                      user.email?.split("@")[0] ||
                      "User"}
                    !
                  </CardTitle>
                  <p className="text-muted-foreground text-xs sm:text-sm truncate">
                    {user.email}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {isSubscribed ? (
                    isTrial ? (
                      <div className="flex items-center gap-1 bg-gradient-to-r from-blue-100 to-cyan-100 dark:from-blue-900/30 dark:to-cyan-900/30 px-2 py-1 rounded-full">
                        <Crown className="w-3 h-3 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                        <span className="text-[10px] sm:text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                          Trial
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-900/30 dark:to-yellow-900/30 px-2 py-1 rounded-full">
                        <Crown className="w-3 h-3 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                        <span className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                          Premium
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="flex items-center gap-1 bg-muted px-2 py-1 rounded-full">
                      <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground whitespace-nowrap">
                        Free
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-6">
              {/* Premium card */}
              <div className="p-3 sm:p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Label className="text-sm sm:text-base font-medium text-blue-800 dark:text-blue-200 block">
                          {!isSubscribed
                            ? "Upgrade to Premium"
                            : "Premium Subscription"}
                        </Label>
                        <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-300 mt-1">
                          {!isSubscribed
                            ? "Unlock unlimited habits and advanced features"
                            : "You have access to all premium features"}
                        </p>

                        {/* NEW: detailed subscription info */}
                        {isSubscribed && (
                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {planLabel && (
                              <div className="text-xs    px-2 py-1 text-blue-800 dark:text-blue-200">
                                <span className="font-medium">Plan:</span>{" "}
                                {planLabel}
                              </div>
                            )}
                            {subInfo.status && subInfo.status !== "none" && (
                              <div className="text-xs   px-2 py-1 text-blue-800 dark:text-blue-200">
                                <span className="font-medium">Status:</span>{" "}
                                {subInfo.status === "trial"
                                  ? "Trial"
                                  : subInfo.status === "active"
                                  ? "Active"
                                  : subInfo.status === "cancelled"
                                  ? "Canceled"
                                  : subInfo.status === "expired"
                                  ? "Expired"
                                  : subInfo.status}
                              </div>
                            )}
                            {endDatePretty && (
                              <div className="text-xs   px-2 py-1 text-blue-800 dark:text-blue-200 sm:col-span-2">
                                <span className="font-medium">{endLabel}:</span>{" "}
                                {endDatePretty}
                              </div>
                            )}
                            {storePretty && (
                              <div className="text-[11px] px-2 py-1 text-blue-700/80 dark:text-blue-300/80 sm:col-span-2">
                                Managed via {storePretty}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      onClick={handleManageSubscription}
                      size="sm"
                      className={`flex-shrink-0 ${
                        !isSubscribed
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white"
                          : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      }`}
                    >
                      {!isSubscribed ? "Upgrade" : "Manage"}
                    </Button>
                  </div>

                  {/* Restore */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-blue-200 dark:border-blue-700">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <RotateCcw className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Label className="text-sm font-medium text-blue-800 dark:text-blue-200 block">
                          Restore Purchases
                        </Label>
                        <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">
                          Restore your subscription from previous purchases
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={handleRestorePurchases}
                      disabled={loading}
                      size="sm"
                      variant="outline"
                      className="flex-shrink-0 border-blue-300 text-blue-700 hover:bg-blue-100 dark:border-blue-600 dark:text-blue-300 dark:hover:bg-blue-900/20"
                    >
                      {loading ? "Restoring..." : "Restore"}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Dark mode */}
              <div className="flex items-center justify-between h-auto min-h-fit">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {theme === "dark" ? (
                    <Moon className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <Sun className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Label className="text-base font-medium text-foreground">
                      Dark Mode
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Toggle dark theme
                    </p>
                  </div>
                </div>
                <Switch
                  checked={theme === "dark"}
                  onCheckedChange={toggleTheme}
                  className="flex-shrink-0"
                />
              </div>

              {/* Notifications */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {notifPerm === "granted" ? (
                    <Bell className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <BellOff className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Label className="text-sm sm:text-base font-medium text-foreground block">
                      Push Notifications
                    </Label>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      {notifPerm === "granted"
                        ? "Enabled - Get habit reminders"
                        : "Get reminders for your habits"}
                    </p>
                  </div>
                </div>
                <Button
                  variant={notifPerm === "granted" ? "secondary" : "outline"}
                  size="sm"
                  onClick={handleNotificationToggle}
                  className="flex-shrink-0"
                >
                  {notifPerm === "granted" ? "Disable" : "Enable"}
                </Button>
              </div>

              {/* Help */}
              <div className="p-3 sm:p-4 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-xl border border-purple-200 dark:border-purple-700">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <HelpCircle className="w-5 h-5 text-purple-600 dark:text-purple-400 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Label className="text-sm sm:text-base font-medium text-purple-800 dark:text-purple-200 block">
                        Need Help?
                      </Label>
                      <p className="text-xs sm:text-sm text-purple-600 dark:text-purple-300 mt-1">
                        Get support or share feedback with our team
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setShowContactSupport(true)}
                    size="sm"
                    className="bg-purple-600 hover:bg-purple-700 text-white flex-shrink-0"
                  >
                    <span className="hidden sm:inline">Contact Us</span>
                    <span className="sm:hidden">Contact</span>
                  </Button>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="flex justify-center space-x-4 mb-4">
                  <button
                    onClick={() => setShowPrivacyPolicy(true)}
                    className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-500 transition-colors"
                  >
                    Privacy Policy
                  </button>
                  <button
                    onClick={() => setShowTermsOfService(true)}
                    className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-500 transition-colors"
                  >
                    Terms of Service
                  </button>
                  {Capacitor.getPlatform() === "ios" && (
                    <button
                      onClick={() =>
                        window.open(
                          "https://www.apple.com/legal/internet-services/itunes/dev/stdeula",
                          "_blank"
                        )
                      }
                      className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-500 transition-colors"
                    >
                      Terms of Use
                    </button>
                  )}
                  <button
                    onClick={() => setShowDeleteAccount(true)}
                    className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-500 transition-colors"
                  >
                    Delete Account
                  </button>
                </div>
                <Button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  variant="outline"
                  className="w-full flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <LogOut size={16} />
                  {signingOut ? "Signing out..." : "Sign Out"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="bg-card/95 backdrop-blur-xl border-0 shadow-xl rounded-2xl">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/50 dark:to-indigo-900/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <User className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="text-xl font-semibold text-card-foreground mb-2">
              Sign in to access your account
            </h3>
            <p className="text-muted-foreground mb-6">
              Create an account or sign in to save your goals and track habits
            </p>
            <div className="flex gap-3 justify-center">
              <Button
                onClick={() => setShowAuthModal(true)}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl px-6 py-3"
              >
                Sign In
              </Button>
              <Button
                onClick={() => setShowAuthModal(true)}
                variant="outline"
                className="border-gray-300 dark:border-gray-600 rounded-xl px-6 py-3"
              >
                Sign Up
              </Button>
            </div>
          </CardContent>
        </Card>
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
