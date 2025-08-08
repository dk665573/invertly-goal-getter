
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
    <div className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-lg border-t border-border px-2 py-1.5 z-50 safe-area-inset-bottom">
      <div className="flex justify-around items-center max-w-md mx-auto">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          const number = index + 1;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onViewChange(item.id)}
              className={`flex flex-col items-center gap-0.5 p-2 h-auto min-h-[44px] transition-all relative touch-manipulation ${
                isActive 
                  ? 'text-accent-foreground bg-accent/80 dark:text-primary dark:bg-accent' 
                  : 'text-foreground hover:text-primary hover:bg-accent/50'
              }`}
            >
              <div className="relative">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                  isActive 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-muted text-muted-foreground border border-border'
                }`}>
                  {number}
                </div>
              </div>
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
