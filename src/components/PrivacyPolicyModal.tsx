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
        // only call onClose when the sheet is actually being closed
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-4xl max-h-[80vh] p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-2xl font-bold text-blue-600">
            Privacy Policy for Inverso Goal Tracker
          </DialogTitle>
          <p className="text-sm text-muted-foreground font-semibold">
            Last updated: August 18, 2025
          </p>
        </DialogHeader>
        <ScrollArea className="px-6 pb-6 h-[60vh]">
          <div className="space-y-6 text-sm">
            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                1. Introduction
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                This Privacy Policy describes how Inverso ("we," "our," or "us")
                collects, uses, and protects your information when you use our
                goal tracking and habit formation mobile application (the
                "Service").
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                2. Information We Collect
              </h2>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">
                2.1 Personal Information
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300 mb-4">
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Email address
                  </span>{" "}
                  (required for account creation and authentication)
                </li>
              </ul>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">
                2.2 App Activity Data
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300 mb-4">
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Goal and habit data
                  </span>{" "}
                  (goals you set, habits you track, completion status)
                </li>
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Usage analytics
                  </span>{" "}
                  (features used, session duration, app interactions)
                </li>
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Device information
                  </span>{" "}
                  (device type, operating system version, app version)
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                3. How We Use Your Information
              </h2>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">
                3.1 Core Functionality
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300 mb-4">
                <li>Creating and maintaining your user account</li>
                <li>Syncing your goals and habits across devices</li>
                <li>Providing personalized habit recommendations</li>
                <li>Sending scheduled notifications and reminders</li>
              </ul>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">
                3.2 Service Improvement
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
                <li>Analyzing app usage to improve user experience</li>
                <li>Identifying and fixing technical issues</li>
                <li>Developing new features based on user behavior</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                4. Data Sharing and Disclosure
              </h2>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">
                4.1 Third-Party Service Providers
              </h3>
              <p className="text-gray-700 dark:text-gray-300 mb-2">
                We share limited data with trusted service providers:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300 mb-4">
                <li>
                  <strong>Supabase</strong> (database and authentication
                  services) - Stores: user accounts, goals, habits, app data
                </li>
              </ul>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">
                4.2 Legal Requirements
              </h3>
              <p className="text-gray-700 dark:text-gray-300">
                We may disclose your information if required by law or to
                protect our rights and ensure user safety.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                5. Data Security
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Encryption in transit
                  </span>{" "}
                  using HTTPS/TLS protocols
                </li>
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Secure authentication
                  </span>{" "}
                  via email and password
                </li>
                <li>
                  <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded">
                    Database security
                  </span>{" "}
                  through Supabase's enterprise-grade infrastructure
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                6. Your Privacy Rights
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
                <li>
                  <strong>Access:</strong> View all stored information through
                  the app
                </li>
                <li>
                  <strong>Update:</strong> Modify your profile and preferences
                </li>
                <li>
                  <strong>Export:</strong> Request a copy of your stored
                  information
                </li>
                <li>
                  <strong>Delete:</strong> Permanently remove your account and
                  associated data
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                7. Children's Privacy
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                Our Service is not intended for users under 13 years of age. We
                do not knowingly collect personal information from children
                under 13.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                8. Changes to This Privacy Policy
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                We may update this Privacy Policy from time to time. We will
                notify you of any material changes by posting the new Privacy
                Policy in the app and updating the "Last updated" date.
              </p>
            </section>

            <section className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-700">
              <h2 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-3">
                9. Contact Information
              </h2>
              <p className="text-blue-800 dark:text-blue-200 mb-2">
                For questions about this Privacy Policy or to exercise your
                privacy rights:
              </p>
              <p className="text-blue-700 dark:text-blue-300">
                <strong>Email:</strong> dianalyse­nko111@gmail.com
                <br />
                <strong>Subject Line:</strong> "Privacy Policy Inquiry - Inverso
                App"
                <br />
                <strong>Response Time:</strong> We aim to respond within 30 days
              </p>
            </section>

            <div className="text-center text-gray-500 dark:text-gray-400 text-xs pt-4 border-t">
              <strong>Effective Date:</strong> August 18, 2025
              <br />
              This Privacy Policy ensures compliance with GDPR, CCPA, and Google
              Play Store requirements.
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default PrivacyPolicyModal;
