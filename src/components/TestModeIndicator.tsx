import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { TestTube, Info, ChevronDown } from 'lucide-react';
import { getTestModeConfig, getTestModeInstructions, logTestModeStatus } from '@/services/testModeConfig';

const TestModeIndicator = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const config = getTestModeConfig();
  const instructions = getTestModeInstructions();

  React.useEffect(() => {
    // Log test mode status on component mount
    logTestModeStatus();
  }, []);

  if (!config.isTestMode) {
    return null; // Don't show in production
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
          >
            <TestTube className="w-4 h-4 mr-2" />
            Test Mode: {config.platform}
            <ChevronDown className={`w-4 h-4 ml-2 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </Button>
        </CollapsibleTrigger>
        
        <CollapsibleContent className="mt-2">
          <Card className="w-80 bg-amber-50 border-amber-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2 text-amber-800">
                <Info className="w-4 h-4" />
                {instructions?.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-2">
                <div className="flex gap-2 mb-3">
                  <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                    {config.paymentProvider}
                  </Badge>
                  <Badge variant="outline" className="border-amber-300 text-amber-700">
                    {config.platform}
                  </Badge>
                </div>
                
                <div className="space-y-1">
                  {instructions?.steps.map((step, index) => (
                    <p key={index} className="text-xs text-amber-700">
                      {step}
                    </p>
                  ))}
                </div>
                
                <Button
                  onClick={logTestModeStatus}
                  size="sm"
                  variant="outline"
                  className="w-full mt-3 border-amber-300 text-amber-700 hover:bg-amber-100"
                >
                  Log Details to Console
                </Button>
              </div>
            </CardContent>
          </Card>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};

export default TestModeIndicator;