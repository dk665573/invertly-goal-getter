import React from 'react';
import { Button } from "@/components/ui/button";
import { GoalSession } from '@/pages/Index';
import { ArrowLeft, Plus, Target, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';

interface GoalHistoryProps {
  history: GoalSession[];
  onBack: () => void;
  onAddAnother: () => void;
  onSelectGoal: (session: GoalSession) => void;
}

const GoalHistory = ({ history, onBack, onAddAnother, onSelectGoal }: GoalHistoryProps) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric'
    });
  };

  return (
    <div className="max-w-lg mx-auto px-5 py-8 pb-28 inverso-bg min-h-screen">
      <div className="inverso-ambient" />
      
      <div className="relative z-10 space-y-6">
        {/* Header */}
        <motion.div 
          className="flex items-center justify-between"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div>
            <h1 className="text-2xl font-light text-foreground mb-1">History</h1>
            <p className="text-sm text-muted-foreground">
              {history.length} goal{history.length !== 1 ? "s" : ""} tracked
            </p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="ghost" 
              onClick={onBack}
              size="sm"
              className="text-muted-foreground hover:text-foreground rounded-xl"
            >
              <ArrowLeft size={16} className="mr-1" />
              Back
            </Button>
          </div>
        </motion.div>

        {/* Empty State */}
        {history.length === 0 ? (
          <motion.div 
            className="inverso-glass rounded-3xl p-8 text-center inverso-glow"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <Target className="w-12 h-12 text-primary/60 mx-auto mb-4" />
            <h3 className="text-lg font-light text-foreground mb-2">No goals yet</h3>
            <p className="text-sm text-muted-foreground mb-6">Start your journey and transform obstacles into success</p>
            <Button 
              onClick={onAddAnother}
              className="bg-primary/90 hover:bg-primary text-primary-foreground rounded-2xl px-6 py-5 h-auto transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
            >
              <Plus size={16} className="mr-2" />
              Create Your First Goal
            </Button>
          </motion.div>
        ) : (
          <div className="space-y-4">
            {/* New Goal Button */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <Button 
                onClick={onAddAnother}
                className="w-full bg-primary/90 hover:bg-primary text-primary-foreground rounded-2xl py-5 h-auto transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))] mb-4"
              >
                <Plus size={16} className="mr-2" />
                New Goal
              </Button>
            </motion.div>

            {/* Goal Cards */}
            {history.map((session, index) => (
              <motion.div 
                key={index} 
                className="inverso-glass rounded-2xl overflow-hidden hover-lift cursor-pointer group"
                onClick={() => onSelectGoal(session)}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1, duration: 0.4 }}
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-medium text-foreground group-hover:text-primary transition-colors leading-tight mb-2">
                        {session.goal}
                      </h3>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        <span className="text-xs">{formatDate(session.date)}</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="bg-primary/10 hover:bg-primary/20 text-primary rounded-xl px-3 py-2 text-xs flex-shrink-0 border-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectGoal(session);
                      }}
                    >
                      <Target size={12} className="mr-1" />
                      Habits
                    </Button>
                  </div>

                  {/* Failures */}
                  <div className="mb-3">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                      Obstacles ({session.failures.length})
                    </p>
                    <div className="space-y-1.5">
                      {session.failures.slice(0, 2).map((failure, failIndex) => (
                        <div key={failIndex} className="text-xs text-foreground/70 bg-muted/30 px-3 py-2 rounded-lg leading-relaxed truncate">
                          {failure}
                        </div>
                      ))}
                      {session.failures.length > 2 && (
                        <p className="text-xs text-muted-foreground pl-3">
                          +{session.failures.length - 2} more
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Successes */}
                  <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                      Strategies ({session.successes.length})
                    </p>
                    <div className="space-y-1.5">
                      {session.successes.slice(0, 2).map((success, successIndex) => (
                        <div key={successIndex} className="text-xs text-foreground/80 bg-primary/5 px-3 py-2 rounded-lg leading-relaxed truncate">
                          {success}
                        </div>
                      ))}
                      {session.successes.length > 2 && (
                        <p className="text-xs text-muted-foreground pl-3">
                          +{session.successes.length - 2} more
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GoalHistory;
