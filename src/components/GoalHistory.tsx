
import React from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GoalSession } from '@/pages/Index';
import { ArrowLeft, Plus, Target } from 'lucide-react';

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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Goal History
            </h1>
            <p className="text-gray-600 mt-2">
              {history.length} goal{history.length !== 1 ? 's' : ''} inverted using Munger's method
            </p>
          </div>
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={onBack}
              className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-2xl px-6 py-3 shadow-lg"
            >
              <ArrowLeft size={16} className="mr-2" />
              Back
            </Button>
            <Button 
              onClick={onAddAnother}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-2xl px-6 py-3 shadow-lg"
            >
              <Plus size={16} className="mr-2" />
              Add Goal
            </Button>
          </div>
        </div>

        {/* History List */}
        {history.length === 0 ? (
          <Card className="text-center py-16 bg-white/80 backdrop-blur-sm border-0 shadow-2xl rounded-3xl">
            <CardContent>
              <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-purple-200 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <div className="text-2xl">🎯</div>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-3">No goals yet</h3>
              <p className="text-gray-600 mb-6">Start your inversion journey and create your first goal!</p>
              <Button 
                onClick={onAddAnother}
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-2xl px-8 py-3 shadow-lg"
              >
                <Plus size={16} className="mr-2" />
                Create Your First Goal
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {history.map((session, index) => (
              <Card key={index} className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl hover:shadow-2xl transition-all duration-300 cursor-pointer group overflow-hidden"
                    onClick={() => onSelectGoal(session)}>
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                <CardHeader className="pb-4 relative">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-xl text-gray-800 font-bold group-hover:text-blue-600 transition-colors line-clamp-2">
                      {session.goal}
                    </CardTitle>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <Button
                        size="sm"
                        className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-full px-4 py-2 text-sm opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-1 group-hover:translate-y-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectGoal(session);
                        }}
                      >
                        <Target size={14} className="mr-1" />
                        Generate Habits
                      </Button>
                      <span className="text-xs text-gray-500 bg-gray-100/80 px-3 py-1.5 rounded-full font-medium">
                        {formatDate(session.date)}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-6 relative">
                  {/* Failures */}
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                      <h4 className="font-semibold text-red-700 text-sm">Identified Failures</h4>
                    </div>
                    <div className="grid gap-3">
                      {session.failures.slice(0, 3).map((failure, failIndex) => (
                        <div key={failIndex} className="text-sm text-gray-700 bg-red-50/80 px-4 py-3 rounded-xl border border-red-100/50">
                          {failure}
                        </div>
                      ))}
                      {session.failures.length > 3 && (
                        <div className="text-xs text-gray-500 italic px-4">
                          +{session.failures.length - 3} more failures
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Successes */}
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                      <h4 className="font-semibold text-green-700 text-sm">Success Actions</h4>
                    </div>
                    <div className="grid gap-3">
                      {session.successes.slice(0, 3).map((success, successIndex) => (
                        <div key={successIndex} className="text-sm text-gray-700 bg-green-50/80 px-4 py-3 rounded-xl border border-green-100/50">
                          {success}
                        </div>
                      ))}
                      {session.successes.length > 3 && (
                        <div className="text-xs text-gray-500 italic px-4">
                          +{session.successes.length - 3} more success actions
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-gray-100/50">
                    <p className="text-xs text-center text-gray-500 font-medium">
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
