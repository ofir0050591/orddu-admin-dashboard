import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AdminLayout } from "@/components/layout/AdminLayout";
import LoginPage from "@/pages/LoginPage";
import Setup2FAPage from "@/pages/Setup2FAPage";
import Verify2FAPage from "@/pages/Verify2FAPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import DashboardPage from "@/pages/DashboardPage";
import VerificationQueuePage from "@/pages/VerificationQueuePage";
import UsersPage from "@/pages/UsersPage";
import UserDetailPage from "@/pages/UserDetailPage";
import ReportsPage from "@/pages/ReportsPage";
import SystemConfigPage from "@/pages/SystemConfigPage";
import AuditLogPage from "@/pages/AuditLogPage";
import SupportPage from "@/pages/SupportPage";
import SupportThreadPage from "@/pages/SupportThreadPage";
import BookingsPage from "@/pages/BookingsPage";
import NotFound from "@/pages/not-found";
import { supabase } from "@/lib/supabase";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function ProtectedRoutes() {
  return (
    <AdminLayout>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/verifications" component={VerificationQueuePage} />
        <Route path="/users/:id" component={UserDetailPage} />
        <Route path="/users" component={UsersPage} />
        <Route path="/reports" component={ReportsPage} />
        <Route path="/config" component={SystemConfigPage} />
        <Route path="/audit-log" component={AuditLogPage} />
        <Route path="/support/:id" component={SupportThreadPage} />
        <Route path="/support" component={SupportPage} />
        <Route path="/bookings" component={BookingsPage} />
        <Route component={NotFound} />
      </Switch>
    </AdminLayout>
  );
}

function RecoveryRedirect() {
  const [, navigate] = useLocation();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        navigate("/reset-password");
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  return null;
}

function Router() {
  return (
    <>
      <RecoveryRedirect />
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/setup-2fa" component={Setup2FAPage} />
        <Route path="/verify-2fa" component={Verify2FAPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        <Route component={ProtectedRoutes} />
      </Switch>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}

export default App;
