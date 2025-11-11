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
  refreshSubscription: (forceRcSync?: boolean) => Promise<void>;
};

const SubscriptionContext = createContext<Ctx | undefined>(undefined);
export const useSubscription = () => {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error("useSubscription must be used inside provider");
  return ctx;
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
  const [subscription, setSubscription] = useState<UiSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const booted = useRef(false);

  const readFromDb = async (): Promise<UiSubscription | null> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      setSubscription(null);
      return null;
    }
    const { data, error } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", session.user.id)
      .maybeSingle();

    console.log("subscription", data);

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
      status: data.status || "none",
      tier: data.tier ?? null,
      expiresAt: data.expires_at,
      trialEnd: data.trial_end,
      cancelAtPeriodEnd: !!data.cancel_at_period_end,
      productId: data.product_id,
      store: data.store,
    };
    setSubscription(ui);
    return ui;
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
    } else if (userId) {
      try {
        await rc.logIn(userId);
      } catch {
        /* noop */
      }
    }
  };

  const refreshSubscription = async (forceRcSync = false) => {
    setIsLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      await ensureRc(session?.user?.id);

      // 1) DB first
      const first = await readFromDb();
      if (first?.isPro && !forceRcSync) return;

      // 2) If not pro (or forced), ask RC on device then write DB, then DB read
      if (Capacitor.isNativePlatform()) {
        try {
          const ci = await rc.getCustomerInfo();
          if (ci) await rc.syncWithSupabase(ci);
        } catch {
          /* ignore */
        }
      }
      await readFromDb();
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

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        await ensureRc(session?.user?.id);
      } finally {
        await refreshSubscription(false);
      }
    })();

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange(async (ev, s) => {
      if (ev === "SIGNED_OUT") {
        setSubscription(null);
        return;
      }
      if (ev === "INITIAL_SESSION" || ev === "SIGNED_IN") {
        await ensureRc(s?.user?.id);
        setTimeout(() => {
          refreshSubscription(true);
        }, 250);
      }
    });

    const onPurchase = () => refreshSubscription(true);
    const onRcInit = () => refreshSubscription(true);
    window.addEventListener("purchase-completed", onPurchase);
    window.addEventListener("rc-initialized", onRcInit);

    return () => {
      authSub.unsubscribe();
      window.removeEventListener("purchase-completed", onPurchase);
      window.removeEventListener("rc-initialized", onRcInit);
    };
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
