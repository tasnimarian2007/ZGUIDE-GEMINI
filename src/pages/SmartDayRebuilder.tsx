import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  RotateCw, 
  Frown, 
  ArrowRight,
  BatteryLow,
  Target,
  Brain,
  CalendarCheck
} from 'lucide-react';
import { motion } from 'motion/react';
import { rebuildDay as getRebuildPlan } from '../services/gemini';

export default function SmartDayRebuilder() {
  const { user } = useAuth();
  const [reason, setReason] = useState('exhausted');
  const [missedTasks, setMissedTasks] = useState('');
  const [hoursLeft, setHoursLeft] = useState(2);
  const [loading, setLoading] = useState(false);
  const [rebuildResult, setRebuildResult] = useState<any>(null);

  const rebuildDay = async () => {
    if (!missedTasks) return;
    setLoading(true);
    try {
      const data = await getRebuildPlan(reason, missedTasks.split(',').map(t => t.trim()), hoursLeft);
      setRebuildResult(data);
    } catch (err) {
      console.error(err);
      alert('Failed to rebuild day');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <header>
        <h1 className="text-4xl font-serif italic text-white tracking-tight">Smart Day Rebuilder.</h1>
        <p className="text-zinc-500 mt-1 text-sm">Struggling to follow your plan? Let ZGuide rebuild it without the guilt.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
         <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2rem] space-y-8 shadow-2xl">
            <div className="flex items-center gap-4 justify-center py-4">
               <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
                  <Frown className="text-zinc-500 w-8 h-8" />
               </div>
               <ArrowRight className="text-zinc-800" />
               <div className="w-16 h-16 rounded-full bg-violet-600/20 flex items-center justify-center border border-violet-500/40">
                  <RotateCw className="text-violet-400 w-8 h-8 animate-spin-slow" />
               </div>
            </div>

            <div className="space-y-6">
               <div>
                  <label className="block text-xs font-semibold text-zinc-500 uppercase mb-3">What went wrong?</label>
                  <div className="grid grid-cols-2 gap-2">
                     {['Exhausted', 'Got Distracted', 'Too Difficult', 'Unexpected Event'].map(opt => (
                       <button
                        key={opt}
                        onClick={() => setReason(opt.toLowerCase())}
                        className={`py-3 px-4 rounded-xl border text-xs font-medium transition-all ${reason === opt.toLowerCase() ? 'bg-violet-600/10 border-violet-500 text-violet-400' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}
                       >
                         {opt}
                       </button>
                     ))}
                  </div>
               </div>

               <div>
                  <label className="block text-xs font-semibold text-zinc-500 uppercase mb-3">Missed Tasks / Topics</label>
                  <textarea 
                    placeholder="e.g. Algebra Chapter 2, Physics Lab Report..."
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl p-4 text-white text-sm h-24 focus:outline-none focus:ring-1 focus:ring-violet-500"
                    value={missedTasks}
                    onChange={(e) => setMissedTasks(e.target.value)}
                  />
               </div>

               <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-zinc-500 uppercase mb-3">Hours Left Today</label>
                    <input 
                      type="number" 
                      value={hoursLeft || 0}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setHoursLeft(isNaN(val) ? 0 : val);
                      }}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white"
                    />
                  </div>
                   <button 
                    onClick={rebuildDay}
                    disabled={loading || !missedTasks}
                    className="flex-1 bg-violet-600 hover:bg-violet-500 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50 mt-6"
                  >
                    {loading ? 'Rebuilding...' : 'Rebuild Plan'}
                  </button>
               </div>
            </div>
         </div>

         <div>
          {rebuildResult ? (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-8 h-full"
            >
              <div className="flex items-center gap-3 text-violet-400 border-b border-zinc-800 pb-6">
                <Brain className="w-6 h-6" />
                <h2 className="text-xl font-bold">New Strategy</h2>
              </div>

              <div className="space-y-6">
                 <div>
                    <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <BatteryLow className="w-4 h-4" /> Remaining Tonight
                    </h3>
                    <p className="text-zinc-300 text-sm leading-relaxed p-4 bg-zinc-800/40 rounded-2xl border border-zinc-800">
                      {rebuildResult.tonight}
                    </p>
                 </div>

                 <div>
                    <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                       <CalendarCheck className="w-4 h-4" /> Tomorrow's Shift
                    </h3>
                    <p className="text-zinc-300 text-sm italic">
                       {rebuildResult.tomorrowAdjustment}
                    </p>
                 </div>

                 <div className="pt-6 border-t border-zinc-800">
                    <div className="flex gap-4 items-start">
                       <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
                          <Target className="text-emerald-500 w-4 h-4" />
                       </div>
                       <p className="text-zinc-400 text-xs italic leading-relaxed">
                        "{rebuildResult.guiltFreeMessage}"
                       </p>
                    </div>
                 </div>
              </div>
            </motion.div>
          ) : (
            <div className="h-full bg-zinc-900/30 border border-zinc-800 rounded-3xl p-12 flex flex-col items-center justify-center text-center">
               <RotateCw className="text-zinc-800 w-16 h-16 mb-4 animate-spin-slow" />
               <h3 className="text-zinc-600 font-bold">Rebuild Station</h3>
               <p className="text-zinc-800 text-sm mt-2 max-w-xs">Failed day? It happens. ZGuide will help you pivot effectively.</p>
            </div>
          )}
         </div>
      </div>
    </div>
  );
}
