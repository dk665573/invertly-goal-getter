// src/pages/terms-of-service.tsx
import React from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TermsOfServiceBody } from "@/components/TermsOfServiceModal";

const TermsOfServicePage: React.FC = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-4xl mx-auto py-8 px-4">
        <header className="mb-4">
          <h1 className="text-2xl font-bold text-blue-600">
            Terms of Service for Inverso Goal Tracker
          </h1>
          <p className="text-sm text-muted-foreground font-semibold mt-1">
            Last updated: August 18, 2025
          </p>
        </header>

        <ScrollArea className="h-[70vh] pr-4">
          <TermsOfServiceBody />
        </ScrollArea>
      </div>
    </div>
  );
};

export default TermsOfServicePage;
