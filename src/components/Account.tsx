import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/contexts/ThemeContext";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useNotifications } from "@/hooks/useNotifications";
import AuthModal from './AuthModal';
import PaywallModal from './PaywallModal';
import SubscriptionManager from './SubscriptionManager';
import ContactSupportModal from './ContactSupportModal';
import PrivacyPolicyModal from './PrivacyPolicyModal';
import TermsOfServiceModal from './TermsOfServiceModal';
import { User, LogOut, Moon, Sun, Bell, BellOff, Bot, BotOff, Crown, CreditCard, HelpCircle, RotateCcw } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { Capacitor } from '@capacitor/core';

const Account = () => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [autoGenerateHabits, setAutoGenerateHabits] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [showSubscriptionManager, setShowSubscriptionManager] = useState(false);
  const [showContactSupport, setShowContactSupport] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showTermsOfService, setShowTermsOfService] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { permission, requestPermission, isSupported } = useNotifications();
  const { planType, isSubscribed, refreshSubscription } = useSubscription();
  const { toast } = useToast();

  useEffect(() => {
    const getUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      setLoading(false);
      
      // Force refresh subscription status when account page loads
      if (session?.user) {
        console.log('🔄 Account page: Forcing subscription refresh');
        await refreshSubscription(true);
      }
    };

    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        if (event === 'SIGNED_IN') {
          setShowAuthModal(false);
        }
      }
    );

    // Load auto-generation preference
    const savedPreference = localStorage.getItem('autoGenerateHabits');
    if (savedPreference !== null) {
      setAutoGenerateHabits(JSON.parse(savedPreference));
    }

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      // Clear local storage first to prevent session issues
      localStorage.clear();
      
      const { error } = await supabase.auth.signOut({ 
        scope: 'global' // This ensures all sessions are cleared
      });
      if (error) {
        console.error('Sign out error:', error);
        toast({
          title: "Sign out failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        // Reset local state
        setUser(null);
        setAutoGenerateHabits(true);
        
        toast({
          title: "Signed out successfully",
          description: "You have been signed out of your account",
        });
        
        // Force a page reload to clear any cached state
        window.location.reload();
      }
    } catch (error) {
      console.error('Unexpected sign out error:', error);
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
    if (permission === 'granted') {
      // Show platform-specific disable instructions
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isAndroid = /Android/.test(navigator.userAgent);
      
      let instructions = "Go to your device settings to disable notifications.";
      if (isIOS) {
        instructions = "Go to Settings > Notifications > Inverso and turn off notifications.";
      } else if (isAndroid) {
        instructions = "Go to Settings > Apps > Inverso > Notifications and turn them off.";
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
    localStorage.setItem('autoGenerateHabits', JSON.stringify(enabled));
    toast({
      title: enabled ? "Auto-generation enabled" : "Auto-generation disabled",
      description: enabled 
        ? "Habits will be automatically generated from your success actions." 
        : "You'll need to create habits manually.",
    });
  };

  const handleManageSubscription = () => {
    if (!isSubscribed) {
      setShowPaywall(true);
    } else {
      setShowSubscriptionManager(true);
    }
  };

  const handlePaywallClose = () => {
    setShowPaywall(false);
  };

  const handlePaywallUpgrade = async () => {
    setShowPaywall(false);
    // Refresh subscription after native purchase processing
    setTimeout(() => {
      refreshSubscription();
    }, 2000);
  };

  const handleRestorePurchases = async () => {
    setLoading(true);
    try {
      const { nativePurchaseService } = await import('@/services/nativePurchaseService');
      await nativePurchaseService.initialize();
      const hasActivePurchase = await nativePurchaseService.restorePurchases();
      
      if (hasActivePurchase) {
        toast({
          title: "Purchases restored!",
          description: "Your subscription has been restored successfully.",
        });
        // Force refresh subscription status
        await refreshSubscription(true);
      } else {
        toast({
          title: "No purchases found",
          description: "No active subscriptions were found to restore. If you believe this is an error, please contact support.",
          duration: 6000,
        });
      }
    } catch (error: any) {
      console.error('Restore purchases error:', error);
      toast({
        title: "Restore failed",
        description: "Failed to restore purchases. Please check your internet connection and try again.",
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

  return (
    <div className="w-full space-y-4 sm:space-y-6">
      <div className="text-center mb-4 sm:mb-8">
        <h1 className="text-xl sm:text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">
          Account Settings
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">Manage your preferences and account</p>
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
                    Hi, {user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'}!
                  </CardTitle>
                  <p className="text-muted-foreground text-xs sm:text-sm truncate">{user.email}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {isSubscribed ? (
                    <div className="flex items-center gap-1 bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-900/30 dark:to-yellow-900/30 px-2 py-1 rounded-full">
                      <Crown className="w-3 h-3 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                      <span className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">Premium</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 bg-muted px-2 py-1 rounded-full">
                      <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground whitespace-nowrap">Free</span>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-6">
              {/* Subscription Management */}
              <div className="p-3 sm:p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Label className="text-sm sm:text-base font-medium text-blue-800 dark:text-blue-200 block">
                          {!isSubscribed ? 'Upgrade to Premium' : 'Premium Subscription'}
                        </Label>
                        <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-300 mt-1">
                          {!isSubscribed 
                            ? 'Unlock unlimited habits and advanced features' 
                            : 'You have access to all premium features'}
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={handleManageSubscription}
                      size="sm"
                      className={`flex-shrink-0 ${!isSubscribed
                        ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      }`}
                    >
                      {!isSubscribed ? "Upgrade" : "Manage"}
                    </Button>
                  </div>
                  
                  {/* Restore Purchases - Always Visible for App Store Compliance */}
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

              {/* Theme Toggle */}
              <div className="flex items-center justify-between h-auto min-h-fit">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {theme === 'dark' ? <Moon className="w-5 h-5 text-muted-foreground flex-shrink-0" /> : <Sun className="w-5 h-5 text-muted-foreground flex-shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <Label className="text-base font-medium text-foreground">Dark Mode</Label>
                    <p className="text-sm text-muted-foreground">Toggle dark theme</p>
                  </div>
                </div>
                <Switch
                  checked={theme === 'dark'}
                  onCheckedChange={toggleTheme}
                  className="flex-shrink-0"
                />
              </div>

              {/* Notifications Toggle - Always show on mobile */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {permission === 'granted' ? <Bell className="w-5 h-5 text-muted-foreground flex-shrink-0" /> : <BellOff className="w-5 h-5 text-muted-foreground flex-shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <Label className="text-sm sm:text-base font-medium text-foreground block">Push Notifications</Label>
                     <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                        {permission === 'granted' ? 'Enabled - Get habit reminders' : 'Get reminders for your habits'}
                     </p>
                  </div>
                </div>
                <Button
                  variant={permission === 'granted' ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={handleNotificationToggle}
                  className="flex-shrink-0"
                >
                  {permission === 'granted' ? 'Disable' : 'Enable'}
                </Button>
              </div>

              {/* Auto-generate Habits Toggle - TEMPORARILY HIDDEN */}
              {false && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {autoGenerateHabits ? <Bot className="w-5 h-5 text-muted-foreground flex-shrink-0" /> : <BotOff className="w-5 h-5 text-muted-foreground flex-shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <Label className="text-sm sm:text-base font-medium text-foreground block">Auto-generate Habits</Label>
                      <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                        Automatically create habits from your success actions
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={autoGenerateHabits}
                    onCheckedChange={handleAutoGenerateToggle}
                    className="flex-shrink-0"
                  />
                </div>
              )}

              {/* Support Section */}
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

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                {/* Account Deletion Section */}
                <div className="p-3 sm:p-4 bg-muted/30 rounded-xl border border-muted mb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <User className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Label className="text-sm sm:text-base font-medium text-foreground block">
                          Delete Account
                        </Label>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                          Permanently remove your account and all associated data
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={() => window.open('https://www.notion.so/Request-Account-Data-Deletion-Inverso-24fb622ddbf680499f62db59d9c1a7ba', '_blank')}
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-foreground flex-shrink-0"
                    >
                      Delete Account
                    </Button>
                  </div>
                </div>
                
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
                </div>
                <Button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  variant="outline"
                  className="w-full flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <LogOut size={16} />
                  {signingOut ? 'Signing out...' : 'Sign Out'}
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

      {/* Only render PaywallModal if no other modals are showing */}
      {showPaywall && !showAuthModal && !showSubscriptionManager && !showContactSupport && (
        <PaywallModal
          isOpen={showPaywall}
          onClose={handlePaywallClose}
          onUpgrade={handlePaywallUpgrade}
        />
      )}

      {/* Only render AuthModal if no other modals are showing */}
      {showAuthModal && !showPaywall && !showSubscriptionManager && !showContactSupport && (
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => setShowAuthModal(false)}
        />
      )}

      {/* Only render SubscriptionManager if no other modals are showing */}
      {showSubscriptionManager && !showPaywall && !showAuthModal && !showContactSupport && (
        <SubscriptionManager
          isOpen={showSubscriptionManager}
          onClose={() => setShowSubscriptionManager(false)}
        />
      )}

      {/* Only render ContactSupportModal if no other modals are showing */}
      {showContactSupport && !showPaywall && !showAuthModal && !showSubscriptionManager && !showPrivacyPolicy && !showTermsOfService && (
        <ContactSupportModal
          isOpen={showContactSupport}
          onClose={() => setShowContactSupport(false)}
        />
      )}

      {/* Privacy Policy Modal */}
      {showPrivacyPolicy && (
        <PrivacyPolicyModal
          isOpen={showPrivacyPolicy}
          onClose={() => setShowPrivacyPolicy(false)}
        />
      )}

      {/* Terms of Service Modal */}
      {showTermsOfService && (
        <TermsOfServiceModal
          isOpen={showTermsOfService}
          onClose={() => setShowTermsOfService(false)}
        />
      )}
    </div>
  );
};

export default Account;
