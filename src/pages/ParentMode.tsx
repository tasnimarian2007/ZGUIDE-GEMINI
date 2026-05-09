import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Shield, Loader2, AlertTriangle, TrendingUp, Brain, Heart, Activity, User, Info } from 'lucide-react';
import { cn } from '../lib/utils';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { generateParentalAdvice } from '../services/gemini';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

export default function ParentMode() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState('Your Student');
  const [empathyAdvice, setEmpathyAdvice] = useState<string>("Initializing parental intelligence channel...");
  const [summary, setSummary] = useState<string>("Synthesizing current biological trends...");
  const [healthIndex, setHealthIndex] = useState<string>("Balanced");
  const [actions, setActions] = useState<string[]>([
    "Validate effort before results",
    "Ensure hydration and rest",
    "Protect evening recovery time"
  ]);
  const [studyConsistency, setStudyConsistency] = useState<number>(0);
  const [weeklyData, setWeeklyData] = useState<any[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    async function fetchParentalInsights() {
      if (!user) return;
      setLoading(true);
      try {
        const name = user.displayName || user.email?.split('@')[0] || 'Student';
        setStudentName(name);

        const checkinsRef = collection(db, 'daily_checkins');
        const q = query(
          checkinsRef,
          where('user_id', '==', user.uid),
          orderBy('date', 'desc'),
          limit(7)
        );
        const snapshot = await getDocs(q);
        const checkins = snapshot.docs.map(doc => {
          const data = doc.data() as any;
          return {
            ...data,
            date: data.date instanceof Object && 'toDate' in data.date ? data.date.toDate() : new Date(data.date || Date.now())
          };
        });

        // 1. Calculate Weekly Pie Chart Data
        let totalSleep = 0;
        let totalStress = 0;
        let totalEnergy = 0;
        checkins.forEach(c => {
          totalSleep += c.sleep_hours || 7;
          totalStress += c.stress_level || 5;
          totalEnergy += c.energy_level || 5;
        });

        const count = checkins.length || 1;
        const avgSleepPercent = (totalSleep / (count * 9)) * 100; // Optimal 9h for student
        const avgStressPercent = (totalStress / (count * 10)) * 100;
        const avgEnergyPercent = (totalEnergy / (count * 10)) * 100;

        const newWeeklyData = [
          { name: 'Restoration', value: Math.round(avgSleepPercent), color: '#3b82f6' },
          { name: 'Mental Load', value: Math.round(avgStressPercent), color: '#f43f5e' },
          { name: 'Energy Reserve', value: Math.round(avgEnergyPercent), color: '#10b981' }
        ];
        setWeeklyData(newWeeklyData);

        // 2. Study Consistency Calculation
        let totalTasks = 0;
        let completedTasks = 0;
        const savedPlan = localStorage.getItem(`zguide_weekly_plan_${user.uid}`);
        if (savedPlan) {
          try {
            const planData = JSON.parse(savedPlan);
            planData.plan.forEach((day: any) => day.tasks.forEach((t: any) => {
              totalTasks++;
              if (t.isCompleted) completedTasks++;
            }));
          } catch (e) {
            console.error("Local study plan error:", e);
          }
        }
        const adherence = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        setStudyConsistency(adherence);

        // 3. Alerts
        const newAlerts = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const hasToday = checkins.some(c => {
          const d = new Date(c.date);
          d.setHours(0, 0, 0, 0);
          return d.getTime() === today.getTime();
        });

        if (!hasToday) {
          newAlerts.push({
            type: 'Input Gap',
            student: name,
            status: 'Engagement Needed',
            date: 'Today',
            color: 'bg-amber-500',
            icon: AlertTriangle,
            desc: `${name} hasn't logged their vitals today. Engagement is key to accurate AI modeling.`
          });
        }

        if (checkins.length > 0) {
          const latest = checkins[0];
          if (latest.stress_level > 8) {
            newAlerts.push({
              type: 'High Cognitive Load',
              student: name,
              status: 'Critical',
              date: 'Recent',
              color: 'bg-rose-500',
              icon: AlertTriangle,
              desc: `Elevated cortisol levels detected in ${name}'s last session. Avoid pressure-based communication.`
            });
          }
        }
        setAlerts(newAlerts);

        // 4. AI Parental Advice
        if (checkins.length > 0) {
          setAnalyzing(true);
          try {
            const metricsInput = {
              consistency: adherence,
              sleep: Math.round(totalSleep / count),
              stress: Math.round(totalStress / count),
              energy: Math.round(totalEnergy / count)
            };
            const advice = await generateParentalAdvice(name, metricsInput, checkins.slice(0, 3));
            setEmpathyAdvice(advice.empathyAdvice);
            setSummary(advice.summary);
            setHealthIndex(advice.healthIndex);
            setActions(advice.actions);
          } catch (e) {
            console.error("Parental AI failed:", e);
          } finally {
            setAnalyzing(false);
          }
        }

      } catch (err) {
        console.error("Error fetching parental data:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchParentalInsights();
  }, [user]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-vh-[60vh] space-y-4">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
        <p className="text-zinc-500 font-serif italic text-sm">Synchronizing parental oversight channels...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <header className="bg-zinc-900/50 border border-zinc-800 p-10 rounded-[2.5rem] relative overflow-hidden">
        <div className="absolute top-0 right-0 p-10 text-violet-500/5">
          <Shield className="w-64 h-64" />
        </div>
        <div className="relative z-10">
          <h1 className="text-4xl font-serif italic text-white tracking-tight flex items-center gap-4">
            <Shield className="w-10 h-10 text-violet-400" />
            Support Ecosystem.
          </h1>
          <p className="text-zinc-500 mt-2 text-sm max-w-lg">
            Empathetic monitoring for <span className="text-white font-bold">{studentName}</span>. Transitioning from management to mentorship.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-serif italic text-white text-xl">Biological Performance</h3>
              <div className="flex items-center gap-2 text-[10px] text-zinc-500 uppercase tracking-widest bg-zinc-900/50 px-3 py-1 rounded-full border border-zinc-800">
                <Activity size={12} className="text-emerald-500" /> 7-Day Trend
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="h-[250px] w-full">
                {weeklyData.some(d => d.value > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={weeklyData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {weeklyData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#111113', border: '1px solid #27272a', borderRadius: '12px' }}
                        itemStyle={{ color: '#fff', fontSize: '12px' }}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center border-2 border-dashed border-zinc-900 rounded-3xl">
                     <p className="text-[10px] text-zinc-600 uppercase tracking-widest">No Biometric Data</p>
                  </div>
                )}
              </div>
              <div className="space-y-6">
                 <div>
                   <h4 className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-3">Weekly Report Summary</h4>
                   <p className="text-sm text-zinc-400 leading-relaxed italic">
                     {analyzing ? (
                       <span className="flex items-center gap-2 text-violet-400">
                         <Loader2 size={12} className="animate-spin" /> Synthesizing data...
                       </span>
                     ) : (
                       summary || `${studentName} is building their biological profile. Complete more daily check-ins for detailed analysis.`
                     )}
                   </p>
                 </div>
                 <div className="flex gap-4">
                    <div className="flex-1 p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                       <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1">Health Index</span>
                       <span className={cn(
                         "text-xl font-serif",
                         healthIndex === 'Optimal' ? 'text-emerald-400' : 
                         healthIndex === 'Critical Reserve' ? 'text-rose-400' : 'text-white'
                       )}>{healthIndex}</span>
                    </div>
                    <div className="flex-1 p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                       <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1">Study Consistency</span>
                       <span className="text-xl font-serif text-white">{studyConsistency}%</span>
                    </div>
                 </div>
              </div>
            </div>
          </section>

          <section className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8">
            <h3 className="font-serif italic text-white text-xl mb-6">Cognitive Alerts</h3>
            <div className="space-y-4">
              {alerts.length > 0 ? alerts.map((alert, i) => (
                <div key={i} className="p-6 bg-zinc-900/40 border border-zinc-800 rounded-3xl group hover:border-zinc-700 transition-all">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className={cn("p-2 rounded-xl bg-opacity-10", alert.color.replace('bg-', 'bg-'))}>
                        <alert.icon className={cn("w-5 h-5", alert.color.replace('bg-', 'text-'))} />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-white">{alert.type}</h4>
                        <p className="text-[10px] text-zinc-400 uppercase tracking-widest mt-0.5">{alert.student} • {alert.date}</p>
                      </div>
                    </div>
                    <span className={cn("text-[10px] font-bold uppercase px-3 py-1 bg-zinc-900 rounded-lg border border-zinc-800", alert.color.replace('bg-', 'text-'))}>
                      {alert.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 pl-14 leading-relaxed italic">{alert.desc}</p>
                </div>
              )) : (
                <div className="text-center py-12 border-2 border-dashed border-zinc-900 rounded-[2rem]">
                  <TrendingUp className="w-8 h-8 text-zinc-700 mx-auto mb-4" />
                  <p className="text-zinc-500 font-serif italic text-sm">All biological markers are within standard deviations.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="space-y-6">
          <div className="bg-violet-600/5 border border-violet-500/20 rounded-[2rem] p-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
               <Brain size={120} />
            </div>
            <h3 className="text-violet-400 uppercase text-[10px] font-bold tracking-[0.2em] mb-6 flex items-center gap-2">
              <Brain size={16} className={cn(analyzing && "animate-pulse")} /> Advanced Empathy Guide
            </h3>
            <div className="space-y-6 relative z-10">
               <div className="p-5 bg-zinc-900/80 border border-zinc-800 rounded-3xl min-h-[100px] flex items-center">
                 <p className="text-xs text-white italic leading-relaxed font-serif">
                   {analyzing ? (
                     <span className="text-zinc-500">Decrypting student cognitive states for parental calibration...</span>
                   ) : (
                     `"${empathyAdvice}"`
                   )}
                 </p>
               </div>
               <div className="space-y-4">
                  <h4 className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">Recommended Actions</h4>
                  <ul className="space-y-3">
                    {actions.map((action, i) => (
                      <ActionItem key={i} text={action} />
                    ))}
                  </ul>
               </div>
            </div>
          </div>

          <div className="bg-[#111113] border border-zinc-800 rounded-[2rem] p-8">
            <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-6 flex items-center gap-2">
              <Info size={14} /> Philosophy of Oversight
            </h3>
            <p className="text-xs text-zinc-500 leading-relaxed italic">
              ZGuide's Parent Mode is built on the principle that <span className="text-white">pressure reduces capacity</span>. By monitoring biological trends rather than just outcomes, you help your student stay in the "Optimal Zone" for high-performance learning.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function ActionItem({ text }: { text: string }) {
  return (
    <li className="flex items-center gap-3 text-xs text-zinc-400 group">
      <div className="w-1.5 h-1.5 rounded-full bg-violet-600 transition-all group-hover:scale-150" />
      {text}
    </li>
  );
}
