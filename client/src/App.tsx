import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { ProtectedLayout } from "@/components/layout/ProtectedLayout";
import { CustomerFormPage } from "@/pages/CustomerFormPage";
import { CustomersPage } from "@/pages/CustomersPage";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { ServiceRequestDetailPage } from "@/pages/ServiceRequestDetailPage";
import { ServiceRequestFormPage } from "@/pages/ServiceRequestFormPage";
import { ServiceRequestsPage } from "@/pages/ServiceRequestsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/new" element={<CustomerFormPage />} />
            <Route path="/customers/:id/edit" element={<CustomerFormPage />} />
            <Route path="/service-requests" element={<ServiceRequestsPage />} />
            <Route path="/service-requests/new" element={<ServiceRequestFormPage />} />
            <Route path="/service-requests/:id" element={<ServiceRequestDetailPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
