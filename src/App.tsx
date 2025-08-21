
import { Toaster } from "@/components/ui/toaster";
// import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { SubscriptionProvider } from "@/contexts/SubscriptionContext";
import { DebugPanel } from "@/components/DebugPanel";
import { useDebugPanel } from "@/hooks/useDebugPanel";
import Index from "./pages/Index";
import Success from "./pages/Success";
import ResetPassword from "./pages/ResetPassword";
import EmailConfirmed from "./pages/EmailConfirmed";
import NotFound from "./pages/NotFound";
// import TestModeIndicator from "./components/TestModeIndicator";
import "./App.css";

const queryClient = new QueryClient();

const App = () => {
  const debugPanel = useDebugPanel();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SubscriptionProvider>
          <TooltipProvider>
            <Toaster />
            {/* <Sonner /> */}
            {/* <TestModeIndicator /> */}
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/success" element={<Success />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/email-confirmed" element={<EmailConfirmed />} />
                <Route path="/cancel" element={<Index />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
            <DebugPanel 
              isVisible={debugPanel.isVisible} 
              onClose={debugPanel.hide} 
            />
          </TooltipProvider>
        </SubscriptionProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
