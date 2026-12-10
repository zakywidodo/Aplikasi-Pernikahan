import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { QuickTransactionSheet } from './components/QuickTransactionSheet';
import { ToastHost } from './components/ToastHost';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { BudgetPage } from './pages/BudgetPage';
import { VendorDetailPage } from './pages/VendorDetailPage';
import { WalletsPage } from './pages/WalletsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';

function LoadingScreen() {
  return (
    <div className="min-h-dvh bg-[#FAF7F2] flex flex-col items-center justify-center text-[#355847]">
      <div className="w-10 h-10 border-4 border-[#EFE7D6] border-t-[#355847] rounded-full animate-spin mb-3" />
      <p className="text-sm font-semibold">Memuat Budget Nikah...</p>
    </div>
  );
}

function RequireWedding({ children }: { children: React.ReactNode }) {
  const { user, wedding, loadingAuth } = useApp();
  if (loadingAuth) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!wedding) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function RequireAuthOnly({ children }: { children: React.ReactNode }) {
  const { user, wedding, loadingAuth } = useApp();
  if (loadingAuth) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (wedding) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, wedding, loadingAuth } = useApp();
  if (loadingAuth) return <LoadingScreen />;
  if (user && wedding) return <Navigate to="/" replace />;
  if (user && !wedding) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginPage />
            </PublicOnly>
          }
        />
        <Route
          path="/onboarding"
          element={
            <RequireAuthOnly>
              <OnboardingPage />
            </RequireAuthOnly>
          }
        />
        <Route
          path="/"
          element={
            <RequireWedding>
              <DashboardPage />
            </RequireWedding>
          }
        />
        <Route
          path="/budget"
          element={
            <RequireWedding>
              <BudgetPage />
            </RequireWedding>
          }
        />
        <Route
          path="/budget/vendors/:id"
          element={
            <RequireWedding>
              <VendorDetailPage />
            </RequireWedding>
          }
        />
        <Route
          path="/wallets"
          element={
            <RequireWedding>
              <WalletsPage />
            </RequireWedding>
          }
        />
        <Route
          path="/transactions"
          element={
            <RequireWedding>
              <TransactionsPage />
            </RequireWedding>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireWedding>
              <SettingsPage />
            </RequireWedding>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireWedding>
              <ProfilePage />
            </RequireWedding>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <QuickTransactionSheet />
      <ToastHost />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
