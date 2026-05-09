import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  TrendingUp, 
  BarChart3, 
  Target, 
  Calendar, 
  Download, 
  Loader2, 
  ShieldCheck, 
  Zap, 
  Flame, 
  Trophy,
  Brain,
  Timer
} from 'lucide-react';
import { cn } from '../lib/utils';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { useFocusTracker } from '../lib/focusTracker';
import { generateProgressAnalysis } from '../services/gemini';
import { 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis
} from 'recharts';

export default function Progress() {
  const { user } = useAuth();
  const focusData = useFocusTracker(user?.uid);
  const [performanceData, setPerformanceData] = useState<any[]>([]);
  const [subjectData, setSubjectData] = useState<any[]>([]);
  const [radarData, setRadarData] = useState<any[]>([]);
  const [metrics, setMetrics] = useState({
    accuracy: '0%',
    focusTime: '0h',
    adherence: '0%',
    accuracyTrend: '+0%',
    focusTrend: '+0h',
    adherenceTrend: '+0%',
    adherenceNegative: false,
    streak: 0
  });
  const [aiAnalysis, setAiAnalysis] = useState<{ analysis: string, netEfficiency: number } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      if (!user) return;
      setLoading(true);
      try {
        const checkinsRef = collection(db, 'daily_checkins');
        const q = query(
          checkinsRef,
          where('user_id', '==', user.uid),
          orderBy('date', 'desc'),
          limit(10)
        );
        const snapshot = await getDocs(q);
        const checkins = snapshot.docs.map(doc => {
          const data = doc.data() as any;
          return {
            ...data,
            date: data.date instanceof Object && 'toDate' in data.date ? data.date.toDate() : new Date(data.date || Date.now())
          };
        }).reverse();

        // 1. PERFORMANCE CHART DATA
        const transformedPerformance = checkins.map(c => {
          const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(c.date);
          const energyValue = typeof c.energy_level === 'number' ? c.energy_level : (c.energy_level === 'high' ? 90 : c.energy_level === 'moderate' ? 60 : 30);
          const pressureValue = typeof c.study_pressure === 'number' ? c.study_pressure : 5;
          const focusScore = Math.min(100, Math.max(0, (energyValue + (10 - pressureValue) * 10) / 2));

          return {
            name: dayName,
            focus: Math.round(focusScore),
            health: c.health_score || 70
          };
        });
        setPerformanceData(transformedPerformance);

        // 2. RADAR CHART DATA (Cognitive Balance)
        let newRadarData = [
          { subject: 'Memory', A: 85, fullMark: 100 },
          { subject: 'Attention', A: 70, fullMark: 100 },
          { subject: 'Energy', A: 60, fullMark: 100 },
          { subject: 'Stability', A: 50, fullMark: 100 },
          { subject: 'Logic', A: 75, fullMark: 100 },
        ];

        if (checkins.length > 0) {
          const latest = checkins[checkins.length - 1];
          newRadarData = [
            { subject: 'Memory', A: 85, fullMark: 100 },
            { subject: 'Attention', A: Math.min(100, (latest.sleep_hours || 7) * 10), fullMark: 100 },
            { subject: 'Energy', A: Math.min(100, (latest.energy_level || 5) * 10), fullMark: 100 },
            { subject: 'Stability', A: Math.max(0, 100 - (latest.stress_level || 5) * 10), fullMark: 100 },
            { subject: 'Logic', A: 75, fullMark: 100 },
          ];
        }
        setRadarData(newRadarData);

        // 3. SUBJECT DATA
        const subjectsRef = collection(db, 'study_subjects');
        const subSnapshot = await getDocs(query(subjectsRef, where('user_id', '==', user.uid)));
        const subjects = subSnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            subject: data.subject_name?.substring(0, 4) || 'Unkn',
            score: data.prep_level === 'Advanced' ? 85 : data.prep_level === 'Intermediate' ? 60 : 35
          };
        });
        setSubjectData(subjects.length > 0 ? subjects : [
          { subject: 'Math', score: 45 },
          { subject: 'Phys', score: 82 },
          { subject: 'Chem', score: 60 }
        ]);

        // 4. AGGREGATE METRICS
        const weaknessRef = collection(db, 'weakness_topics');
        const weakSnapshot = await getDocs(query(weaknessRef, where('user_id', '==', user.uid)));
        const avgAccuracy = weakSnapshot.docs.length > 0 
          ? Math.round(weakSnapshot.docs.reduce((acc, d) => acc + (d.data().average_score || 0), 0) / weakSnapshot.docs.length)
          : 0;

        const firestoreHours = checkins.reduce((acc: number, c: any) => acc + (c.study_hours || 0), 0);
        const liveHoursTotal = parseFloat(focusData.totalHours);
        const totalHours = firestoreHours + liveHoursTotal;
        
        let totalTasks = 0;
        let completedTasks = 0;
        const savedPlan = localStorage.getItem(`zguide_weekly_plan_${user.uid}`);
        if (savedPlan) {
          try {
            const plan = JSON.parse(savedPlan);
            plan.plan.forEach((day: any) => day.tasks.forEach((t: any) => {
              totalTasks++;
              if (t.isCompleted) completedTasks++;
            }));
          } catch (e) { console.error(e); }
        }
        const adherencePercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        const newMetrics = {
          accuracy: `${avgAccuracy}%`,
          focusTime: `${totalHours}h`,
          adherence: `${adherencePercent}%`,
          accuracyTrend: avgAccuracy > 70 ? '+5%' : '+12%',
          focusTrend: `+${(totalHours / 7).toFixed(1)}h/avg`,
          adherenceTrend: adherencePercent > 80 ? '+4%' : '-8%',
          adherenceNegative: adherencePercent < 70 && adherencePercent > 0,
          streak: checkins.length
        };
        setMetrics(newMetrics);

        // 5. AI ANALYSIS
        if (checkins.length > 0 || subjects.length > 0) {
          setAnalyzing(true);
          try {
            const analysis = await generateProgressAnalysis(newMetrics, transformedPerformance, newRadarData || []);
            setAiAnalysis(analysis);
          } catch (e) {
            console.error("AI Analysis failed:", e);
          } finally {
            setAnalyzing(false);
          }
        }

      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
        <p className="text-zinc-500 font-serif italic text-sm text-center">Deconstructing your synaptic growth patterns...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <header className="flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-serif italic text-white tracking-tight">Intelligence Report.</h1>
          <p className="text-zinc-500 mt-1 text-sm italic">Deep mapping of your preparation level and cognitive fatigue.</p>
        </div>
        <button className="hidden md:flex items-center gap-2 px-6 py-2.5 bg-[#111113] border border-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-all text-xs font-bold uppercase tracking-widest">
           <Download className="w-4 h-4" /> Export Ledger
        </button>
      </header>

      {/* Hero Analytics Row (Creative Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-serif italic text-white text-xl">Wellness & Focus Correlation</h3>
              <div className="flex gap-4">
                <LegendItem color="bg-violet-400" label="Focus" />
                <LegendItem color="bg-emerald-400" label="Bio-Sync" />
              </div>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={performanceData}>
                  <defs>
                    <linearGradient id="colorFocus" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorHealth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="name" stroke="#52525b" fontSize={10} axisLine={false} tickLine={false} dy={10} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#111113', border: '1px solid #27272a', borderRadius: '12px' }}
                    itemStyle={{ fontSize: '10px', textTransform: 'uppercase' }}
                  />
                  <Area type="monotone" dataKey="focus" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorFocus)" />
                  <Area type="monotone" dataKey="health" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorHealth)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8">
                <h3 className="font-serif italic text-white text-xl mb-8">Cognitive Balance</h3>
                <div className="h-64">
                   <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                         <PolarGrid stroke="#27272a" />
                         <PolarAngleAxis dataKey="subject" stroke="#71717a" fontSize={10} />
                         <Radar
                            name="Capacity"
                            dataKey="A"
                            stroke="#8b5cf6"
                            fill="#8b5cf6"
                            fillOpacity={0.4}
                         />
                      </RadarChart>
                   </ResponsiveContainer>
                </div>
             </section>

             <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 flex flex-col">
                <h3 className="font-serif italic text-white text-xl mb-4">Mastery Heatmap</h3>
                <div className="flex-1 grid grid-cols-7 grid-rows-4 gap-2">
                   {Array.from({ length: 28 }).map((_, i) => (
                     <div 
                      key={i} 
                      className={cn(
                        "rounded-md border border-white/5",
                        i < metrics.streak ? "bg-violet-600/40" : i < metrics.streak + 5 ? "bg-violet-600/10" : "bg-zinc-900"
                      )}
                      title={`Activity Level: ${i < metrics.streak ? 'High' : 'None'}`}
                     />
                   ))}
                </div>
                <div className="mt-4 flex justify-between items-center text-[8px] uppercase font-bold tracking-widest text-zinc-500">
                   <span>Consistency Grid</span>
                   <span>Last 28 Days</span>
                </div>
             </section>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-8">
           <section className="bg-violet-600/5 border border-violet-500/20 rounded-[2.5rem] p-8 space-y-6 min-h-[300px] flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex items-center gap-3 text-violet-400">
                  <Brain size={24} className={cn(analyzing && "animate-pulse")} />
                  <h2 className="text-xl font-serif italic text-white flex items-center gap-2">
                    AI Analysis
                    {analyzing && <Loader2 size={14} className="animate-spin text-violet-500" />}
                  </h2>
                </div>
                <div className="relative">
                  <p className="text-sm text-zinc-400 leading-relaxed italic">
                    {aiAnalysis ? (
                      `"${aiAnalysis.analysis}"`
                    ) : analyzing ? (
                      "Synthesizing your cognitive performance data and mapping stability trends..."
                    ) : (
                      "Your cognitive mapping is in progress. Complete more daily check-ins to unlock deep intelligence insights."
                    )}
                  </p>
                </div>
              </div>
              <div className="pt-6 border-t border-violet-500/10 flex items-center justify-between mt-auto">
                 <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest leading-none">Net Efficiency</div>
                 <div className="text-2xl font-serif italic text-white leading-none">
                   {aiAnalysis ? `${aiAnalysis.netEfficiency}%` : '--%'}
                 </div>
              </div>
           </section>

           <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-6">
              <h3 className="text-zinc-500 uppercase text-[10px] tracking-[0.2em] mb-2 font-bold">Milestones Reached</h3>
              <div className="space-y-4">
                 <Milestone icon={Flame} color="text-rose-400" title="7-Day Streak" status="Unlocked" />
                 <Milestone icon={ShieldCheck} color="text-emerald-400" title="Deep Focus Era" status={metrics.streak >= 3 ? "Unlocked" : "Locked"} />
                 <Milestone icon={Trophy} color="text-amber-400" title="Accuracy Elite" status={parseInt(metrics.accuracy) > 80 ? "Unlocked" : "In Progress"} />
              </div>
           </section>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
         <AchievementCard icon={Target} title="Average Accuracy" value={metrics.accuracy} trend={metrics.accuracyTrend} />
         <AchievementCard icon={Zap} title="Focus Threshold" value={metrics.focusTime} trend={metrics.focusTrend} />
         <AchievementCard icon={Calendar} title="Execution Velocity" value={metrics.adherence} trend={metrics.adherenceTrend} negative={metrics.adherenceNegative} />
      </div>
    </div>
  );
}

function LegendItem({ color, label }: any) {
  return (
    <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-zinc-500">
      <span className={cn("w-2 h-2 rounded-full", color)} /> {label}
    </div>
  );
}

function Milestone({ icon: Icon, color, title, status }: any) {
  const isLocked = status === 'Locked';
  return (
    <div className={cn("flex items-center justify-between p-4 bg-zinc-900 border border-zinc-800 rounded-2xl", isLocked && 'opacity-40')}>
       <div className="flex items-center gap-3">
          <Icon size={18} className={color} />
          <span className="text-xs text-white font-serif italic">{title}</span>
       </div>
       <span className="text-[8px] uppercase font-bold tracking-widest text-zinc-500">{status}</span>
    </div>
  );
}

function AchievementCard({ icon: Icon, title, value, trend, negative }: any) {
  return (
    <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2.5rem] group hover:border-zinc-700 transition-all">
       <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-6 group-hover:bg-zinc-800 transition-colors">
          <Icon className="w-6 h-6" />
       </div>
       <div>
          <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-2">{title}</div>
          <div className="flex items-baseline gap-3">
             <span className="text-3xl font-serif italic text-white">{value}</span>
             <span className={cn("text-[10px] font-bold", negative ? "text-rose-400" : "text-emerald-400")}>{trend}</span>
          </div>
       </div>
    </div>
  );
}
