import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PuntosPage } from './pages/PuntosPage';
import { VehiculosPage } from './pages/VehiculosPage';
import { DepositoPage } from './pages/DepositoPage';
import { OptimizarPage } from './pages/OptimizarPage';
import { MapaRutasPage } from './pages/MapaRutasPage';
import { BenchmarkPage } from './pages/BenchmarkPage';
import { HistorialPage } from './pages/HistorialPage';
import { ReportesPage } from './pages/ReportesPage';
import { ClusterPage } from './pages/ClusterPage';
import { IncidenciasPage } from './pages/IncidenciasPage';
import { api } from './api/client';
import { ClusterStatusData, OptimizarResult } from './types';

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('sigrec_token'));
  const [userName, setUserName] = useState<string>(
    localStorage.getItem('sigrec_user_name') || 'Administrador SIGREC'
  );
  const [userRole, setUserRole] = useState<string>(
    localStorage.getItem('sigrec_user_role') || 'admin'
  );

  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [latestOptimizarResult, setLatestOptimizarResult] = useState<OptimizarResult | null>(null);
  const [clusterStatus, setClusterStatus] = useState<ClusterStatusData | null>(null);

  // Consultar estado del clúster cada 15 segundos
  useEffect(() => {
    if (!token) return;
    const fetchCluster = async () => {
      try {
        const res = await api.getClusterStatus();
        setClusterStatus(res);
      } catch {}
    };
    fetchCluster();
    const interval = setInterval(fetchCluster, 15000);
    return () => clearInterval(interval);
  }, [token]);

  const handleLoginSuccess = (user: { name: string; role: string; token: string }) => {
    setToken(user.token);
    setUserName(user.name);
    setUserRole(user.role);
    setCurrentTab('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('sigrec_token');
    localStorage.removeItem('sigrec_user_name');
    localStorage.removeItem('sigrec_user_role');
    setToken(null);
  };

  if (!token) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Navbar
        userName={userName}
        userRole={userRole}
        clusterStatus={clusterStatus}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex">
        <Sidebar currentTab={currentTab} onSelectTab={setCurrentTab} />

        <main className="flex-1 p-6 lg:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
          {currentTab === 'dashboard' && <DashboardPage onNavigate={setCurrentTab} />}
          {currentTab === 'incidencias' && <IncidenciasPage onNavigateToOptimizar={() => setCurrentTab('optimizar')} />}
          {currentTab === 'reportes' && <ReportesPage />}
          {currentTab === 'puntos' && <PuntosPage />}
          {currentTab === 'vehiculos' && <VehiculosPage />}
          {currentTab === 'deposito' && <DepositoPage />}
          {currentTab === 'optimizar' && (
            <OptimizarPage
              onOptimized={(res) => setLatestOptimizarResult(res)}
              onNavigateToMap={() => setCurrentTab('mapa')}
              onNavigateToHistorial={() => setCurrentTab('historial')}
            />
          )}
          {currentTab === 'mapa' && (
            <MapaRutasPage currentResult={latestOptimizarResult} />
          )}
          {currentTab === 'benchmark' && <BenchmarkPage />}
          {currentTab === 'historial' && (
            <HistorialPage onNavigateToReportes={() => setCurrentTab('reportes')} />
          )}
          {currentTab === 'cluster' && <ClusterPage />}
        </main>
      </div>
    </div>
  );
};

export default App;
