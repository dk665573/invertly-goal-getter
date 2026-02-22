import React from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PrivacyPolicyBody } from "@/components/PrivacyPolicyModal";

const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-4xl mx-auto py-8 px-4">
        <header className="mb-4">
          <h1 className="text-2xl font-bold text-blue-600">
            Privacy Policy for Inverso Goal Tracker
          </h1>
          <p className="text-sm text-muted-foreground font-semibold mt-1">
            Last updated: August 18, 2025
          </p>
        </header>

        <ScrollArea className="h-[70vh] pr-4">
          <PrivacyPolicyBody />
        </ScrollArea>
      </div>
    </div>
  );
};

export default PrivacyPolicyPage;
