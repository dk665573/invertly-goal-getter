import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown } from 'lucide-react';

interface TestItem {
  id: string;
  category: string;
  task: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  notes?: string;
}

const testingItems: TestItem[] = [
  // Configuration
  { id: '1.1', category: 'Configuration', task: 'RevenueCat API key added to code', priority: 'critical' },
  { id: '1.2', category: 'Configuration', task: 'Products created in RevenueCat dashboard', priority: 'critical' },
  { id: '1.3', category: 'Configuration', task: 'Pro entitlement configured', priority: 'critical' },
  { id: '1.4', category: 'Configuration', task: 'Webhook URL configured', priority: 'high' },
  { id: '1.5', category: 'Configuration', task: 'App Store Connect products linked', priority: 'critical' },
  
  // Product Discovery
  { id: '2.1', category: 'Product Discovery', task: 'Offerings load on TestFlight', priority: 'critical' },
  { id: '2.2', category: 'Product Discovery', task: 'Products display with correct pricing', priority: 'high' },
  { id: '2.3', category: 'Product Discovery', task: 'Error handling for no products', priority: 'medium' },
  
  // Purchase Flow
  { id: '3.1', category: 'Purchase Flow', task: 'Sandbox purchase completes successfully', priority: 'critical' },
  { id: '3.2', category: 'Purchase Flow', task: 'Purchase syncs to native_purchases table', priority: 'critical' },
  { id: '3.3', category: 'Purchase Flow', task: 'Webhook fires and processes', priority: 'high' },
  { id: '3.4', category: 'Purchase Flow', task: 'User immediately sees pro features', priority: 'high' },
  { id: '3.5', category: 'Purchase Flow', task: 'Purchase cancellation works', priority: 'medium' },
  
  // Restore Purchases
  { id: '4.1', category: 'Restore Purchases', task: 'Restore finds existing purchase', priority: 'critical' },
  { id: '4.2', category: 'Restore Purchases', task: 'Restore updates subscription status', priority: 'critical' },
  { id: '4.3', category: 'Restore Purchases', task: 'Restore on new device works', priority: 'high' },
  
  // Subscription Status
  { id: '5.1', category: 'Subscription Status', task: 'Status persists across app restarts', priority: 'critical' },
  { id: '5.2', category: 'Subscription Status', task: 'Expiration date displays correctly', priority: 'high' },
  { id: '5.3', category: 'Subscription Status', task: 'Grace period handled properly', priority: 'medium' },
  
  // Edge Cases
  { id: '6.1', category: 'Edge Cases', task: 'App works offline (cached status)', priority: 'high' },
  { id: '6.2', category: 'Edge Cases', task: 'Multiple rapid purchases handled', priority: 'low' },
  { id: '6.3', category: 'Edge Cases', task: 'Network timeout handled gracefully', priority: 'medium' },
  
  // Analytics & Logs
  { id: '7.1', category: 'Analytics', task: 'Purchase events logged to analytics_events', priority: 'medium' },
  { id: '7.2', category: 'Analytics', task: 'Error events captured in iap_logs', priority: 'high' },
  { id: '7.3', category: 'Analytics', task: 'Webhook events stored correctly', priority: 'medium' },
];

export const IAPTestingChecklist: React.FC = () => {
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set(['Configuration']));

  const toggleItem = (id: string) => {
    const newCompleted = new Set(completed);
    if (newCompleted.has(id)) {
      newCompleted.delete(id);
    } else {
      newCompleted.add(id);
    }
    setCompleted(newCompleted);
  };

  const toggleCategory = (category: string) => {
    const newOpen = new Set(openCategories);
    if (newOpen.has(category)) {
      newOpen.delete(category);
    } else {
      newOpen.add(category);
    }
    setOpenCategories(newOpen);
  };

  const categories = [...new Set(testingItems.map(item => item.category))];

  const getCategoryProgress = (category: string) => {
    const items = testingItems.filter(item => item.category === category);
    const completedItems = items.filter(item => completed.has(item.id));
    return `${completedItems.length}/${items.length}`;
  };

  const getPriorityColor = (priority: TestItem['priority']) => {
    const colors = {
      critical: 'bg-red-100 text-red-800',
      high: 'bg-orange-100 text-orange-800',
      medium: 'bg-yellow-100 text-yellow-800',
      low: 'bg-green-100 text-green-800'
    };
    return colors[priority];
  };

  const overallProgress = `${completed.size}/${testingItems.length}`;
  const progressPercentage = Math.round((completed.size / testingItems.length) * 100);

  return (
    <Card className="p-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold mb-2">IAP Testing Checklist</h3>
        <div className="flex items-center gap-4">
          <div className="flex-1 bg-muted rounded-full h-3 overflow-hidden">
            <div 
              className="bg-primary h-full transition-all duration-300"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          <span className="text-sm font-medium">{overallProgress} ({progressPercentage}%)</span>
        </div>
      </div>

      <div className="space-y-2">
        {categories.map(category => {
          const isOpen = openCategories.has(category);
          const items = testingItems.filter(item => item.category === category);
          
          return (
            <Collapsible key={category} open={isOpen} onOpenChange={() => toggleCategory(category)}>
              <Card className="overflow-hidden">
                <CollapsibleTrigger className="w-full p-3 hover:bg-muted/50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      <span className="font-medium">{category}</span>
                      <Badge variant="outline">{getCategoryProgress(category)}</Badge>
                    </div>
                  </div>
                </CollapsibleTrigger>
                
                <CollapsibleContent>
                  <div className="p-3 pt-0 space-y-2">
                    {items.map(item => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 p-2 rounded hover:bg-muted/50 transition-colors"
                      >
                        <Checkbox
                          id={item.id}
                          checked={completed.has(item.id)}
                          onCheckedChange={() => toggleItem(item.id)}
                          className="mt-1"
                        />
                        <label
                          htmlFor={item.id}
                          className="flex-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className={completed.has(item.id) ? 'line-through text-muted-foreground' : ''}>
                              {item.task}
                            </span>
                            <Badge className={getPriorityColor(item.priority)} variant="secondary">
                              {item.priority}
                            </Badge>
                          </div>
                          {item.notes && (
                            <p className="text-xs text-muted-foreground">{item.notes}</p>
                          )}
                        </label>
                      </div>
                    ))}
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })}
      </div>

      <div className="mt-4 p-3 bg-muted rounded-lg">
        <p className="text-sm text-muted-foreground">
          💡 <strong>Tip:</strong> Test in order. Complete critical items first, then move to high priority items.
        </p>
      </div>
    </Card>
  );
};
