
import React from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Calendar, 
  Settings, 
  User, 
  List,
  Plus,
  Target,
  CheckSquare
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
      color: 'bg-blue-500 hover:bg-blue-600'
    },
    {
      id: 'history' as const,
      label: 'History',
      icon: List,
      badge: goalCount > 0 ? goalCount : null,
      color: 'bg-purple-500 hover:bg-purple-600'
    },
    {
      id: 'habits' as const,
      label: 'Habits',
      icon: CheckSquare,
      badge: habitCount > 0 ? habitCount : null,
      color: 'bg-green-500 hover:bg-green-600'
    },
    {
      id: 'account' as const,
      label: 'Account',
      icon: User,
      badge: null,
      color: 'bg-gray-500 hover:bg-gray-600'
    }
  ];

  return (
    <div className="bg-white/80 backdrop-blur-sm border border-gray-200 rounded-3xl p-2 shadow-lg">
      <div className="flex justify-center gap-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          
          return (
            <Button
              key={item.id}
              variant={isActive ? "default" : "ghost"}
              size="sm"
              onClick={() => onViewChange(item.id)}
              className={`
                relative rounded-2xl px-6 py-3 transition-all duration-200
                ${isActive 
                  ? `${item.color} text-white shadow-lg transform scale-105` 
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                }
              `}
            >
              <Icon size={16} className="mr-2" />
              {item.label}
              {item.badge && (
                <Badge 
                  variant="secondary" 
                  className="ml-2 bg-white/20 text-white text-xs px-1.5 py-0.5 rounded-full"
                >
                  {item.badge}
                </Badge>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
