import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Timer, 
  Play, 
  Pause, 
  RotateCcw, 
  Zap, 
  Moon, 
  Sun, 
  Coffee, 
  Brain,
  Sparkles,
  Target,
  CheckCircle2
} from 'lucide-react';
import { cn } from '../lib/utils';

type Aura = 'deep-space' | 'zen-garden' | 'library' | 'cyberpunk';

export default function SelfStudy() {
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [aura, setAura] = useState<Aura>('deep-space');
  const [sessionGoal, setSessionGoal] = useState('');

  const [customTime, setCustomTime] = useState('25');

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setIsActive(false);
      if (timerRef.current) clearInterval(timerRef.current);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, timeLeft]);

  const toggleTimer = () => setIsActive(!isActive);
  
  const resetTimer = () => {
    setIsActive(false);
    setTimeLeft(parseInt(customTime) * 60);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const setPreset = (mins: number) => {
    setIsActive(false);
    setCustomTime(mins.toString());
    setTimeLeft(mins * 60);
  };

  const auraConfigs: Record<Aura, { bg: string, accent: string, label: string, icon: any }> = {
    'deep-space': { bg: 'bg-[#050505]', accent: 'text-violet-500', label: 'Deep Space', icon: Moon },
    'zen-garden': { bg: 'bg-[#0a0f0a]', accent: 'text-emerald-500', label: 'Zen Garden', icon: Brain },
    'library': { bg: 'bg-[#0f0a05]', accent: 'text-amber-600', label: 'Classic Library', icon: Coffee },
    'cyberpunk': { bg: 'bg-[#0a050f]', accent: 'text-fuchsia-500', label: 'Cyber Focus', icon: Zap }
  };

  const currentAura = auraConfigs[aura];

  return (
    <div className={cn("min-h-screen transition-colors duration-1000 relative overflow-hidden flex flex-col", currentAura.bg)}>
      {/* Dynamic Background Elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className={cn("absolute top-[-10%] left-[-10%] w-[40%] h-[40%] blur-[120px] opacity-20 rounded-full transition-colors duration-1000", currentAura.accent.replace('text-', 'bg-'))} />
        <div className={cn("absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] blur-[120px] opacity-20 rounded-full transition-colors duration-1000", currentAura.accent.replace('text-', 'bg-'))} />
      </div>

      <header className="relative z-10 p-8 flex justify-between items-center">
        <div className="flex items-center gap-4">
           <div className="p-3 bg-white/5 border border-white/10 rounded-2xl">
              <Timer className={currentAura.accent} />
           </div>
           <div>
              <h1 className="text-xl font-serif italic text-white leading-none">Self Study Hub.</h1>
              <p className="text-zinc-500 text-[10px] uppercase font-bold tracking-widest mt-1">Focus Mode Active</p>
           </div>
        </div>

        <div className="flex items-center gap-4 bg-white/5 border border-white/10 p-1.5 rounded-2xl backdrop-blur-md">
           {(['deep-space', 'zen-garden', 'library', 'cyberpunk'] as Aura[]).map((a) => {
             const Config = auraConfigs[a];
             return (
               <button
                 key={a}
                 onClick={() => {
                   setAura(a);
                 }}
                 className={cn(
                   "p-2.5 rounded-xl transition-all relative group",
                   aura === a ? "bg-white/10 text-white" : "text-zinc-500 hover:text-zinc-300"
                 )}
               >
                 <Config.icon size={18} />
                 <span className="absolute bottom-[-30px] left-1/2 -translate-x-1/2 text-[8px] uppercase font-bold tracking-widest opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-zinc-900 px-2 py-1 rounded">
                    {Config.label}
                 </span>
               </button>
             );
           })}
        </div>
      </header>

      <main className="flex-1 relative z-10 flex flex-col items-center justify-center p-8">
        <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
           {/* Left Sidebar Info */}
           <div className="md:col-span-3 space-y-8 order-2 md:order-1">
              <div className="space-y-4">
                 <h3 className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest flex items-center gap-2">
                    <Target size={14} className={currentAura.accent} />
                    Active Intention
                 </h3>
                 <textarea 
                   value={sessionGoal}
                   onChange={(e) => setSessionGoal(e.target.value)}
                   placeholder="What are we mastering today?"
                   className="w-full bg-white/5 border border-white/10 rounded-none p-4 text-sm text-white focus:outline-none focus:border-white/20 h-32 resize-none placeholder:text-zinc-700 font-serif italic"
                 />
              </div>

              <div className="space-y-4">
                 <h3 className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Global Presets</h3>
                 <div className="grid grid-cols-1 gap-2">
                    <PresetBtn mins={25} label="Focus Pulse" sub="25m" onClick={() => setPreset(25)} active={customTime === '25'} />
                    <PresetBtn mins={50} label="Deep Flow" sub="50m" onClick={() => setPreset(50)} active={customTime === '50'} />
                    <PresetBtn mins={15} label="Power Revision" sub="15m" onClick={() => setPreset(15)} active={customTime === '15'} />
                 </div>
              </div>
           </div>

           {/* Main Timer Display */}
           <div className="md:col-span-6 flex flex-col items-center justify-center order-1 md:order-2">
              <div className="relative group">
                 {/* Progress Ring Background */}
                 <svg className="w-80 h-80 -rotate-90">
                    <circle 
                      cx="160" cy="160" r="150" 
                      className="fill-none stroke-white/5" 
                      strokeWidth="2" 
                    />
                    <motion.circle 
                      cx="160" cy="160" r="150" 
                      className={cn("fill-none stroke-current transition-colors duration-1000", currentAura.accent)}
                      strokeWidth="4" 
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: timeLeft / (parseInt(customTime) * 60) }}
                    />
                 </svg>

                 <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <AnimatePresence mode="wait">
                       <motion.div 
                         key={timeLeft}
                         initial={{ opacity: 0, scale: 0.9 }}
                         animate={{ opacity: 1, scale: 1 }}
                         className="text-8xl md:text-9xl font-mono text-white tracking-tighter"
                       >
                         {formatTime(timeLeft)}
                       </motion.div>
                    </AnimatePresence>
                    <div className="flex gap-6 mt-8">
                       <button 
                         onClick={toggleTimer}
                         className={cn(
                           "w-16 h-16 rounded-full flex items-center justify-center transition-all bg-white text-black active:scale-90",
                           isActive ? "bg-white/10 text-white border border-white/20" : "hover:bg-white/90"
                         )}
                       >
                          {isActive ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                       </button>
                       <button 
                         onClick={resetTimer}
                         className="w-16 h-16 rounded-full flex items-center justify-center bg-white/5 border border-white/10 text-white hover:bg-white/10 active:scale-90 transition-all"
                       >
                          <RotateCcw size={24} />
                       </button>
                    </div>
                 </div>
              </div>
           </div>

            {/* Stats & Tips */}
            <div className="md:col-span-3 space-y-8 order-3">
               <div className="bg-white/5 border border-white/10 rounded-none p-8 space-y-8 backdrop-blur-xl relative overflow-hidden group/card shadow-2xl">
                  {/* Subtle Glow Overlay */}
                  <div className={cn("absolute inset-0 opacity-5 transition-opacity duration-1000 bg-white/5")} />
                  
                  <div className="space-y-6 relative z-10">
                     <div className="flex items-center justify-between">
                        <h4 className="text-[10px] uppercase font-bold text-zinc-500 tracking-[0.2em] flex items-center gap-2">
                           <Target size={12} className={currentAura.accent} />
                           System Status
                        </h4>
                        <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[8px] font-bold uppercase tracking-widest text-zinc-400">
                           Optimized
                        </div>
                     </div>
                     
                     <div className="p-4 bg-white/5 border border-white/10 rounded-none">
                        <div className="flex flex-col gap-1.5">
                           <span className="text-zinc-500 text-[9px] font-bold uppercase tracking-widest opacity-60">Session Mode</span>
                           <span className="text-sm font-serif italic text-white">{currentAura.label}</span>
                        </div>
                     </div>
                  </div>
               </div>

              <div className="p-6 space-y-4">
                 <div className="flex items-center gap-2 text-zinc-400">
                    <Sparkles className="w-4 h-4" />
                    <span className="text-[10px] uppercase font-bold tracking-widest">Pro Focus Tip</span>
                 </div>
                 <p className="text-[11px] text-zinc-500 leading-relaxed italic">
                    "Cognitive scientists recommend 50-minute deep work cycles followed by a 10-minute non-digital reset."
                 </p>
              </div>

              <div className="p-6 bg-white/5 border border-white/10 rounded-none space-y-3">
                 <div className="flex items-center gap-2 text-violet-400">
                    <Zap size={16} />
                    <span className="text-[10px] uppercase font-bold tracking-widest">Energy Sync</span>
                 </div>
                 <p className="text-[10px] text-zinc-500">Your bio-vitals suggest highest concentration in the next 90 minutes. Make it count.</p>
              </div>
           </div>
        </div>
      </main>

      <footer className="relative z-10 p-8 flex justify-center pb-12">
        <div className="flex items-center gap-8 text-[10px] uppercase font-bold tracking-[0.3em] text-zinc-600">
           <span>No-Distraction Mode</span>
           <div className="w-1 h-1 rounded-full bg-zinc-800" />
           <span>Theme: {currentAura.label}</span>
           <div className="w-1 h-1 rounded-full bg-zinc-800" />
           <span>ZGuide Flow v4.0</span>
        </div>
      </footer>
    </div>
  );
}

function PresetBtn({ mins, label, sub, onClick, active }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center justify-between p-4 rounded-none border transition-all text-left",
        active 
          ? "bg-white/10 border-white/20 text-white" 
          : "bg-white/5 border-white/5 text-zinc-500 hover:border-white/10 hover:text-white"
      )}
    >
       <div>
          <div className="text-[10px] font-bold uppercase tracking-widest">{label}</div>
          <div className="text-xs font-serif italic mt-0.5">{sub} session</div>
       </div>
       <ChevronRight size={14} className="opacity-20" />
    </button>
  );
}

function ChevronRight({ size, className }: { size: number, className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
