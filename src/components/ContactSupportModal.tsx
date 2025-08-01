import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Send } from 'lucide-react';

interface ContactSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ContactSupportModal = ({ isOpen, onClose }: ContactSupportModalProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Enhanced client-side validation
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();
    
    if (!trimmedSubject || !trimmedMessage) {
      toast({
        title: "Please fill in all fields",
        description: "Subject and message are required.",
        variant: "destructive",
      });
      return;
    }

    if (trimmedSubject.length < 5 || trimmedSubject.length > 200) {
      toast({
        title: "Invalid subject length",
        description: "Subject must be between 5 and 200 characters.",
        variant: "destructive",
      });
      return;
    }

    if (trimmedMessage.length < 10 || trimmedMessage.length > 2000) {
      toast({
        title: "Invalid message length",
        description: "Message must be between 10 and 2000 characters.",
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        toast({
          title: "Authentication required",
          description: "Please sign in to submit a support request.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Insert request data with validated inputs
      const requestData = {
        user_id: session.user.id,
        subject: trimmedSubject,
        message: trimmedMessage,
        status: 'open'
      };

      console.log('Submitting request:', requestData);

      const { data, error } = await supabase
        .from('user_requests')
        .insert(requestData)
        .select()
        .single();

      if (error) {
        console.error('Error submitting support request:', error);
        toast({
          title: "Failed to submit request",
          description: `Error: ${error.message}`,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      console.log('Request submitted successfully:', data);

      toast({
        title: "Request submitted successfully",
        description: "We'll get back to you as soon as possible.",
      });
      
      setSubject('');
      setMessage('');
      onClose();
    } catch (error) {
      console.error('Unexpected error submitting support request:', error);
      toast({
        title: "Failed to submit request",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setSubject('');
    setMessage('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md max-w-[90vw] bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 gap-2">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-center text-gray-900 dark:text-gray-100">
            Contact Support
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subject" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Subject
            </Label>
            <Input
              id="subject"
              type="text"
              placeholder="What can we help you with?"
              value={subject}
              onChange={(e) => setSubject(e.target.value.slice(0, 200))}
              className="rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
              required
              maxLength={200}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="message" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Message
            </Label>
            <Textarea
              id="message"
              placeholder="Please describe your issue or question in detail..."
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
              className="rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 min-h-[120px]"
              required
              maxLength={2000}
            />
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              className="flex-1 rounded-xl"
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Submit Request
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ContactSupportModal;