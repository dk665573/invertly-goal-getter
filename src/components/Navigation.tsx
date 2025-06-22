
import React from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Target,
  History,
  CheckSquare,
  User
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
      icon: Target,
      badge: null,
      gradient: 'from-blue-500 to-blue-600'
    },
    {
      id: 'history' as const,
      label: 'History',
      icon: History,
      badge: goalCount > 0 ? goalCount : null,
      gradient: 'from-purple-500 to-purple-600'
    },
    {
      id: 'habits' as const,
      label: 'Habits',
      icon: CheckSquare,
      badge: habitCount > 0 ? habitCount : null,
      gradient: 'from-green-500 to-green-600'
    },
    {
      id: 'account' as const,
      label: 'Account',
      icon: User,
      badge: null,
      gradient: 'from-gray-500 to-gray-600'
    }
  ];

  return (
    <nav className="bg-white/90 backdrop-blur-md border border-gray-200/50 rounded-2xl p-1.5 shadow-lg">
      <div className="flex gap-1">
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
                relative rounded-xl px-4 py-2.5 transition-all duration-300 ease-out
                ${isActive 
                  ? `bg-gradient-to-r ${item.gradient} text-white shadow-md transform scale-[1.02]` 
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100/70'
                }
              `}
            >
              <Icon size={16} className="mr-2" />
              <span className="font-medium text-sm">{item.label}</span>
              {item.badge && (
                <Badge 
                  variant="secondary" 
                  className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${
                    isActive ? 'bg-white/25 text-white' : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {item.badge}
                </Badge>
              )}
            </Button>
          );
        })}
      </div>
    </nav>
  );
};

export default Navigation;
