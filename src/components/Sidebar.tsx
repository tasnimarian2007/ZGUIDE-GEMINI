import React from 'react';
import { 
  LayoutDashboard, 
  Activity, 
  BrainCircuit, 
  BookOpen, 
  HeartPulse, 
  Flame, 
  Zap, 
  TrendingUp, 
  Shield, 
  Settings,
  LogOut,
  Clock
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  activePage: string;
  setActivePage: (page: string) => void;
}

export default function Sidebar({ activePage, setActivePage }: SidebarProps) {
  const { user, signOut } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'checkin', label: 'Daily Check-in', icon: Activity },
    { id: 'health', label: 'Health Intel', icon: HeartPulse },
    { id: 'planner', label: 'Study Planner', icon: BookOpen },
    { id: 'zone', label: 'Study Zone', icon: BrainCircuit },
    { id: 'emergency', label: 'Emergency Mode', icon: Flame },
    { id: 'rebuild', label: 'Smart Rebuilder', icon: Zap },
    { id: 'progress', label: 'Progress', icon: TrendingUp },
    { id: 'self-study', label: 'Self Study', icon: Clock },
    { id: 'weakness', label: 'Weakness Solver', icon: Shield },
    { id: 'parent', label: 'Parent Mode', icon: Shield },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="w-64 bg-[#111113] border-r border-zinc-800 flex flex-col h-screen fixed left-0 top-0 z-50">
      <div className="p-8 flex items-center gap-3">
        <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20">
          Z
        </div>
        <h1 className="text-xl font-bold tracking-tight text-white bg-gradient-to-r from-blue-400 to-violet-500 bg-clip-text text-transparent">ZGuide</h1>
      </div>

      <nav className="flex-1 px-4 space-y-2 overflow-y-auto mt-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const isEmergency = item.id === 'emergency';
          return (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium border border-transparent",
                isActive 
                  ? "bg-violet-600/10 text-violet-400 border-violet-600/20" 
                  : "text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300",
                isEmergency && !isActive && "text-rose-400/80 hover:text-rose-400"
              )}
            >
              <Icon className={cn("w-5 h-5", isActive ? "text-violet-400" : (isEmergency ? "text-rose-400" : "text-zinc-500"))} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="p-4 bg-[#161618] border-t border-zinc-800">
        <div className="text-[10px] text-zinc-500 uppercase tracking-widest mb-3 px-2">Account</div>
        <div className="flex items-center gap-3 px-2 mb-4">
          <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700 font-serif italic text-white shadow-inner">
            {user?.email?.[0].toUpperCase() || 'S'}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">{user?.displayName || 'Sarah Chen'}</div>
            <div className="text-[10px] text-zinc-500 truncate">{user?.email}</div>
          </div>
        </div>
        <button 
          onClick={signOut}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400 transition-all text-xs font-medium border border-transparent hover:border-rose-500/20"
        >
          <LogOut className="w-4 h-4" />
          Log Out
        </button>
      </div>
    </div>
  );
}
