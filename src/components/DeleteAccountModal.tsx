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
      <DialogContent className="max-w-2xl max-h-[80vh] p-0 bg-background border-border/50">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-xl font-light text-foreground flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            Delete Account
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Account Deletion Request
          </p>
        </DialogHeader>
        <ScrollArea className="px-6 pb-6 h-[60vh]">
          <div className="space-y-6 text-sm">
            <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-destructive mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-medium text-foreground mb-2">
                    Warning: This action is permanent
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    Account deletion will permanently remove all your data, including goals, habits, progress history, and subscription information. This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">What happens when you delete your account?</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li><span className="text-foreground">All personal data will be permanently removed:</span> Goals, habits, progress tracking, notes, and preferences</li>
                <li><span className="text-foreground">Subscription cancellation:</span> Any active subscriptions will be cancelled (billing through your app store)</li>
                <li><span className="text-foreground">Account access:</span> You will immediately lose access to your account and all associated data</li>
                <li><span className="text-foreground">Data recovery:</span> Once deleted, your data cannot be recovered or restored</li>
                <li><span className="text-foreground">Cloud synchronization:</span> All synced data across devices will be removed</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">Before you proceed:</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li><span className="text-foreground">Export your data:</span> Consider downloading any important progress data you want to keep</li>
                <li><span className="text-foreground">Cancel subscription:</span> Manually cancel your subscription through your app store to avoid future charges</li>
                <li><span className="text-foreground">Alternative solutions:</span> Contact support if you're experiencing issues - we may be able to help without deleting your account</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">How to request account deletion:</h2>
              <div className="bg-muted/30 rounded-xl p-4 space-y-3 border border-border/30">
                <p className="text-muted-foreground">
                  To proceed with account deletion, you'll need to submit a formal request through our secure deletion portal.
                </p>
                <p className="text-muted-foreground">
                  <span className="text-foreground">Processing time:</span> Account deletion requests are typically processed within 7-30 days for security and compliance reasons.
                </p>
                <p className="text-muted-foreground">
                  <span className="text-foreground">Verification required:</span> You may be asked to verify your identity to prevent unauthorized deletion requests.
                </p>
              </div>
            </section>

            <div className="flex gap-3 pt-4 border-t border-border/30">
              <Button 
                onClick={onClose}
                variant="ghost"
                className="flex-1 rounded-xl"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleDeleteRequest}
                variant="destructive"
                className="flex-1 rounded-xl"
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
