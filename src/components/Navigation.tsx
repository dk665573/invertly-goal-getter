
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
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-gray-200/70 p-4 z-50">
      <div className="max-w-md mx-auto">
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
                  relative flex flex-col items-center gap-1 px-3 py-2 h-auto min-w-[60px]
                  transition-all duration-200 ease-out rounded-xl
                  ${isActive 
                    ? `text-${item.color}-600 bg-${item.color}-50` 
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }
                `}
              >
                <div className="relative">
                  <Icon size={20} className={isActive ? 'scale-110' : ''} />
                  {item.badge && (
                    <Badge 
                      variant="secondary" 
                      className={`absolute -top-2 -right-2 text-xs px-1.5 py-0.5 rounded-full min-w-[18px] h-[18px] flex items-center justify-center ${
                        isActive 
                          ? `bg-${item.color}-500 text-white` 
                          : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {item.badge}
                    </Badge>
                  )}
                </div>
                <span className={`text-xs font-medium ${isActive ? 'font-semibold' : ''}`}>
                  {item.label}
                </span>
              </Button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
