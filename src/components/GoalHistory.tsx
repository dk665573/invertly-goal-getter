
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Goal History</h1>
          <p className="text-gray-600 mt-1 text-sm">
            {history.length} goal{history.length !== 1 ? 's' : ''} inverted using Munger's method
          </p>
        </div>
        <div className="flex gap-3">
          <Button 
            variant="outline" 
            onClick={onBack}
            className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-4 py-2"
          >
            <ArrowLeft size={16} className="mr-2" />
            Back
          </Button>
          <Button 
            onClick={onAddAnother}
            className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-4 py-2 shadow-lg"
          >
            <Plus size={16} className="mr-2" />
            Add Goal
          </Button>
        </div>
      </div>

      {/* History List */}
      {history.length === 0 ? (
        <Card className="text-center py-12 bg-white/80 backdrop-blur-sm border-0 shadow-xl rounded-3xl">
          <CardContent>
            <p className="text-gray-500 mb-4">No goals yet. Start your inversion journey!</p>
            <Button 
              onClick={onAddAnother}
              className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-6 py-3 shadow-lg"
            >
              <Plus size={16} className="mr-2" />
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {history.map((session, index) => (
            <Card key={index} className="bg-white/80 backdrop-blur-sm border-0 shadow-lg rounded-3xl hover:shadow-xl transition-all cursor-pointer group"
                  onClick={() => onSelectGoal(session)}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg text-gray-800 font-semibold group-hover:text-blue-600 transition-colors">
                    {session.goal}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-3 py-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectGoal(session);
                      }}
                    >
                      <Target size={14} className="mr-1" />
                      Generate Habits
                    </Button>
                    <span className="text-xs text-gray-500 bg-gray-100/80 px-3 py-1 rounded-full">
                      {formatDate(session.date)}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Failures */}
                <div>
                  <h4 className="font-medium text-red-700 mb-3 text-sm">Identified Failures:</h4>
                  <div className="space-y-2">
                    {session.failures.map((failure, failIndex) => (
                      <div key={failIndex} className="text-sm text-gray-700 bg-red-50/80 px-3 py-2 rounded-xl border border-red-100">
                        {failIndex + 1}. {failure}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Successes */}
                <div>
                  <h4 className="font-medium text-green-700 mb-3 text-sm">Success Plan:</h4>
                  <div className="space-y-2">
                    {session.successes.map((success, successIndex) => (
                      <div key={successIndex} className="text-sm text-gray-700 bg-green-50/80 px-3 py-2 rounded-xl border border-green-100">
                        {successIndex + 1}. {success}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100">
                  <p className="text-xs text-gray-500 text-center">
                    Click to generate habits from this goal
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
