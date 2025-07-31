
import React from 'react';
import { Button } from "@/components/ui/button";
import { Target, History, Calendar, User } from 'lucide-react';

interface NavigationProps {
  currentView: 'goals' | 'history' | 'habits' | 'account';
  onViewChange: (view: 'goals' | 'history' | 'habits' | 'account') => void;
  goalCount: number;
  habitCount: number;
}

const Navigation = ({ currentView, onViewChange, goalCount, habitCount }: NavigationProps) => {
  const navItems = [
    { 
      id: 'goals' as const, 
      icon: Target, 
      label: 'Goals'
    },
    { 
      id: 'history' as const, 
      icon: History, 
      label: 'History'
    },
    { 
      id: 'habits' as const, 
      icon: Calendar, 
      label: 'Habits'
    },
    { 
      id: 'account' as const, 
      icon: User, 
      label: 'Account'
    },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur-lg border-t border-gray-200 dark:border-gray-700 px-2 py-1.5 z-50 safe-area-inset-bottom">
      <div className="flex justify-around items-center max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onViewChange(item.id)}
              className={`flex flex-col items-center gap-0.5 p-2 h-auto min-h-[44px] transition-all relative touch-manipulation ${
                isActive 
                  ? 'text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30 font-semibold' 
                  : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium'
              }`}
            >
              <Icon size={18} className="flex-shrink-0" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
