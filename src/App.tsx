import React, { useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { AuthProvider } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import AuthPage from './components/Auth';
import Dashboard from './pages/Dashboard';
import DailyCheckin from './pages/DailyCheckin';
import EmergencyExamMode from './pages/EmergencyExamMode';
import SmartDayRebuilder from './pages/SmartDayRebuilder';
import HealthIntel from './pages/HealthIntel';
import StudyPlanner from './pages/StudyPlanner';
import StudyZone from './pages/StudyZone';
import Progress from './pages/Progress';
import ParentMode from './pages/ParentMode';
import WeaknessSolver from './pages/WeaknessSolver';
import Settings from './pages/Settings';
import SelfStudy from './pages/SelfStudy';
import { motion, AnimatePresence } from 'motion/react';

function AppContent() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
          className="w-12 h-12 border-4 border-violet-500 border-t-transparent rounded-full shadow-[0_0_15px_rgba(139,92,246,0.5)]"
        />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard': return <Dashboard onNavigate={setActivePage} />;
      case 'checkin': return <DailyCheckin onNavigate={setActivePage} />;
      case 'health': return <HealthIntel />;
      case 'planner': return <StudyPlanner onNavigate={setActivePage} />;
      case 'zone': return <StudyZone />;
      case 'emergency': return <EmergencyExamMode />;
      case 'rebuild': return <SmartDayRebuilder />;
      case 'progress': return <Progress />;
      case 'weakness': return <WeaknessSolver />;
      case 'parent': return <ParentMode />;
      case 'settings': return <Settings />;
      case 'self-study': return <SelfStudy />;
      default: return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-12">
          <div className="w-20 h-20 bg-zinc-900 border border-zinc-800 rounded-3xl flex items-center justify-center mb-6">
            <span className="text-4xl text-zinc-700">🚧</span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">{activePage.charAt(0).toUpperCase() + activePage.slice(1)} Coming Soon</h2>
          <p className="text-zinc-500 max-w-md">The ZGuide engineers are working hard on the {activePage} feature. Check out the Dashboard or Emergency Mode for now!</p>
        </div>
      );
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-violet-500/30 selection:text-violet-200">
      <Sidebar activePage={activePage} setActivePage={setActivePage} />
      
      <main className="pl-64 min-h-screen">
        <div className="max-w-7xl mx-auto p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Global Ambient Glow */}
      <div className="fixed top-0 left-64 w-full h-full pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[20%] w-[500px] h-[500px] bg-violet-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[10%] right-[10%] w-[400px] h-[400px] bg-blue-600/5 blur-[100px] rounded-full" />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
