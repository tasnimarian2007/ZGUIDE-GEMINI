import React, { useState } from 'react';
import { motion } from 'motion/react';
import { User, Bell, Trash2, LogOut, Shield, Check, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { updateProfile } from 'firebase/auth';
import { collection, query, where, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { cn } from '../lib/utils';

export default function Settings() {
  const { user, signOut } = useAuth();
  const [name, setName] = useState(user?.displayName || '');
  const [updating, setUpdating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Settings State
  const [notifications, setNotifications] = useState({
    burnout: true,
    exams: true,
    weekly: false,
    smartDay: true
  });

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setUpdating(true);
    setMessage(null);
    try {
      await updateProfile(user, { displayName: name });
      setMessage({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to update profile.' });
    } finally {
      setUpdating(false);
    }
  };

  const handleResetData = async () => {
    if (!user) return;
    const confirm = window.confirm("Are you ABSOLUTELY sure? This will delete all your check-ins, study plans, and progress data forever.");
    if (!confirm) return;

    setResetting(true);
    try {
      const collections = [
        'daily_checkins',
        'study_subjects',
        'study_plans',
        'study_tasks',
        'weaknesses',
        'notes'
      ];

      for (const colName of collections) {
        const q = query(collection(db, colName), where('user_id', '==', user.uid));
        const snap = await getDocs(q);
        const batch = writeBatch(db);
        snap.docs.forEach(doc => batch.delete(doc.ref));
        await batch.commit();
      }

      setMessage({ type: 'success', text: 'Data reset successful. Logging out...' });
      setTimeout(() => {
        signOut();
      }, 2000);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to reset data.' });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <header>
        <h1 className="text-4xl font-serif italic text-white tracking-tight">Settings.</h1>
        <p className="text-zinc-500 mt-1 text-sm italic">Configure your profile and application preferences.</p>
      </header>

      {message && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "p-4 rounded-2xl flex items-center gap-3 text-sm font-medium",
            message.type === 'success' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
          )}
        >
          {message.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Section */}
        <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-6">
          <div className="flex items-center gap-3 text-white">
            <User className="w-5 h-5 text-violet-400" />
            <h2 className="text-xl font-serif italic">Your Profile</h2>
          </div>
          
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest pl-1">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="w-full bg-zinc-900/50 border border-zinc-800 rounded-2xl px-5 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500 transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest pl-1">Email Address</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full bg-zinc-900/10 border border-zinc-800/30 rounded-2xl px-5 py-3 text-sm text-zinc-500 cursor-not-allowed"
              />
            </div>
            <button
              type="submit"
              disabled={updating}
              className="w-full py-3 bg-violet-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-violet-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {updating ? <Loader2 className="animate-spin w-4 h-4" /> : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Notifications Section */}
        <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-6">
          <div className="flex items-center gap-3 text-white">
            <Bell className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-serif italic">Notifications</h2>
          </div>
          
          <div className="space-y-4">
            <ToggleItem 
              label="Critical Burnout Alerts" 
              active={notifications.burnout} 
              onChange={() => setNotifications(n => ({ ...n, burnout: !n.burnout }))}
            />
            <ToggleItem 
              label="Exam Result Sync" 
              active={notifications.exams} 
              onChange={() => setNotifications(n => ({ ...n, exams: !n.exams }))}
            />
            <ToggleItem 
              label="Weekly Summary Report" 
              active={notifications.weekly} 
              onChange={() => setNotifications(n => ({ ...n, weekly: !n.weekly }))}
            />
            <ToggleItem 
              label="Smart Day Recommendations" 
              active={notifications.smartDay} 
              onChange={() => setNotifications(n => ({ ...n, smartDay: !n.smartDay }))}
            />
          </div>
          <p className="text-[10px] text-zinc-500 italic leading-relaxed pt-4 border-t border-zinc-800/50">
            These settings control the biological alerts pushed to your Parent Mode and mobile notifications.
          </p>
        </section>

        {/* System & Privacy */}
        <section className="md:col-span-2 bg-rose-500/5 border border-rose-500/10 rounded-[2.5rem] p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-rose-500">
                <Trash2 className="w-6 h-6" />
                <h2 className="text-2xl font-serif italic">Danger Zone</h2>
              </div>
              <p className="text-zinc-500 text-sm max-w-xl">
                Resetting your data will permanently delete all records of your study progress, health check-ins, and AI-generated plans. This action cannot be undone.
              </p>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={handleResetData}
                disabled={resetting}
                className="px-8 py-3 bg-zinc-900 border border-rose-500/30 text-rose-500 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-rose-500/10 transition-all flex items-center justify-center gap-2"
              >
                {resetting ? <Loader2 className="animate-spin w-4 h-4" /> : <Trash2 size={14} />}
                Reset All Data
              </button>
              <button
                onClick={() => signOut()}
                className="px-8 py-3 bg-rose-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-rose-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-600/20"
              >
                <LogOut size={14} />
                Logout
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function ToggleItem({ label, active, onChange }: { label: string, active: boolean, onChange: () => void }) {
  return (
    <div className="flex items-center justify-between py-2">
       <span className="text-sm text-zinc-400">{label}</span>
       <button 
        onClick={onChange}
        className={cn(
          "w-12 h-6 rounded-full transition-all relative cursor-pointer",
          active ? "bg-violet-600" : "bg-zinc-800"
        )}
       >
          <div className={cn(
            "w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all",
            active ? "left-7" : "left-1"
          )} />
       </button>
    </div>
  );
}
