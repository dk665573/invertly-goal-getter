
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Header Card */}
        <Card className="bg-white/80 backdrop-blur-xl border-0 shadow-xl rounded-3xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-100/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                    Goal History
                  </CardTitle>
                  <p className="text-gray-600 mt-1">
                    {history.length} goal{history.length !== 1 ? 's' : ''} inverted using Munger's method
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  onClick={onBack}
                  className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-6 py-2 shadow-lg"
                >
                  <ArrowLeft size={16} className="mr-2" />
                  Back
                </Button>
                <Button 
                  onClick={onAddAnother}
                  className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-full px-6 py-2 shadow-lg"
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
          <Card className="bg-white/80 backdrop-blur-xl border-0 shadow-xl rounded-3xl">
            <CardContent className="text-center py-16">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Target className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">No goals yet</h3>
              <p className="text-gray-600 mb-6">Start your inversion journey and transform failures into success!</p>
              <Button 
                onClick={onAddAnother}
                className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-full px-8 py-3 shadow-lg"
              >
                <Plus size={18} className="mr-2" />
                Create Your First Goal
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {history.map((session, index) => (
              <Card key={index} className="bg-white/80 backdrop-blur-xl border-0 shadow-lg rounded-3xl hover:shadow-xl transition-all cursor-pointer group overflow-hidden"
                    onClick={() => onSelectGoal(session)}>
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start">
                    <div className="flex items-start gap-4 flex-1">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                        <Target className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-lg font-semibold text-gray-800 group-hover:text-blue-600 transition-colors leading-tight">
                          {session.goal}
                        </CardTitle>
                        <div className="flex items-center gap-2 mt-2">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-500">
                            {formatDate(session.date)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-full px-4 py-2 text-sm opacity-0 group-hover:opacity-100 transition-all"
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
                <CardContent className="space-y-6">
                  {/* Failures */}
                  <div>
                    <h4 className="font-semibold text-red-700 mb-3 text-sm flex items-center gap-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      Identified Failures
                    </h4>
                    <div className="space-y-2">
                      {session.failures.slice(0, 3).map((failure, failIndex) => (
                        <div key={failIndex} className="text-sm text-gray-700 bg-red-50/80 px-4 py-3 rounded-xl border border-red-100">
                          {failure}
                        </div>
                      ))}
                      {session.failures.length > 3 && (
                        <div className="text-xs text-gray-500 px-4">
                          +{session.failures.length - 3} more failures
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Successes */}
                  <div>
                    <h4 className="font-semibold text-green-700 mb-3 text-sm flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      Success Plan
                    </h4>
                    <div className="space-y-2">
                      {session.successes.slice(0, 3).map((success, successIndex) => (
                        <div key={successIndex} className="text-sm text-gray-700 bg-green-50/80 px-4 py-3 rounded-xl border border-green-100">
                          {success}
                        </div>
                      ))}
                      {session.successes.length > 3 && (
                        <div className="text-xs text-gray-500 px-4">
                          +{session.successes.length - 3} more success actions
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    <p className="text-xs text-gray-500 text-center">
                      Click to generate personalized habits from this goal
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GoalHistory;
