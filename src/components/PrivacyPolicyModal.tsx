import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-4xl max-h-[80vh] p-0 bg-background border-border/50">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-xl font-light text-foreground">
            Privacy Policy
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Last updated: August 18, 2025
          </p>
        </DialogHeader>
        <ScrollArea className="px-6 pb-6 h-[60vh]">
          <div className="space-y-6 text-sm">
            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                1. Introduction
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                This Privacy Policy describes how Inverso ("we," "our," or "us")
                collects, uses, and protects your information when you use our
                goal tracking and habit formation mobile application (the
                "Service").
              </p>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                2. Information We Collect
              </h2>

              <h3 className="text-sm font-medium text-foreground/80 mb-2">
                2.1 Personal Information
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-4">
                <li>
                  <span className="text-foreground">Email address</span> (required for account creation and authentication)
                </li>
              </ul>

              <h3 className="text-sm font-medium text-foreground/80 mb-2">
                2.2 App Activity Data
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-4">
                <li>
                  <span className="text-foreground">Goal and habit data</span> (goals you set, habits you track, completion status)
                </li>
                <li>
                  <span className="text-foreground">Usage analytics</span> (features used, session duration, app interactions)
                </li>
                <li>
                  <span className="text-foreground">Device information</span> (device type, operating system version, app version)
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                3. How We Use Your Information
              </h2>

              <h3 className="text-sm font-medium text-foreground/80 mb-2">
                3.1 Core Functionality
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-4">
                <li>Creating and maintaining your user account</li>
                <li>Syncing your goals and habits across devices</li>
                <li>Providing personalized habit recommendations</li>
                <li>Sending scheduled notifications and reminders</li>
              </ul>

              <h3 className="text-sm font-medium text-foreground/80 mb-2">
                3.2 Service Improvement
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>Analyzing app usage to improve user experience</li>
                <li>Identifying and fixing technical issues</li>
                <li>Developing new features based on user behavior</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                4. Data Sharing and Disclosure
              </h2>

              <h3 className="text-sm font-medium text-foreground/80 mb-2">
                4.1 Third-Party Service Providers
              </h3>
              <p className="text-muted-foreground mb-2">
                We share limited data with trusted service providers:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-4">
                <li>
                  <span className="text-foreground">Supabase</span> (database and authentication services) - Stores: user accounts, goals, habits, app data
                </li>
              </ul>

              <h3 className="text-sm font-medium text-foreground/80 mb-2">
                4.2 Legal Requirements
              </h3>
              <p className="text-muted-foreground">
                We may disclose your information if required by law or to
                protect our rights and ensure user safety.
              </p>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                5. Data Security
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>
                  <span className="text-foreground">Encryption in transit</span> using HTTPS/TLS protocols
                </li>
                <li>
                  <span className="text-foreground">Secure authentication</span> via email and password
                </li>
                <li>
                  <span className="text-foreground">Database security</span> through Supabase's enterprise-grade infrastructure
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                6. Your Privacy Rights
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>
                  <span className="text-foreground">Access:</span> View all stored information through the app
                </li>
                <li>
                  <span className="text-foreground">Update:</span> Modify your profile and preferences
                </li>
                <li>
                  <span className="text-foreground">Export:</span> Request a copy of your stored information
                </li>
                <li>
                  <span className="text-foreground">Delete:</span> Permanently remove your account and associated data
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                7. Children's Privacy
              </h2>
              <p className="text-muted-foreground">
                Our Service is not intended for users under 13 years of age. We
                do not knowingly collect personal information from children
                under 13.
              </p>
            </section>

            <section>
              <h2 className="text-base font-medium text-foreground mb-3">
                8. Changes to This Privacy Policy
              </h2>
              <p className="text-muted-foreground">
                We may update this Privacy Policy from time to time. We will
                notify you of any material changes by posting the new Privacy
                Policy in the app and updating the "Last updated" date.
              </p>
            </section>

            <section className="bg-muted/30 p-4 rounded-xl border border-border/30">
              <h2 className="text-base font-medium text-foreground mb-3">
                9. Contact Information
              </h2>
              <p className="text-muted-foreground mb-2">
                For questions about this Privacy Policy or to exercise your
                privacy rights:
              </p>
              <p className="text-muted-foreground text-sm">
                <span className="text-foreground">Email:</span> dianalyse­nko111@gmail.com
                <br />
                <span className="text-foreground">Subject Line:</span> "Privacy Policy Inquiry - Inverso App"
                <br />
                <span className="text-foreground">Response Time:</span> We aim to respond within 30 days
              </p>
            </section>

            <div className="text-center text-muted-foreground text-xs pt-4 border-t border-border/30">
              <span className="text-foreground/70">Effective Date:</span> August 18, 2025
              <br />
              <span className="mt-1 block">
                This Privacy Policy ensures compliance with GDPR, CCPA, and Google Play Store requirements.
              </span>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default PrivacyPolicyModal;
