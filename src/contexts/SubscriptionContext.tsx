// src/contexts/SubscriptionContext.tsx
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { revenueCatService as rc } from "@/services/revenueCatService";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "@/contexts/AuthContext";
import { CustomerInfo } from "@revenuecat/purchases-capacitor";

type UiSubscription = {
  isPro: boolean;
  status: "trial" | "active" | "grace" | "cancelled" | "expired" | "none";
  tier: "monthly" | "annual" | null;
  expiresAt: string | null;
  trialEnd: string | null;
  cancelAtPeriodEnd: boolean;
  productId?: string | null;
  store?: string | null;
};

type Ctx = {
  isSubscribed: boolean;
  subscription: UiSubscription | null;
  planType: "none" | "month" | "year";
  trialDaysLeft: number | null;
  isLoading: boolean;
  refreshSubscription: (fromPurchase?: boolean) => Promise<void>;
};

const inferTierFromProductId = (
  productId?: string | null
): UiSubscription["tier"] => {
  const id = (productId || "").toLowerCase();
  if (!id) return null;
  if (id.includes("year") || id.includes("annual")) return "annual";
  if (id.includes("month")) return "monthly";
  return null;
};

const SubscriptionContext = createContext<Ctx | undefined>(undefined);

export const useSubscription = () => {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error("useSubscription must be used inside provider");
  return ctx;
};

const uiFromRevenueCat = (ci: CustomerInfo): UiSubscription | null => {
  if (!ci || !ci.entitlements || !ci.entitlements.active) return null;

  console.log("customer info", ci);

  const activeEnts = Object.values(ci.entitlements.active);
  if (!activeEnts.length) {
    return {
      isPro: false,
      status: "none",
      tier: null,
      expiresAt: null,
      trialEnd: null,
      cancelAtPeriodEnd: false,
      productId: null,
      store: null,
    };
  }

  // assuming a single "pro" entitlement
  const ent = activeEnts[0];

  const periodType = String(ent.periodType || "").toLowerCase(); // trial | intro | normal
  const expiration = ent.expirationDate || ent.expirationDate || null;
  const willRenew = typeof ent.willRenew === "boolean" ? ent.willRenew : null;

  const now = Date.now();
  const expMs = expiration ? new Date(expiration).getTime() : null;
  const expired = !!expMs && expMs <= now;

  let status: UiSubscription["status"] = "active";
  if (expired) status = "expired";
  else if (periodType === "trial") status = "trial";
  else if (willRenew === false) status = "grace";

  const trialEnd = periodType === "trial" && expiration ? expiration : null;

  return {
    isPro: !expired,
    status,
    tier: inferTierFromProductId(ent.productIdentifier),
    expiresAt: expiration,
    trialEnd,
    cancelAtPeriodEnd: willRenew === false,
    productId: ent.productIdentifier ?? null,
    store: ent.store ?? null,
  };
};

function daysLeft(iso?: string | null) {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  const d = Math.ceil(ms / (24 * 3600 * 1000));
  return d < 0 ? 0 : d;
}

export const SubscriptionProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { user, loading: authLoading } = useAuth();
  const [subscription, setSubscription] = useState<UiSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const booted = useRef(false);
  const userIdRef = useRef<string | null>(null);

  // always keep latest userId in a ref so refreshSubscription sees fresh value
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user?.id]);

  const readFromDb = async (
    userId: string | null
  ): Promise<UiSubscription | null> => {
    console.log("[sub] readFromDb start", { userId });

    if (!userId) {
      console.log("[sub] no userId → reset subscription");
      setSubscription(null);
      return null;
    }

    try {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      console.log("[sub] subscriptions select result", { data, error });

      if (error) {
        console.warn("subscriptions select error:", error);
        setSubscription(null);
        return null;
      }
      if (!data) {
        setSubscription(null);
        return null;
      }

      const ui: UiSubscription = {
        isPro: !!data.is_pro,
        status: (data.status as UiSubscription["status"]) || "none",
        tier: (data.tier as UiSubscription["tier"]) ?? null,
        expiresAt: data.expires_at,
        trialEnd: data.trial_end,
        cancelAtPeriodEnd: !!data.cancel_at_period_end,
        productId: data.product_id,
        store: data.store,
      };

      setSubscription(ui);
      console.log("[sub] readFromDb end", ui);
      return ui;
    } catch (err) {
      console.error("[sub] readFromDb threw", err);
      setSubscription(null);
      return null;
    }
  };

  const ensureRc = async (userId?: string) => {
    if (!Capacitor.isNativePlatform()) return;
    const isIOS = Capacitor.getPlatform() === "ios";
    const apiKey = isIOS
      ? (import.meta as any).env.VITE_REVENUECAT_IOS_API_KEY
      : (import.meta as any).env.VITE_REVENUECAT_ANDROID_API_KEY;
    if (!apiKey || String(apiKey).includes("YOUR_")) return;

    if (!rc.getInitializationStatus()) {
      await rc.initialize({ apiKey, ...(userId ? { appUserId: userId } : {}) });
      console.log("[sub] RC init for user", userId);
    } else if (userId) {
      try {
        await rc.logIn(userId);
      } catch {
        /* noop */
      }
    }
  };

  const refreshSubscription = async (fromPurchase = false) => {
    const userId = userIdRef.current;
    if (!userId) {
      setSubscription(null);
      return;
    }

    setIsLoading(true);
    try {
      let updatedFromRc = false;

      if (Capacitor.isNativePlatform()) {
        await ensureRc(userId);

        try {
          const ci = await rc.getCustomerInfo();
          const ui = uiFromRevenueCat(ci);
          if (ui) {
            setSubscription(ui);
            updatedFromRc = true;

            // On purchase/restore we don't need DB at all – webhook will update it later.
            if (fromPurchase) {
              return;
            }
          }
        } catch (err) {
          console.warn(
            "[sub] refreshSubscription: getCustomerInfo failed",
            err
          );
        }
      }

      // Web / fallback path: if RC not available or failed, read from DB
      if (!updatedFromRc) {
        await readFromDb(userId);
      }
    } catch (e) {
      console.error("refreshSubscription error:", e);
      setSubscription(null);
      toast({
        title: "Subscription check failed",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // React to RevenueCat customerInfo updates (upgrades, downgrades, cancels, restores)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const onRcCustomerInfoUpdated = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { customerInfo?: any }
        | undefined;
      const ci = detail?.customerInfo;
      console.log("[sub] rc-customer-info-updated event", ci);

      const ui = uiFromRevenueCat(ci);
      if (ui) {
        // Update subscription for all components using useSubscription()
        setSubscription(ui);
      } else {
        // No CustomerInfo / entitlements → treat as no subscription
        setSubscription(null);
      }
    };

    window.addEventListener(
      "rc-customer-info-updated",
      onRcCustomerInfoUpdated as EventListener
    );

    return () => {
      window.removeEventListener(
        "rc-customer-info-updated",
        onRcCustomerInfoUpdated as EventListener
      );
    };
  }, []);

  // bootstrap + react to auth changes from AuthProvider
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
  }, []);

  useEffect(() => {
    if (!booted.current) return;
    if (authLoading) return;

    const userId = user?.id ?? null;

    if (!userId) {
      console.log("[sub] user signed out → clearing subscription");
      setSubscription(null);

      if (Capacitor.isNativePlatform() && rc.getInitializationStatus()) {
        rc.logOut()
          .then(() => console.log("[sub] RC logged out"))
          .catch((err) => console.warn("[sub] RevenueCat logOut failed:", err));
      }
      return;
    }

    // user signed in / session restored
    (async () => {
      setIsLoading(true);
      try {
        if (Capacitor.isNativePlatform()) {
          await ensureRc(userId);
        }
        await refreshSubscription(false);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [authLoading, user?.id]);

  // RevenueCat purchase-completed => resync DB using latest userIdRef
  useEffect(() => {
    const onPurchase = () => {
      console.log("[sub] purchase-completed event → refreshSubscription(true)");
      refreshSubscription(true);
    };

    window.addEventListener("purchase-completed", onPurchase);
    return () => {
      window.removeEventListener("purchase-completed", onPurchase);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isSubscribed = !!subscription?.isPro;
  const planType: Ctx["planType"] = !subscription?.tier
    ? "none"
    : subscription.tier === "annual"
    ? "year"
    : "month";
  const trialDaysLeft =
    subscription?.status === "trial" ? daysLeft(subscription.trialEnd) : null;

  return (
    <SubscriptionContext.Provider
      value={{
        isSubscribed,
        subscription,
        planType,
        trialDaysLeft,
        isLoading,
        refreshSubscription,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};
