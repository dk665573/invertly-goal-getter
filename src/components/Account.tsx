
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { User, Bell, Settings as SettingsIcon, Shield } from 'lucide-react';

const Account = () => {
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-50 to-slate-50 p-6 rounded-3xl border border-gray-100">
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">⚙️ Account Settings</h2>
        <p className="text-sm text-gray-600">
          Manage your profile, notifications, and app preferences.
        </p>
      </div>

      <div className="grid gap-6">
        <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 border-b border-gray-100">
            <CardTitle className="flex items-center gap-2 text-lg">
              <User size={20} className="text-blue-500" />
              Profile Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-full mx-auto mb-4 flex items-center justify-center">
                <User size={32} className="text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Welcome to Invertly!</h3>
              <p className="text-sm text-gray-600 mb-4">
                Authentication will be implemented in a future version.
              </p>
              <Button variant="outline" className="rounded-2xl">
                Set Up Profile
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 border-b border-gray-100">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell size={20} className="text-green-500" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-2xl border border-green-100">
                <div>
                  <h4 className="font-medium text-gray-800">Habit Reminders</h4>
                  <p className="text-sm text-gray-600">Get notified when it's time to complete your habits</p>
                </div>
                <div className="bg-green-500 w-12 h-6 rounded-full flex items-center justify-end px-1">
                  <div className="bg-white w-4 h-4 rounded-full"></div>
                </div>
              </div>
              
              <div className="flex items-center justify-between p-4 bg-blue-50 rounded-2xl border border-blue-100">
                <div>
                  <h4 className="font-medium text-gray-800">Goal Progress</h4>
                  <p className="text-sm text-gray-600">Weekly summaries of your goal achievements</p>
                </div>
                <div className="bg-blue-500 w-12 h-6 rounded-full flex items-center justify-end px-1">
                  <div className="bg-white w-4 h-4 rounded-full"></div>
                </div>
              </div>

              <p className="text-xs text-gray-500 mt-4">
                Note: Push notifications will be implemented in a future version.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 border-b border-gray-100">
            <CardTitle className="flex items-center gap-2 text-lg">
              <SettingsIcon size={20} className="text-purple-500" />
              App Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-purple-50 rounded-2xl border border-purple-100">
                <div>
                  <h4 className="font-medium text-gray-800">Dark Mode</h4>
                  <p className="text-sm text-gray-600">Switch to dark theme</p>
                </div>
                <div className="bg-gray-300 w-12 h-6 rounded-full flex items-center px-1">
                  <div className="bg-white w-4 h-4 rounded-full"></div>
                </div>
              </div>
              
              <div className="flex items-center justify-between p-4 bg-amber-50 rounded-2xl border border-amber-100">
                <div>
                  <h4 className="font-medium text-gray-800">Auto-generate Habits</h4>
                  <p className="text-sm text-gray-600">Automatically create habits from success actions</p>
                </div>
                <div className="bg-amber-500 w-12 h-6 rounded-full flex items-center justify-end px-1">
                  <div className="bg-white w-4 h-4 rounded-full"></div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="bg-white/50 border-b border-gray-100">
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
              <Button variant="outline" className="w-full justify-start rounded-2xl text-red-600 border-red-200 hover:bg-red-50">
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
