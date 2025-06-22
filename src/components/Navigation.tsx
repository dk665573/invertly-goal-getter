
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
      count: 0 // Remove count display
    },
    { 
      id: 'history' as const, 
      icon: History, 
      label: 'History',
      count: 0 // Remove count display
    },
    { 
      id: 'habits' as const, 
      icon: Calendar, 
      label: 'Habits',
      count: 0 // Remove count display
    },
    { 
      id: 'account' as const, 
      icon: User, 
      label: 'Account',
      count: 0 // Remove count display
    },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur-lg border-t border-gray-200 dark:border-gray-700 px-4 py-2 z-50">
      <div className="flex justify-around items-center max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onViewChange(item.id)}
              className={`flex flex-col items-center gap-1 p-3 h-auto transition-all relative ${
                isActive 
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400'
              }`}
            >
              <Icon size={20} />
              <span className="text-xs font-medium">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
