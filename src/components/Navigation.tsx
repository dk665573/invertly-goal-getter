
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
      label: 'Goals',
      number: '1'
    },
    { 
      id: 'history' as const, 
      icon: History, 
      label: 'History',
      number: '2'
    },
    { 
      id: 'habits' as const, 
      icon: Calendar, 
      label: 'Habits',
      number: '3'
    },
    { 
      id: 'account' as const, 
      icon: User, 
      label: 'Account',
      number: '4'
    },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-background border-t border-border px-2 py-1.5 z-50 safe-area-inset-bottom">
      <div className="flex justify-around items-center max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          
          // Debug logging for the issue
          if (item.id === 'goals') {
            console.log(`[Navigation Debug] Goals item:`, {
              itemId: item.id,
              currentView: currentView,
              isActive: isActive,
              comparison: `"${currentView}" === "${item.id}"`
            });
          }
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onViewChange(item.id)}
              className="flex flex-col items-center gap-0.5 p-2 h-auto min-h-[44px] transition-all relative touch-manipulation"
            >
              {/* Show the number instead of icon */}
              <div 
                className="w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold"
                style={{
                  backgroundColor: isActive ? 'hsl(var(--primary))' : 'transparent',
                  color: isActive ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))',
                  border: isActive ? 'none' : '1px solid hsl(var(--border))',
                }}
              >
                {item.number}
              </div>
              <span 
                className="text-[10px] font-medium leading-none"
                style={{
                  color: isActive ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))',
                }}
              >
                {item.label}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
