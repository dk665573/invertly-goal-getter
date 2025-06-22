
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
    <div className="space-y-6 max-w-2xl mx-auto px-4 py-6 pb-24">
      {/* Header Card */}
      <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-b border-gray-100/50 dark:border-gray-700/50">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-gray-100">
                  Goal History
                </CardTitle>
                <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 mt-1">
                  {history.length} goal{history.length !== 1 ? 's' : ''} inverted using Munger's method
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button 
                variant="outline" 
                onClick={onBack}
                className="bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-white/90 dark:hover:bg-gray-700/90 rounded-xl px-4 py-2"
              >
                <ArrowLeft size={16} className="mr-2" />
                Back
              </Button>
              <Button 
                onClick={onAddAnother}
                className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl px-4 py-2"
              >
                <Plus size={16} className="mr-2" />
                New Goal
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* History List */}
      {history.length === 0 ? (
        <Card className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg">
          <CardContent className="text-center py-16">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/30 dark:to-indigo-900/30 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Target className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="text-lg sm:text-xl font-semibold text-gray-800 dark:text-gray-100 mb-2">No goals yet</h3>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 mb-6">Start your inversion journey and transform obstacles into success!</p>
            <Button 
              onClick={onAddAnother}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl px-6 py-3"
            >
              <Plus size={18} className="mr-2" />
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {history.map((session, index) => (
            <Card key={index} className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg hover:shadow-xl transition-all cursor-pointer group"
                  onClick={() => onSelectGoal(session)}>
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/30 dark:to-indigo-900/30 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                      <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base sm:text-lg font-semibold text-gray-800 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-tight break-words">
                        {session.goal}
                      </CardTitle>
                      <div className="flex items-center gap-2 mt-2">
                        <Calendar className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                        <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                          {formatDate(session.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm opacity-0 group-hover:opacity-100 transition-all flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGoal(session);
                    }}
                  >
                    <Target size={14} className="mr-1" />
                    Generate Habits
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 sm:space-y-6">
                {/* Ways to Fail */}
                <div>
                  <h4 className="font-semibold text-amber-700 dark:text-amber-300 mb-3 text-sm flex items-center gap-2">
                    <div className="w-2 h-2 bg-amber-500 dark:bg-amber-400 rounded-full flex-shrink-0"></div>
                    Ways to Fail
                  </h4>
                  <div className="space-y-2">
                    {session.failures.slice(0, 3).map((failure, failIndex) => (
                      <div key={failIndex} className="text-xs sm:text-sm text-amber-800 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-900/30 px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-amber-100 dark:border-amber-800 break-words leading-relaxed">
                        {failure}
                      </div>
                    ))}
                    {session.failures.length > 3 && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 px-3 sm:px-4">
                        +{session.failures.length - 3} more ways to fail
                      </div>
                    )}
                  </div>
                </div>

                {/* Ways to Succeed */}
                <div>
                  <h4 className="font-semibold text-green-700 dark:text-green-300 mb-3 text-sm flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 dark:bg-green-400 rounded-full flex-shrink-0"></div>
                    Ways to Succeed
                  </h4>
                  <div className="space-y-2">
                    {session.successes.slice(0, 3).map((success, successIndex) => (
                      <div key={successIndex} className="text-xs sm:text-sm text-green-800 dark:text-green-200 bg-green-50/80 dark:bg-green-900/30 px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-green-100 dark:border-green-800 break-words leading-relaxed">
                        {success}
                      </div>
                    ))}
                    {session.successes.length > 3 && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 px-3 sm:px-4">
                        +{session.successes.length - 3} more ways to succeed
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
