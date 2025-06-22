
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { User, Bell, Settings as SettingsIcon, Shield, LogOut, Moon, Sun } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from '@tanstack/react-query';
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/contexts/ThemeContext";
import { useNotifications } from "@/hooks/useNotifications";

const Account = () => {
  const { toast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const { isSupported, permission, requestPermission } = useNotifications();
  
  const { data: user } = useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      return user;
    }
  });

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Sign out error:', error);
        toast({
          title: "Error signing out",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Signed out successfully",
          description: "You have been signed out of your account.",
        });
        // Force a page reload to ensure all state is cleared
        window.location.reload();
      }
    } catch (error) {
      console.error('Unexpected error during sign out:', error);
      toast({
        title: "Error signing out",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      await requestPermission();
    }
  };

  const getUserDisplayName = () => {
    if (!user) return '';
    
    // Try to get name from user metadata first (from third-party auth)
    const fullName = user.user_metadata?.full_name || user.user_metadata?.name;
    if (fullName) return fullName;
    
    // Fall back to email username
    return user.email?.split('@')[0] || '';
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-800 dark:to-slate-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700">
        <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-200 mb-2">⚙️ Account Settings</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Manage your profile, notifications, and app preferences.
        </p>
      </div>

      <div className="grid gap-6">
        <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-600">
            <CardTitle className="flex items-center gap-2 text-lg">
              <User size={20} className="text-blue-500" />
              Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {user ? (
              <div className="text-center py-4">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-full mx-auto mb-4 flex items-center justify-center">
                  <User size={32} className="text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
                  Hi, {getUserDisplayName()}!
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{user.email}</p>
                <Button 
                  onClick={handleSignOut}
                  variant="outline" 
                  className="rounded-2xl"
                >
                  <LogOut size={16} className="mr-2" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-full mx-auto mb-4 flex items-center justify-center">
                  <User size={32} className="text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">Welcome to Invertly!</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  Sign in to save your goals and track your habits.
                </p>
                <Button variant="outline" className="rounded-2xl">
                  Sign In
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-600">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell size={20} className="text-green-500" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-900/20 rounded-2xl border border-green-100 dark:border-green-800">
                <div>
                  <h4 className="font-medium text-gray-800 dark:text-gray-200">Habit Reminders</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Get notified when it's time to complete your habits</p>
                  {!isSupported && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">Not supported in this browser</p>
                  )}
                </div>
                <Switch
                  checked={permission === 'granted'}
                  onCheckedChange={handleNotificationToggle}
                  disabled={!isSupported}
                />
              </div>
              
              <div className="flex items-center justify-between p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800">
                <div>
                  <h4 className="font-medium text-gray-800 dark:text-gray-200">Goal Progress</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Weekly summaries of your goal achievements</p>
                </div>
                <Switch checked={true} disabled />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-600">
            <CardTitle className="flex items-center gap-2 text-lg">
              <SettingsIcon size={20} className="text-purple-500" />
              App Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-purple-50 dark:bg-purple-900/20 rounded-2xl border border-purple-100 dark:border-purple-800">
                <div className="flex items-center gap-3">
                  {theme === 'dark' ? <Moon size={20} className="text-purple-600" /> : <Sun size={20} className="text-purple-600" />}
                  <div>
                    <h4 className="font-medium text-gray-800 dark:text-gray-200">Dark Mode</h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Switch to dark theme</p>
                  </div>
                </div>
                <Switch
                  checked={theme === 'dark'}
                  onCheckedChange={toggleTheme}
                />
              </div>
              
              <div className="flex items-center justify-between p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800">
                <div>
                  <h4 className="font-medium text-gray-800 dark:text-gray-200">Auto-generate Habits</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Automatically create habits from success actions</p>
                </div>
                <Switch checked={true} disabled />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-600">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield size={20} className="text-red-500" />
              Data & Privacy
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              <Button variant="outline" className="w-full justify-start rounded-2xl">
                Export My Data
              </Button>
              <Button variant="outline" className="w-full justify-start rounded-2xl">
                Privacy Policy
              </Button>
              <Button variant="outline" className="w-full justify-start rounded-2xl text-red-600 border-red-200 hover:bg-red-50 dark:hover:bg-red-900/20">
                Delete Account
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Account;
