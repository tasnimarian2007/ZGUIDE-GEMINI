import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { useAuth } from '../contexts/AuthContext';
import { 
  AlertTriangle, 
  Flame, 
  BookOpen, 
  Clock, 
  LayoutList,
  Sparkles,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { motion } from 'motion/react';
import { generateEmergencyPlan } from '../services/gemini';

export default function EmergencyExamMode() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [hoursAvailable, setHoursAvailable] = useState(6);
  const [confidence, setConfidence] = useState(50);
  const [loading, setLoading] = useState(false);
  const [emergencyPlan, setEmergencyPlan] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      const path = 'study_subjects';
      try {
        const q = query(collection(db, path), where('user_id', '==', user.uid));
        const snap = await getDocs(q);
        setSubjects(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    };
    fetchData();
  }, [user]);

  const generatePlan = async () => {
    setLoading(true);
    try {
      const subject = subjects.find(s => s.id === selectedSubject);
      const data = await generateEmergencyPlan(
        subject?.subject_name || 'General',
        subject?.exam_date || new Date().toISOString(),
        hoursAvailable,
        confidence
      );
      setEmergencyPlan(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <header className="bg-rose-950/10 border border-rose-900/20 p-10 rounded-3xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 text-rose-500/5 transition-opacity duration-700 group-hover:opacity-10">
          <AlertTriangle className="w-56 h-56" />
        </div>
        <div className="relative z-10">
          <h1 className="text-4xl font-serif italic text-rose-500 tracking-tight flex items-center gap-4">
            <Flame className="w-10 h-10" />
            Emergency Exam Mode
          </h1>
          <p className="text-rose-400/60 mt-3 max-w-md text-sm leading-relaxed italic">Running out of time? ZGuide will prioritize high-yield topics and skip the fluff to save your grade.</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl space-y-6">
             <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase mb-2">Target Subject</label>
                <select 
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white focus:outline-none"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                >
                  <option value="">Select a subject...</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.subject_name}</option>)}
                </select>
             </div>

             <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase mb-2">Available Hours</label>
                <input 
                  type="range" min="1" max="24" 
                  value={hoursAvailable}
                  onChange={(e) => setHoursAvailable(parseInt(e.target.value))}
                  className="w-full accent-red-500 h-1.5 bg-zinc-800 rounded-lg appearance-none mb-2"
                />
                <div className="text-center font-mono text-white">{hoursAvailable} Hours</div>
             </div>

             <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase mb-2">Current Confidence</label>
                <div className="flex justify-between gap-1">
                  {[...Array(5)].map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setConfidence((i + 1) * 20)}
                      className={`flex-1 h-2 rounded-full transition-all ${confidence > i * 20 ? 'bg-red-500' : 'bg-zinc-800'}`}
                    />
                  ))}
                </div>
                <div className="text-[10px] text-zinc-500 mt-2 text-center uppercase tracking-widest">{confidence}% Prepared</div>
             </div>

             <button 
              onClick={generatePlan}
              disabled={!selectedSubject || loading}
              className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-4 rounded-2xl shadow-lg shadow-red-600/20 transition-all disabled:opacity-50"
             >
                {loading ? 'Crunching Numbers...' : 'Generate Crisis Plan'}
             </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          {emergencyPlan ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden"
            >
              <div className="p-6 border-b border-zinc-800 bg-zinc-800/20 flex items-center justify-between">
                <h2 className="font-bold text-white flex items-center gap-2">
                  <Zap className="text-amber-400 w-5 h-5" />
                  Your Crash Strategy
                </h2>
                <div className="text-[10px] bg-red-500/10 text-red-400 px-2 py-1 rounded border border-red-500/20 font-bold uppercase">High Priority</div>
              </div>
              
              <div className="p-8 space-y-8">
                <div>
                   <h3 className="text-xs font-bold text-zinc-500 mb-4 uppercase tracking-widest flex items-center gap-2">
                     <LayoutList className="w-4 h-4" />
                     The Plan
                   </h3>
                   <div className="space-y-3">
                      {emergencyPlan.plan?.map((item: any, idx: number) => (
                        <div key={idx} className="flex gap-4 group">
                          <div className="flex flex-col items-center">
                            <div className="w-6 h-6 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[10px] font-bold text-zinc-500 group-hover:bg-red-500 group-hover:border-red-400 group-hover:text-white transition-colors">{idx + 1}</div>
                            {idx < (emergencyPlan.plan?.length || 0) - 1 && <div className="w-px h-full bg-zinc-800 my-1" />}
                          </div>
                          <div className="pb-4">
                            <p className="text-zinc-300 text-sm leading-relaxed">{item}</p>
                          </div>
                        </div>
                      ))}
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                   <div className="p-4 bg-zinc-800/40 rounded-2xl border border-zinc-800">
                      <h4 className="text-xs font-bold text-emerald-400 mb-3 flex items-center gap-2">
                        <Target className="w-4 h-4" /> High Yield
                      </h4>
                      <div className="space-y-2">
                        {emergencyPlan.highPriority?.map((p: string, i: number) => (
                          <div key={i} className="text-xs text-white flex items-center gap-2">
                            <div className="w-1 h-1 bg-emerald-500 rounded-full" /> {p}
                          </div>
                        ))}
                      </div>
                   </div>
                    <div className="p-4 bg-zinc-800/40 rounded-2xl border border-zinc-800">
                      <h4 className="text-xs font-bold text-zinc-500 mb-3 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" /> Skip These
                      </h4>
                      <div className="space-y-2 opacity-50">
                        {emergencyPlan.skip?.map((p: string, i: number) => (
                          <div key={i} className="text-xs text-zinc-400 line-through truncate">
                             {p}
                          </div>
                        ))}
                      </div>
                   </div>
                </div>

                <div className="p-6 bg-red-600/5 border border-red-500/20 rounded-2xl">
                   <p className="text-xs text-red-400 italic">
                     <strong>AI Reality Check:</strong> {emergencyPlan.healthAdvice}
                   </p>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="h-full min-h-[400px] bg-zinc-900/30 border-2 border-dashed border-zinc-800 rounded-3xl flex flex-col items-center justify-center p-12 text-center">
              <BookOpen className="text-zinc-800 w-16 h-16 mb-4" />
              <h3 className="text-zinc-600 font-bold">Waiting for Input</h3>
              <p className="text-zinc-700 text-sm mt-2">Select a subject and available time to generate your prioritized plan.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const Target = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
  </svg>
)
