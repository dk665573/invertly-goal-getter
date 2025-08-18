import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TermsOfServiceModal: React.FC<TermsOfServiceModalProps> = ({ isOpen, onClose }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-2xl font-bold text-blue-600">
            Terms of Service for Inverso Goal Tracker
          </DialogTitle>
          <p className="text-sm text-muted-foreground font-semibold">
            Last updated: August 18, 2025
          </p>
        </DialogHeader>
        <ScrollArea className="px-6 pb-6 h-[60vh]">
          <div className="space-y-6 text-sm">
            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">1. Acceptance of Terms</h2>
              <p className="text-gray-700 dark:text-gray-300">
                By downloading, installing, or using the Inverso goal tracking application ("Service," "App"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, do not use the Service.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">2. Description of Service</h2>
              <p className="text-gray-700 dark:text-gray-300 mb-2">
                Inverso is a mobile application designed to help users set goals, track habits, and build positive behavioral patterns. The Service includes:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
                <li>Goal setting and tracking functionality</li>
                <li>Habit formation tools and reminders</li>
                <li>Progress analytics and insights</li>
                <li>Cloud synchronization across devices</li>
                <li>Optional premium features (Pro subscription)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">3. User Accounts</h2>
              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">3.1 Account Creation</h3>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
                <li>You must create an account using Google OAuth authentication</li>
                <li>You are responsible for maintaining the confidentiality of your account</li>
                <li>You agree to provide accurate and current information</li>
                <li>One account per user; shared accounts are prohibited</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">4. Acceptable Use</h2>
              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">4.1 Permitted Uses</h3>
              <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300 mb-4">
                <li>Personal goal tracking and habit formation</li>
                <li>Legitimate use of app features as intended</li>
              </ul>

              <h3 className="text-base font-medium text-gray-800 dark:text-gray-200 mb-2">4.2 Prohibited Activities</h3>
              <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-lg border border-red-200 dark:border-red-700 mb-4">
                <ul className="list-disc pl-5 space-y-1 text-red-700 dark:text-red-300">
                  <li>Using the Service for any unlawful purpose</li>
                  <li>Attempting to reverse engineer or hack the application</li>
                  <li>Sharing account credentials with others</li>
                  <li>Uploading malicious content or spam</li>
                  <li>Violating intellectual property rights</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">5. Subscription Services</h2>
              <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-700 mb-4">
                <h3 className="text-base font-medium text-green-800 dark:text-green-200 mb-2">5.1 Pro Subscription Features</h3>
                <ul className="list-disc pl-5 space-y-1 text-green-700 dark:text-green-300 mb-4">
                  <li>Enhanced goal tracking capabilities</li>
                  <li>Advanced analytics and insights</li>
                  <li>Priority customer support</li>
                  <li>Additional customization options</li>
                </ul>

                <h3 className="text-base font-medium text-green-800 dark:text-green-200 mb-2">5.2 Billing and Payments</h3>
                <ul className="list-disc pl-5 space-y-1 text-green-700 dark:text-green-300 mb-4">
                  <li>Subscriptions are billed through your mobile platform (iOS App Store or Google Play)</li>
                  <li>Prices and billing cycles are displayed before purchase</li>
                  <li>All sales are final; refunds are subject to platform policies</li>
                </ul>

                <h3 className="text-base font-medium text-green-800 dark:text-green-200 mb-2">5.3 Cancellation</h3>
                <p className="text-green-700 dark:text-green-300 mb-2">
                  You may cancel your subscription through your platform&apos;s subscription management:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-green-700 dark:text-green-300">
                  <li><strong>iOS:</strong> Settings {`>`} [Your Name] {`>`} Subscriptions</li>
                  <li><strong>Android:</strong> Google Play Store {`>`} Menu {`>`} Subscriptions</li>
                </ul>
                <p className="text-green-700 dark:text-green-300 mt-2">
                  Cancellation takes effect at the end of the current billing period.
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">6. Privacy and Data Protection</h2>
              <p className="text-gray-700 dark:text-gray-300">
                Our Privacy Policy explains how we collect, use, and protect your information. By using the Service, you consent to data practices described in our Privacy Policy.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">7. Limitation of Liability</h2>
              <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-lg border border-red-200 dark:border-red-700">
                <h3 className="text-base font-medium text-red-800 dark:text-red-200 mb-2">7.1 Service Disclaimers</h3>
                <ul className="list-disc pl-5 space-y-1 text-red-700 dark:text-red-300 mb-4">
                  <li>The Service is provided "as is" without warranties of any kind</li>
                  <li>We do not guarantee that the Service will meet your specific requirements</li>
                  <li>We are not liable for data loss due to device issues or user error</li>
                </ul>

                <h3 className="text-base font-medium text-red-800 dark:text-red-200 mb-2">7.2 Liability Limits</h3>
                <ul className="list-disc pl-5 space-y-1 text-red-700 dark:text-red-300">
                  <li>Our total liability is limited to the amount you paid for the Service in the past 12 months</li>
                  <li>We are not liable for indirect, incidental, or consequential damages</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">8. Age Requirements</h2>
              <p className="text-gray-700 dark:text-gray-300">
                You must be at least <span className="bg-yellow-100 dark:bg-yellow-900/30 px-1 rounded font-semibold">13 years old</span> to use the Service. Users between 13-17 need parental consent.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">9. Changes to Terms</h2>
              <p className="text-gray-700 dark:text-gray-300">
                We reserve the right to modify these Terms at any time. Material changes will be communicated through the app or email. Continued use after changes constitutes acceptance of new Terms.
              </p>
            </section>

            <section className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-700">
              <h2 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-3">10. Contact Information</h2>
              <p className="text-blue-700 dark:text-blue-300">
                <strong>General Inquiries:</strong> dianalyse­nko111@gmail.com<br />
                <strong>Subject:</strong> "Terms of Service Inquiry"<br />
                <strong>Customer Support:</strong> Use the support feature within the app<br />
                <strong>Response Time:</strong> We aim to respond within 48 hours
              </p>
            </section>

            <div className="text-center text-gray-500 dark:text-gray-400 text-xs pt-4 border-t">
              <strong>Effective Date:</strong> August 18, 2025<br />
              These Terms of Service ensure compliance with mobile platform requirements and international regulations.
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default TermsOfServiceModal;