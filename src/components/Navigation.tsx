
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
              <Icon 
                size={18} 
                className="flex-shrink-0" 
                style={{
                  color: isActive ? '#ffffff' : '#666666',
                }}
              />
              <span 
                className="text-[10px] font-medium leading-none"
                style={{
                  color: isActive ? '#ffffff' : '#666666',
                  backgroundColor: isActive ? '#3b82f6' : 'transparent',
                  padding: isActive ? '2px 8px' : '0',
                  borderRadius: isActive ? '6px' : '0',
                  fontWeight: isActive ? '600' : '500',
                }}
              >
                {item.label}
              </span>
              {/* Debug indicator */}
              {isActive && (
                <div 
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-2px',
                    width: '8px',
                    height: '8px',
                    backgroundColor: '#ef4444',
                    borderRadius: '50%',
                  }}
                />
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default Navigation;
