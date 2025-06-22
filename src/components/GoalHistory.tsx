
import React from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GoalSession } from '@/pages/Index';
import { ArrowLeft, Plus, Target, Calendar, TrendingUp } from 'lucide-react';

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
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto px-4 py-4 pb-24">
      {/* Header Card */}
      <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-xl shadow-md">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-b border-gray-100/50 dark:border-gray-700/50 pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg font-bold text-gray-800 dark:text-gray-100">
                  Goal History
                </CardTitle>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {history.length} goal{history.length !== 1 ? 's' : ''} inverted using Munger's method
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={onBack}
                size="sm"
                className="bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-white/90 dark:hover:bg-gray-700/90 rounded-lg px-3 py-2 text-sm"
              >
                <ArrowLeft size={14} className="mr-1" />
                Back
              </Button>
              <Button 
                onClick={onAddAnother}
                size="sm"
                className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-lg px-3 py-2 text-sm"
              >
                <Plus size={14} className="mr-1" />
                New Goal
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* History List */}
      {history.length === 0 ? (
        <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-xl shadow-md">
          <CardContent className="text-center py-12">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/30 dark:to-indigo-900/30 rounded-xl flex items-center justify-center mx-auto mb-4">
              <Target className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">No goals yet</h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">Start your inversion journey and transform obstacles into success!</p>
            <Button 
              onClick={onAddAnother}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-lg px-4 py-2 text-sm"
            >
              <Plus size={16} className="mr-2" />
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {history.map((session, index) => (
            <Card key={index} className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer group"
                  onClick={() => onSelectGoal(session)}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/30 dark:to-indigo-900/30 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                      <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base font-semibold text-gray-800 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-tight break-words">
                        {session.goal}
                      </CardTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <Calendar className="w-3 h-3 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDate(session.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-lg px-3 py-1.5 text-xs opacity-0 group-hover:opacity-100 transition-all flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGoal(session);
                    }}
                  >
                    <Target size={12} className="mr-1" />
                    Generate Habits
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {/* Ways to Fail */}
                <div>
                  <h4 className="font-medium text-amber-700 dark:text-amber-300 mb-2 text-sm flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 dark:bg-amber-400 rounded-full flex-shrink-0"></div>
                    Ways to Fail
                  </h4>
                  <div className="space-y-1.5">
                    {session.failures.slice(0, 2).map((failure, failIndex) => (
                      <div key={failIndex} className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-900/20 px-3 py-2 rounded-lg border border-amber-100 dark:border-amber-800 break-words leading-relaxed">
                        {failure}
                      </div>
                    ))}
                    {session.failures.length > 2 && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 px-3">
                        +{session.failures.length - 2} more ways to fail
                      </div>
                    )}
                  </div>
                </div>

                {/* Ways to Succeed */}
                <div>
                  <h4 className="font-medium text-green-700 dark:text-green-300 mb-2 text-sm flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-green-500 dark:bg-green-400 rounded-full flex-shrink-0"></div>
                    Ways to Succeed
                  </h4>
                  <div className="space-y-1.5">
                    {session.successes.slice(0, 2).map((success, successIndex) => (
                      <div key={successIndex} className="text-xs text-green-800 dark:text-green-200 bg-green-50/80 dark:bg-green-900/20 px-3 py-2 rounded-lg border border-green-100 dark:border-green-800 break-words leading-relaxed">
                        {success}
                      </div>
                    ))}
                    {session.successes.length > 2 && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 px-3">
                        +{session.successes.length - 2} more ways to succeed
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                  <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                    Click to generate personalized habits from this goal
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default GoalHistory;
