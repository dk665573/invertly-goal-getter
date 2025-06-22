
import React from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Target,
  History,
  CheckSquare,
  User,
  Home,
  BarChart3
} from 'lucide-react';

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
      label: 'Goals',
      icon: Home,
      badge: null,
      color: 'blue'
    },
    {
      id: 'habits' as const,
      label: 'Habits',
      icon: CheckSquare,
      badge: habitCount > 0 ? habitCount : null,
      color: 'green'
    },
    {
      id: 'history' as const,
      label: 'History',
      icon: BarChart3,
      badge: goalCount > 0 ? goalCount : null,
      color: 'purple'
    },
    {
      id: 'account' as const,
      label: 'Account',
      icon: User,
      badge: null,
      color: 'gray'
    }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl border-t border-gray-100/80 dark:border-gray-700/80 z-50">
      <div className="max-w-md mx-auto px-4 py-3">
        <div className="flex justify-between items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            
            return (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                onClick={() => onViewChange(item.id)}
                className={`
                  relative flex flex-col items-center gap-1.5 px-4 py-3 h-auto min-w-[70px]
                  transition-all duration-300 ease-out rounded-2xl group
                  ${isActive 
                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 shadow-sm' 
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }
                `}
              >
                <div className="relative">
                  <Icon 
                    size={22} 
                    className={`transition-all duration-200 ${
                      isActive ? 'scale-110' : 'group-hover:scale-105'
                    } ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-200'}`}
                  />
                  {item.badge && (
                    <Badge 
                      variant="secondary" 
                      className={`absolute -top-2 -right-2 text-xs px-1.5 py-0.5 rounded-full min-w-[20px] h-[20px] flex items-center justify-center border-2 border-white dark:border-gray-800 transition-all ${
                        isActive 
                          ? 'bg-blue-500 text-white dark:bg-blue-600 dark:text-white' 
                          : 'bg-gray-200 text-gray-700 dark:bg-gray-600 dark:text-gray-200'
                      }`}
                    >
                      {item.badge}
                    </Badge>
                  )}
                </div>
                <span className={`text-xs font-medium transition-all ${
                  isActive ? 'font-semibold text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'
                }`}>
                  {item.label}
                </span>
                {isActive && (
                  <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-blue-500 dark:bg-blue-400 rounded-full"></div>
                )}
              </Button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
