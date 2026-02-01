import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { GoalSession } from '@/pages/Index';
import { ArrowLeft, Plus, Target, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface GoalHistoryProps {
  history: GoalSession[];
  onBack: () => void;
  onAddAnother: () => void;
  onSelectGoal: (session: GoalSession) => void;
}

const GoalHistory = ({ history, onBack, onAddAnother, onSelectGoal }: GoalHistoryProps) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric'
    });
  };

  const toggleExpand = (index: number) => {
    setExpandedIndex(expandedIndex === index ? null : index);
  };

  return (
    <div className="max-w-lg md:max-w-none mx-auto px-5 md:px-8 py-8 pb-28 inverso-bg min-h-screen">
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
            {history.map((session, index) => {
              const isExpanded = expandedIndex === index;
              
              return (
                <motion.div 
                  key={index} 
                  className="inverso-glass rounded-2xl overflow-hidden"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.4 }}
                >
                  {/* Header - Always visible */}
                  <button
                    onClick={() => toggleExpand(index)}
                    className="w-full p-5 text-left group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-medium text-foreground group-hover:text-primary transition-colors leading-tight mb-2">
                          {session.goal}
                        </h3>
                        <div className="flex items-center gap-3 text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3 h-3" />
                            <span className="text-xs">{formatDate(session.date)}</span>
                          </div>
                          <span className="text-xs">·</span>
                          <span className="text-xs">{session.failures.length} obstacles</span>
                          <span className="text-xs">·</span>
                          <span className="text-xs">{session.successes.length} strategies</span>
                        </div>
                      </div>
                      <div className="flex-shrink-0 mt-1">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Expanded Content */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-5 space-y-4 border-t border-border/30 pt-4">
                          {/* Failures */}
                          <div>
                            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">
                              Obstacles
                            </p>
                            <div className="space-y-2">
                              {session.failures.map((failure, failIndex) => (
                                <div 
                                  key={failIndex} 
                                  className="text-sm text-foreground/80 bg-muted/30 px-4 py-3 rounded-xl leading-relaxed"
                                >
                                  {failure}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Successes */}
                          <div>
                            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">
                              Strategies
                            </p>
                            <div className="space-y-2">
                              {session.successes.map((success, successIndex) => (
                                <div 
                                  key={successIndex} 
                                  className="text-sm text-foreground/90 bg-primary/5 px-4 py-3 rounded-xl leading-relaxed"
                                >
                                  {success}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Generate Habits Button */}
                          <Button
                            onClick={() => onSelectGoal(session)}
                            className="w-full bg-primary/10 hover:bg-primary/20 text-primary rounded-xl py-4 h-auto border-0 transition-all duration-300"
                          >
                            <Target size={14} className="mr-2" />
                            Generate Habits from This Goal
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default GoalHistory;