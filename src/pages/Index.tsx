import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import GoalInput from "@/components/GoalInput";
import FailureInput from "@/components/FailureInput";
import SuccessEditor from "@/components/SuccessEditor";
import HabitGenerator from "@/components/HabitGenerator";
import GoalHistory from "@/components/GoalHistory";
import HabitTracker from "@/components/HabitTracker";
import Account from "@/components/Account";
import Navigation from "@/components/Navigation";
import AuthModal from "@/components/AuthModal";
import PaywallModal from "@/components/PaywallModal";
import { OnboardingFlow } from "@/components/onboarding";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useToast } from "@/hooks/use-toast";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "@/contexts/AuthContext";
import { LocalNotifications } from "@capacitor/local-notifications";
import { deviceIdService } from "@/services/deviceIdService";
import { localDataService } from "@/services/localDataService";
import { sessionTrackingService } from "@/services/sessionTrackingService";

export interface GoalSession {
  id?: string;
  goal: string;
  failures: string[];
  successes: string[];
  date: string;
  user_id?: string;
}

const Index = () => {
  const [currentView, setCurrentView] = useState<
    "auth" | "goals" | "history" | "habits" | "account"
  >("auth");
  const [currentStep, setCurrentStep] = useState(1);
  const [goal, setGoal] = useState("");
  const [failures, setFailures] = useState<string[]>(["", "", "", "", ""]);
  const [successes, setSuccesses] = useState<string[]>(["", "", "", "", ""]);
  const [goalHistory, setGoalHistory] = useState<GoalSession[]>([]);
  const [habitCount, setHabitCount] = useState(0);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [pendingHabitSave, setPendingHabitSave] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [postPurchaseContext, setPostPurchaseContext] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const { planType, isSubscribed, refreshSubscription } = useSubscription();
  const { toast } = useToast();

  const { user, loading: authLoading } = useAuth();
  const [hasBootstrapped, setHasBootstrapped] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const payment = urlParams.get("payment");
    const plan = urlParams.get("plan");

    if (payment === "success" && plan) {
      console.log("Payment success detected, refreshing subscription...");
      window.history.replaceState({}, "", window.location.pathname);
      setTimeout(() => {
        refreshSubscription();
      }, 2000);
    }
  }, [refreshSubscription]);

  useEffect(() => {
    const handleNotificationNavigation = (event: MessageEvent) => {
      if (event.data?.type === "NAVIGATE_TO_HABITS") {
        console.log("Navigating to habits page from notification tap");
        setCurrentView("habits");
      }
    };

    window.addEventListener("message", handleNotificationNavigation);
    return () =>
      window.removeEventListener("message", handleNotificationNavigation);
  }, []);

  useEffect(() => {
    const initNotifications = async () => {
      if (!Capacitor.isNativePlatform()) return;
      try {
        const { nativeNotificationService } = await import(
          "@/services/nativeNotifications"
        );
        await nativeNotificationService.requestPermission();

        const pendingNotifications = await LocalNotifications.getPending();
        console.log("pending", pendingNotifications);
      } catch (e) {
        console.error("Notification init failed:", e);
      }
    };
    initNotifications();
  }, []);

  useEffect(() => {
    const handler = () => {
      if (!user) {
        setPostPurchaseContext(true);
        setShowAuthModal(true);
      }
    };
    window.addEventListener('show-auth-after-purchase', handler);
    return () => window.removeEventListener('show-auth-after-purchase', handler);
  }, [user]);

  useEffect(() => {
    if (authLoading) return;

    if (!hasBootstrapped) {
      console.log("[Index] Bootstrapping with user:", user?.id);
      
      const isDevOrTestFlight = window.location.hostname.includes('localhost') || window.location.hostname.includes('lovable') || window.location.search.includes('forceHideBadge');
      const hasSeenOnboarding = localStorage.getItem("inverso-onboarding-complete");
      if (!hasSeenOnboarding || isDevOrTestFlight) {
        setShowOnboarding(true);
      }
      
      setCurrentView("goals");
      
      // Start session tracking
      sessionTrackingService.startSession(showOnboarding ? 'onboarding' : 'goals');
      
      if (user) {
        sessionTrackingService.setUserId(user.id);
        const deviceId = deviceIdService.getDeviceId();
        if (deviceId) {
          console.log("[Index] Linking device to user:", user.id);
          deviceIdService.linkToUser(user.id).then((linked) => {
            if (linked) {
              toast({
                title: "Data synced!",
                description: "Your anonymous data has been linked to your account.",
              });
            }
            deviceIdService.clearDeviceId();
          });
        }
        loadUserData(user.id);
      } else {
        loadLocalHistory();
        deviceIdService.getOrCreateDeviceId().then((deviceId) => {
          console.log("[Index] Anonymous user with deviceId:", deviceId);
        });
      }
      setIsLoading(false);
      setHasBootstrapped(true);
      return;
    }

    console.log("[Index] Auth changed, updating view. hasUser:", !!user);
    if (user) {
      setCurrentView("goals");
      setShowAuthModal(false);
      sessionTrackingService.setUserId(user.id);
      
      const deviceId = deviceIdService.getDeviceId();
      if (deviceId) {
        console.log("[Index] Linking device on sign-in:", user.id);
        deviceIdService.linkToUser(user.id).then((linked) => {
          if (linked) {
            toast({
              title: "Data synced!",
              description: "Your anonymous data has been linked to your account.",
            });
          }
          deviceIdService.clearDeviceId();
        });
      }
      loadUserData(user.id);
    } else {
      setGoalHistory([]);
      setHabitCount(0);
      loadLocalHistory();
      deviceIdService.getOrCreateDeviceId();
    }
  }, [authLoading, user?.id, hasBootstrapped]);

  const handleOnboardingComplete = () => {
    localStorage.setItem("inverso-onboarding-complete", "true");
    setShowOnboarding(false);
    sessionTrackingService.updateScreen('goals');
  };

  const loadUserData = async (userId: string) => {
    try {
      const { data: goalData, error: goalError } = await supabase
        .from("goal_sessions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (!goalError && goalData) {
        const formattedHistory: GoalSession[] = goalData.map((session) => ({
          id: session.id,
          goal: session.goal,
          failures: Array.isArray(session.failures)
            ? session.failures.map(String)
            : [],
          successes: Array.isArray(session.successes)
            ? session.successes.map(String)
            : [],
          date: session.created_at,
          user_id: session.user_id,
        }));
        setGoalHistory(formattedHistory);
      }

      const { count, error: habitError } = await supabase
        .from("habits")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId);

      if (!habitError) {
        setHabitCount(count || 0);
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const loadLocalHistory = () => {
    const savedHistory = localStorage.getItem("inverso-history");
    if (savedHistory) {
      try {
        const parsedHistory = JSON.parse(savedHistory);
        setGoalHistory(parsedHistory);
      } catch (error) {
        console.error("Error parsing saved history:", error);
        setGoalHistory([]);
      }
    }
  };

  const saveGoalSession = async (session: GoalSession, userId?: string) => {
    const userIdToUse = userId || user?.id;

    if (!userIdToUse) {
      const deviceId = await deviceIdService.getOrCreateDeviceId();
      await localDataService.saveGoalSession({
        goal: session.goal,
        failures: session.failures,
        successes: session.successes,
        date: session.date || new Date().toISOString(),
      }, deviceId);
      
      const localHistory = localDataService.getLocalGoals();
      setGoalHistory(localHistory.map(s => ({
        ...s,
        failures: s.failures || [],
        successes: s.successes || [],
      })));
      return null;
    }

    try {
      const sessionToSave = {
        user_id: userIdToUse,
        goal: session.goal,
        failures: session.failures.filter((f) => f.trim() !== ""),
        successes: session.successes.filter((s) => s.trim() !== ""),
      };

      const { data, error } = await supabase
        .from("goal_sessions")
        .insert(sessionToSave)
        .select()
        .single();

      if (error) {
        console.error("Error saving goal session:", error);
        return null;
      }

      const formattedSession: GoalSession = {
        id: data.id,
        goal: data.goal,
        failures: Array.isArray(data.failures) ? data.failures.map(String) : [],
        successes: Array.isArray(data.successes)
          ? data.successes.map(String)
          : [],
        date: data.created_at,
        user_id: data.user_id,
      };

      setGoalHistory((prev) => [formattedSession, ...prev]);
      return data.id;
    } catch (error) {
      console.error("Error saving goal session:", error);
      return null;
    }
  };

  const handleGoalSubmit = (goalText: string) => {
    if (!isSubscribed && goalHistory.length > 2) {
      setShowPaywall(true);
      return;
    }

    setGoal(goalText);
    setCurrentStep(2);
  };

  const handleFailuresSubmit = (failureList: string[]) => {
    setFailures(failureList);
    setCurrentStep(3);
  };

  const handleSuccessesSubmit = (editedSuccesses: string[]) => {
    setSuccesses(editedSuccesses);

    const newSession: GoalSession = {
      goal,
      failures,
      successes: editedSuccesses,
      date: new Date().toISOString(),
    };

    saveGoalSession(newSession);
    setCurrentStep(4);
  };

  const handleSelectGoal = (session: GoalSession) => {
    setGoal(session.goal);
    setFailures(session.failures);
    setSuccesses(session.successes);
    setCurrentStep(4);
    setCurrentView("goals");
  };

  const handleHabitsComplete = () => {
    setCurrentStep(5);
    if (user) {
      loadUserData(user.id);
    }
  };

  const handleHabitSaveAttempt = async () => {
    if (testMode) return true;
    if (!user) {
      setPendingHabitSave(true);
      setShowAuthModal(true);
      return false;
    }

    try {
      await refreshSubscription(true);
      if (!isSubscribed && habitCount >= 5) {
        setShowPaywall(true);
        return false;
      }
      return true;
    } catch (e) {
      console.error("Index: validate premium error", e);
      if (!isSubscribed && habitCount >= 5) {
        setShowPaywall(true);
        return false;
      }
      return true;
    }
  };

  const handlePaywallClose = async () => {
    setShowPaywall(false);
    console.log("🔄 Index: Paywall closed, refreshing subscription status");
    try {
      await refreshSubscription(true);
      console.log("✅ Index: Subscription status refreshed after paywall close");
    } catch (error) {
      console.error("❌ Index: Failed to refresh subscription after paywall close:", error);
    }
  };

  const handleUpgrade = async () => {
    setShowPaywall(false);
    console.log("🔄 Index: Processing upgrade, refreshing subscription immediately");
    try {
      await refreshSubscription(true);
      console.log("✅ Index: Subscription refreshed after upgrade");
    } catch (error) {
      console.error("❌ Index: Failed to refresh subscription after upgrade:", error);
    }
  };

  const resetFlow = () => {
    setCurrentStep(1);
    setGoal("");
    setFailures(["", "", "", "", ""]);
    setSuccesses(["", "", "", "", ""]);
    setCurrentView("goals");
  };

  const stepTitles = [
    "Set your goal",
    "Identify obstacles",
    "Success strategies",
    "Build habits",
    "Complete",
  ];

  const renderGoalsFlow = () => {
    return (
      <div className="min-h-dvh safe-area-top inverso-bg">
        {/* Ambient background */}
        <div className="inverso-ambient" />
        
        <div className="relative z-10 max-w-lg mx-auto px-5 pb-28 pt-8">
          {/* Header */}
          <motion.div 
            className="text-center mb-10"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-3xl font-light tracking-tight text-gradient mb-2">
              Inverso
            </h1>
            <p className="text-sm text-muted-foreground">
              Transform obstacles into habits
            </p>
          </motion.div>

          {/* Progress Steps */}
          <motion.div 
            className="flex justify-center mb-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((step) => (
                <div key={step} className="flex items-center">
                  <motion.div
                    className={`w-2 h-2 rounded-full transition-all duration-500 ${
                      step <= currentStep
                        ? "bg-primary"
                        : "bg-border"
                    }`}
                    animate={{
                      scale: step === currentStep ? 1.5 : 1,
                    }}
                    transition={{ duration: 0.3 }}
                  />
                  {step < 5 && (
                    <div
                      className={`w-8 h-px transition-all duration-500 ${
                        step < currentStep
                          ? "bg-primary/50"
                          : "bg-border/30"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </motion.div>

          {/* Step Title */}
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-center mb-8"
          >
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">
              Step {currentStep} of 5
            </p>
            <h2 className="text-xl font-light text-foreground">
              {stepTitles[currentStep - 1]}
            </h2>
          </motion.div>

          {/* Content Card */}
          <motion.div
            className="inverso-glass rounded-3xl p-6 inverso-glow"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.4 }}
              >
                {currentStep === 1 && <GoalInput onSubmit={handleGoalSubmit} />}
                {currentStep === 2 && (
                  <FailureInput
                    goal={goal}
                    onSubmit={handleFailuresSubmit}
                    testMode={testMode}
                  />
                )}
                {currentStep === 3 && (
                  <SuccessEditor
                    goal={goal}
                    failures={failures}
                    onSubmit={handleSuccessesSubmit}
                    testMode={testMode}
                  />
                )}
                {currentStep === 4 && (
                  <HabitGenerator
                    successes={successes}
                    onComplete={handleHabitsComplete}
                    onSaveAttempt={handleHabitSaveAttempt}
                    testMode={testMode}
                  />
                )}
                {currentStep === 5 && (
                  <motion.div 
                    className="text-center space-y-6 py-4"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5 }}
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", bounce: 0.4, delay: 0.2 }}
                    >
                      <CheckCircle2 className="w-16 h-16 text-primary mx-auto" />
                    </motion.div>
                    <div>
                      <h3 className="text-xl font-light text-foreground mb-2">
                        You're all set
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Your habits are ready to track
                      </p>
                    </div>
                    <div className="flex flex-col gap-3 pt-4">
                      <Button
                        onClick={resetFlow}
                        className="w-full bg-primary/90 hover:bg-primary text-primary-foreground rounded-2xl py-5 h-auto transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
                      >
                        <Plus size={16} className="mr-2" />
                        New Goal
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setCurrentView("habits")}
                        className="w-full text-muted-foreground hover:text-foreground rounded-2xl py-5 h-auto"
                      >
                        View Habits
                      </Button>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    );
  };

  if (isLoading || authLoading) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center safe-area-all">
        <div className="inverso-ambient" />
        <div className="relative z-10 text-center">
          <motion.div 
            className="w-8 h-8 border border-primary/30 rounded-full mx-auto mb-4"
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            style={{ borderTopColor: 'hsl(var(--primary))' }}
          />
          <p className="text-muted-foreground text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Onboarding overlay */}
      <AnimatePresence>
        {showOnboarding && (
          <OnboardingFlow onComplete={handleOnboardingComplete} />
        )}
      </AnimatePresence>

      <div className="min-h-screen bg-background">
        {/* Ambient background for all views */}
        <div className="inverso-ambient" />
        
        <div className="relative z-10 pb-20">
          {currentView === "goals" && renderGoalsFlow()}
          {currentView === "history" && (
            <motion.div 
              className="safe-area-top"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <GoalHistory
                history={goalHistory}
                onBack={() => setCurrentView("goals")}
                onAddAnother={resetFlow}
                onSelectGoal={handleSelectGoal}
              />
            </motion.div>
          )}
          {currentView === "habits" && (
            <motion.div 
              className="max-w-4xl mx-auto px-4 pb-24 pt-8 safe-area-top"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <HabitTracker onPaywallTrigger={() => setShowPaywall(true)} />
            </motion.div>
          )}
          {currentView === "account" && (
            <motion.div 
              className="max-w-lg mx-auto px-5 pb-24 pt-8 safe-area-top"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Account />
            </motion.div>
          )}
        </div>

        {currentView !== "auth" && (
          <Navigation
            currentView={currentView}
            onViewChange={(view) => {
              sessionTrackingService.updateScreen(view);
              setCurrentView(view);
            }}
            goalCount={goalHistory.length}
            habitCount={habitCount}
          />
        )}

        {showAuthModal && !showPaywall && (
          <AuthModal
            isOpen={showAuthModal}
            onClose={() => {
              setShowAuthModal(false);
              setPendingHabitSave(false);
              setPostPurchaseContext(false);
            }}
            onSuccess={() => {
              setShowAuthModal(false);
              setPostPurchaseContext(false);
            }}
            postPurchaseContext={postPurchaseContext}
          />
        )}

        {showPaywall && !showAuthModal && (
          <PaywallModal
            isOpen={showPaywall}
            onClose={handlePaywallClose}
            onUpgrade={handleUpgrade}
          />
        )}
      </div>
    </>
  );
};

export default Index;
