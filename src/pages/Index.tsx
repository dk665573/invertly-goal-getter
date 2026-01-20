import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Plus,
  Target,
  CheckCircle2,
  Beaker,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useToast } from "@/hooks/use-toast";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "@/contexts/AuthContext";
import { LocalNotifications } from "@capacitor/local-notifications";
import { deviceIdService } from "@/services/deviceIdService";
import { localDataService } from "@/services/localDataService";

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

  // Listen for post-purchase auth prompt (anonymous users who just purchased)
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

    // First time we know auth state → bootstrap view
    if (!hasBootstrapped) {
      console.log("[Index] Bootstrapping with user:", user?.id);
      
      // Check if user has seen onboarding
      // Always show onboarding in development/TestFlight for testing
      const isDevOrTestFlight = window.location.hostname.includes('localhost') || window.location.hostname.includes('lovable') || window.location.search.includes('forceHideBadge');
      const hasSeenOnboarding = localStorage.getItem("inverso-onboarding-complete");
      if (!hasSeenOnboarding || isDevOrTestFlight) {
        setShowOnboarding(true);
      }
      
      // Always start at goals (no auth gating)
      setCurrentView("goals");
      
      if (user) {
        // Link device to user (trigger handles data migration)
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
        // Get or create device ID for anonymous tracking
        deviceIdService.getOrCreateDeviceId().then((deviceId) => {
          console.log("[Index] Anonymous user with deviceId:", deviceId);
        });
      }
      setIsLoading(false);
      setHasBootstrapped(true);
      return;
    }

    // Subsequent auth changes (sign-in / sign-out)
    console.log("[Index] Auth changed, updating view. hasUser:", !!user);
    if (user) {
      setCurrentView("goals");
      setShowAuthModal(false);
      
      // Link device to user on sign-in (trigger handles data migration)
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
      // User signed out - stay on goals, don't redirect to auth
      setGoalHistory([]);
      setHabitCount(0);
      loadLocalHistory();
      // Create new device ID for anonymous usage
      deviceIdService.getOrCreateDeviceId();
    }
  }, [authLoading, user?.id, hasBootstrapped]);

  const handleOnboardingComplete = () => {
    localStorage.setItem("inverso-onboarding-complete", "true");
    setShowOnboarding(false);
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
      // Anonymous user: save to localStorage AND Supabase with device_id
      const deviceId = await deviceIdService.getOrCreateDeviceId();
      await localDataService.saveGoalSession({
        goal: session.goal,
        failures: session.failures,
        successes: session.successes,
        date: session.date || new Date().toISOString(),
      }, deviceId);
      
      // Update local state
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
      console.log(
        "✅ Index: Subscription status refreshed after paywall close"
      );
    } catch (error) {
      console.error(
        "❌ Index: Failed to refresh subscription after paywall close:",
        error
      );
    }
  };

  const handleUpgrade = async () => {
    setShowPaywall(false);

    console.log(
      "🔄 Index: Processing upgrade, refreshing subscription immediately"
    );
    try {
      await refreshSubscription(true);
      console.log("✅ Index: Subscription refreshed after upgrade");
    } catch (error) {
      console.error(
        "❌ Index: Failed to refresh subscription after upgrade:",
        error
      );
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
    "What's your goal?",
    "What would it take to fail?",
    "Your action plan",
    "Build habits",
    "You're all set! 🎉",
  ];

  const renderAuthView = () => {
    return (
      <div className="min-h-dvh bg-white dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-700 flex items-center justify-center safe-area-top safe-area-all">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary bg-clip-text text-transparent mb-4">
              Welcome to Inverso
            </h1>
            <p className="text-muted-foreground mb-8">
              Transform ways to fail into habits using the inversion method
            </p>
          </div>

          <Card className="bg-card/95 backdrop-blur-xl border-0 shadow-xl rounded-2xl">
            <CardContent className="p-8 text-center">
              <h3 className="text-xl font-semibold text-card-foreground mb-2">
                Get Started
              </h3>
              <p className="text-muted-foreground mb-6">
                Sign in or create an account to start building better habits
              </p>
              <Button
                onClick={() => setShowAuthModal(true)}
                className="w-full bg-gradient-to-r from-primary to-primary hover:from-primary/90 hover:to-primary/90 text-primary-foreground rounded-xl py-3"
              >
                Continue
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  const renderGoalsFlow = () => {
    return (
      <div className="min-h-dvh safe-area-top">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pb-20 sm:pb-24">
          <div className="text-center mb-8 sm:mb-8">
            <div className="flex items-center justify-center gap-2 sm:gap-3 mb-4 sm:mb-3">
              <h1 className="text-2xl sm:text-4xl font-bold bg-gradient-to-r from-primary to-primary bg-clip-text text-transparent">
                Inverso
              </h1>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground mb-6">
              Transform ways to fail into habits using the inversion method
            </p>

            <div className="mt-0 sm:mt-6 p-4 sm:p-4 bg-accent rounded-xl sm:rounded-2xl border border-border">
              <div className="flex items-start gap-2 sm:gap-3">
                <div className="w-6 h-6 sm:w-8 sm:h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1">
                  <AlertTriangle
                    size={12}
                    className="text-primary-foreground sm:w-4 sm:h-4"
                  />
                </div>
                <div className="text-left">
                  <h3 className="font-semibold text-accent-foreground mb-1 sm:mb-2 text-sm sm:text-base">
                    Why This Method Works
                  </h3>
                  <p className="text-xs sm:text-sm text-accent-foreground leading-relaxed font-medium">
                    Our brains are naturally wired to spot danger and avoid
                    failure. By first identifying what could go wrong, we
                    activate this powerful instinct. Then we flip those ways to
                    fail into positive habits that prevent them - creating a
                    bulletproof path to success.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-center mb-8 sm:mb-8">
            {[1, 2, 3, 4, 5].map((step) => (
              <div key={step} className="flex items-center">
                <div
                  className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-semibold transition-all ${
                    step <= currentStep
                      ? "bg-blue-500 text-white shadow-md"
                      : "bg-white text-gray-900 dark:bg-gray-800 dark:text-white border-2 border-gray-300 dark:border-gray-600"
                  }`}
                >
                  {step}
                </div>
                {step < 5 && (
                  <div
                    className={`w-4 sm:w-6 h-0.5 transition-all ${
                      step < currentStep
                        ? "bg-gradient-to-r from-primary to-primary"
                        : "bg-border"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          <Card className="bg-transparent border-0 shadow-lg sm:shadow-xl rounded-xl sm:rounded-2xl overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-card/20 to-secondary/20 border-b border-border p-4 sm:p-6">
              <CardTitle className="text-center text-base sm:text-lg font-semibold text-card-foreground">
                {stepTitles[currentStep - 1]}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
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
                <div className="text-center space-y-4 sm:space-y-6">
                  <CheckCircle2 className="w-12 h-12 sm:w-16 sm:h-16 text-primary mx-auto" />
                  <div>
                    <h3 className="text-lg sm:text-xl font-semibold text-foreground mb-2">
                      Success!
                    </h3>
                    <p className="text-sm sm:text-base text-muted-foreground">
                      Your habits are ready to track!
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Button
                      onClick={resetFlow}
                      className="bg-gradient-to-r from-primary to-primary hover:from-primary/90 hover:to-primary/90 text-primary-foreground rounded-xl px-4 sm:px-6 text-sm sm:text-base"
                    >
                      <Plus size={14} className="mr-2 sm:w-4 sm:h-4" />
                      New Goal
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setCurrentView("habits")}
                      className="rounded-xl px-4 sm:px-6 text-sm sm:text-base"
                    >
                      View Habits
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  if (isLoading || authLoading) {
    return (
      <div className="min-h-dvh bg-white dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-700 flex items-center justify-center safe-area-all">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-muted rounded-full animate-spin border-t-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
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

      <motion.div 
        className="min-h-screen bg-transparent dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-700"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="pb-20">
          {currentView === "auth" && renderAuthView()}
          {currentView === "goals" && renderGoalsFlow()}
          {currentView === "history" && (
            <motion.div 
              className="safe-area-top"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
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
              className="max-w-4xl mx-auto px-4 pb-24 safe-area-top"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
            >
              <HabitTracker onPaywallTrigger={() => setShowPaywall(true)} />
            </motion.div>
          )}
          {currentView === "account" && (
            <motion.div 
              className="max-w-2xl mx-auto px-4 sm:px-6 pb-24 safe-area-top"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Account />
            </motion.div>
          )}
        </div>

        {currentView !== "auth" && (
          <Navigation
            currentView={currentView}
            onViewChange={setCurrentView}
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
      </motion.div>
    </>
  );
};

export default Index;
