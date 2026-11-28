import React, { useEffect } from 'react';
import { useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { PatientModule } from './pages/patient/PatientModule';
import { SamplesModule } from './pages/samples/SamplesModule';
import { ResultsModule } from './pages/test-results/ResultsModule';
import { AccountingModule } from './pages/accounting/AccountingModule';
import { StockModule } from './pages/stock/StockModule';
import { QCModule } from './pages/quality-control/QCModule';
import { ReportsModule } from './pages/reports/ReportsModule';
import { MSDSModule } from './pages/msds/MSDSModule';
import { AdminModule } from './pages/admin/AdminModule';

export const App: React.FC = () => {
  const { user, activeMenu, theme, loadMe } = useAppStore();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const token = localStorage.getItem('lab_token');
    if (token && !user) {
      loadMe().catch(() => {
        localStorage.removeItem('lab_token');
      });
    }
  }, []);

  if (!user) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <DashboardPage />;
      case 'patient':
        return <PatientModule />;
      case 'samples':
        return <SamplesModule />;
      case 'results':
        return <ResultsModule />;
      case 'accounting':
        return <AccountingModule />;
      case 'stock':
        return <StockModule />;
      case 'qc':
        return <QCModule />;
      case 'reports':
        return <ReportsModule />;
      case 'msds':
        return <MSDSModule />;
      case 'admin':
        return <AdminModule />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppShell>{renderPage()}</AppShell>;
};

export default App;
