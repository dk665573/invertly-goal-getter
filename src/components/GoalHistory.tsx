
import React from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GoalSession } from '@/pages/Index';
import { ArrowUp, Plus } from 'lucide-react';

interface GoalHistoryProps {
  history: GoalSession[];
  onBack: () => void;
  onAddAnother: () => void;
}

const GoalHistory = ({ history, onBack, onAddAnother }: GoalHistoryProps) => {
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
          <h1 className="text-3xl font-bold text-gray-900">Goal History</h1>
          <p className="text-gray-600 mt-1">
            {history.length} goal{history.length !== 1 ? 's' : ''} inverted using Munger's method
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack}>
            <ArrowUp size={16} className="mr-2" />
            Back
          </Button>
          <Button onClick={onAddAnother}>
            <Plus size={16} className="mr-2" />
            Add Goal
          </Button>
        </div>
      </div>

      {/* History List */}
      {history.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <p className="text-gray-500 mb-4">No goals yet. Start your inversion journey!</p>
            <Button onClick={onAddAnother}>
              <Plus size={16} className="mr-2" />
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {history.map((session, index) => (
            <Card key={index} className="shadow-md hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg text-blue-900">
                    {session.goal}
                  </CardTitle>
                  <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                    {formatDate(session.date)}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Failures */}
                <div>
                  <h4 className="font-medium text-red-700 mb-2 text-sm">Identified Failures:</h4>
                  <div className="grid gap-1">
                    {session.failures.map((failure, failIndex) => (
                      <div key={failIndex} className="text-sm text-gray-700 bg-red-50 px-3 py-1 rounded">
                        {failIndex + 1}. {failure}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Successes */}
                <div>
                  <h4 className="font-medium text-green-700 mb-2 text-sm">Success Plan:</h4>
                  <div className="grid gap-1">
                    {session.successes.map((success, successIndex) => (
                      <div key={successIndex} className="text-sm text-gray-700 bg-green-50 px-3 py-1 rounded">
                        {successIndex + 1}. {success}
                      </div>
                    ))}
                  </div>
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
