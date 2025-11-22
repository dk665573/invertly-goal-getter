import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { SubscriptionProvider } from "@/contexts/SubscriptionContext";
import { DebugPanel } from "@/components/DebugPanel";
import { BuildGuardModal } from "@/components/BuildGuardModal";
import { useDebugPanel } from "@/hooks/useDebugPanel";
import Index from "./pages/Index";
import Success from "./pages/Success";
import ResetPassword from "./pages/ResetPassword";
import EmailConfirmed from "./pages/EmailConfirmed";
import IAPTesting from "./pages/IAPTesting";
import NotFound from "./pages/NotFound";

import "./App.css";
import TermsOfServicePage from "./pages/TermsOfService";
import { AuthProvider } from "./contexts/AuthContext";
import NotificationsProvider from "./contexts/NotificationProvider";

const queryClient = new QueryClient();

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <NotificationsProvider>
          <ThemeProvider>
            <SubscriptionProvider>
              <AppContent />
            </SubscriptionProvider>
          </ThemeProvider>
        </NotificationsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

const AppContent = () => {
  const debugPanel = useDebugPanel();

  return (
    <TooltipProvider>
      <Toaster />
      {/* <BuildGuardModal /> */}
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/success" element={<Success />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/terms-of-service" element={<TermsOfServicePage />} />
          <Route path="/email-confirmed" element={<EmailConfirmed />} />
          <Route path="/iap-testing" element={<IAPTesting />} />
          <Route path="/cancel" element={<Index />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      <DebugPanel isVisible={debugPanel.isVisible} onClose={debugPanel.hide} />
    </TooltipProvider>
  );
};

export default App;
