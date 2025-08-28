import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from 'lucide-react';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({ isOpen, onClose }) => {
  const handleDeleteRequest = () => {
    window.open('https://www.notion.so/Request-Account-Data-Deletion-Inverso-24fb622ddbf680499f62db59d9c1a7ba', '_blank');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-2xl font-bold text-red-600 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6" />
            Delete Account
          </DialogTitle>
          <p className="text-sm text-muted-foreground font-semibold">
            Account Deletion Request
          </p>
        </DialogHeader>
        <ScrollArea className="px-6 pb-6 h-[60vh]">
          <div className="space-y-6 text-sm">
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-red-800 dark:text-red-200 mb-2">
                    Warning: This action is permanent
                  </h3>
                  <p className="text-red-700 dark:text-red-300 text-sm">
                    Account deletion will permanently remove all your data, including goals, habits, progress history, and subscription information. This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">What happens when you delete your account?</h2>
              <ul className="list-disc pl-5 space-y-2 text-gray-700 dark:text-gray-300">
                <li><strong>All personal data will be permanently removed:</strong> Goals, habits, progress tracking, notes, and preferences</li>
                <li><strong>Subscription cancellation:</strong> Any active subscriptions will be cancelled (billing through your app store)</li>
                <li><strong>Account access:</strong> You will immediately lose access to your account and all associated data</li>
                <li><strong>Data recovery:</strong> Once deleted, your data cannot be recovered or restored</li>
                <li><strong>Cloud synchronization:</strong> All synced data across devices will be removed</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">Before you proceed:</h2>
              <ul className="list-disc pl-5 space-y-2 text-gray-700 dark:text-gray-300">
                <li><strong>Export your data:</strong> Consider downloading any important progress data you want to keep</li>
                <li><strong>Cancel subscription:</strong> Manually cancel your subscription through your app store to avoid future charges</li>
                <li><strong>Alternative solutions:</strong> Contact support if you're experiencing issues - we may be able to help without deleting your account</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">How to request account deletion:</h2>
              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 space-y-3">
                <p className="text-gray-700 dark:text-gray-300">
                  To proceed with account deletion, you'll need to submit a formal request through our secure deletion portal.
                </p>
                <p className="text-gray-700 dark:text-gray-300">
                  <strong>Processing time:</strong> Account deletion requests are typically processed within 7-30 days for security and compliance reasons.
                </p>
                <p className="text-gray-700 dark:text-gray-300">
                  <strong>Verification required:</strong> You may be asked to verify your identity to prevent unauthorized deletion requests.
                </p>
              </div>
            </section>

            <div className="flex gap-3 pt-4 border-t">
              <Button 
                onClick={onClose}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleDeleteRequest}
                variant="destructive"
                className="flex-1"
              >
                Continue to Deletion Request
              </Button>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteAccountModal;