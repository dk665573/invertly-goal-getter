import React from 'react';
import { Button } from "@/components/ui/button";
import { Target, History, Calendar, User } from 'lucide-react';
import { motion } from 'framer-motion';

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
    <div className="fixed bottom-0 left-0 right-0 bg-card/80 backdrop-blur-xl border-t border-border/50 px-2 py-2 z-50 safe-area-inset-bottom">
      <div className="flex justify-around items-center max-w-md md:max-w-none mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onViewChange(item.id)}
              className={`relative flex flex-col items-center gap-1 p-3 md:px-4 md:py-3 h-auto min-h-[52px] transition-all duration-300 rounded-xl touch-manipulation ${
                isActive 
                  ? 'text-primary' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute inset-0 bg-primary/10 rounded-xl"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                />
              )}
              <Icon size={20} className="relative z-10 flex-shrink-0" />
              <span className="relative z-10 text-[10px] font-medium tracking-wide">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
