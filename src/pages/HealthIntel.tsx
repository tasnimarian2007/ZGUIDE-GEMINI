import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { useAuth } from '../contexts/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Heart, 
  Activity, 
  Brain, 
  Droplets, 
  Zap, 
  ShieldAlert, 
  CloudSun, 
  Thermometer, 
  Wind, 
  Moon, 
  Utensils, 
  Dumbbell, 
  Lightbulb,
  CloudRain,
  Sun,
  Snowflake,
  Info,
  Quote
} from 'lucide-react';
import { cn } from '../lib/utils';
import { analyzeBurnout as getBurnoutAnalysis, getHealthIntelligence } from '../services/gemini';

export default function HealthIntel() {
  const { user } = useAuth();
  const [recentCheckins, setRecentCheckins] = useState<any[]>([]);
  const [intelReport, setIntelReport] = useState<any>(null);
  const [weather, setWeather] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingWeather, setLoadingWeather] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchHealthData();
    fetchWeather();
  }, [user]);

  async function fetchWeather() {
    setLoadingWeather(true);
    try {
      if (typeof window === 'undefined' || !('geolocation' in navigator)) {
        setLoadingWeather(false);
        return;
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&timezone=auto`);
          if (!res.ok) throw new Error('Weather API limit or failure');
          const data = await res.json();
          setWeather(data.current);
        } catch (innerErr) {
          console.warn("HealthIntel weather fetch suppressed:", innerErr instanceof Error ? innerErr.message : String(innerErr));
        } finally {
          setLoadingWeather(false);
        }
      }, (geoErr) => {
        console.warn("HealthIntel geolocation denied:", geoErr.message);
        setLoadingWeather(false);
      }, { timeout: 10000 });
    } catch (err) {
      console.warn("HealthIntel weather logic failure:", err);
      setLoadingWeather(false);
    }
  }

  async function fetchHealthData() {
    if (!user) return;
    const path = 'daily_checkins';
    try {
      const q = query(
        collection(db, path),
        where('user_id', '==', user.uid),
        orderBy('date', 'desc'),
        limit(7)
      );
      const snap = await getDocs(q);
      const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRecentCheckins(docs);
      
      // Auto-trigger analysis if we have data
      if (docs.length > 0) {
        runDeepAnalysis(docs[0], docs);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }

  async function runDeepAnalysis(latest: any, history: any[]) {
    setAnalyzing(true);
    try {
      const report = await getHealthIntelligence({
        weather: weather,
        sleep: { hours: latest.sleep_hours, quality: latest.sleep_quality || 'medium' },
        mood: latest.detected_mood || 'neutral',
        stress: latest.stress_level || 5,
        energy: latest.energy_level || 5,
        recentActivity: history
      });
      setIntelReport(report);
    } catch (err) {
      console.error(err);
    } finally {
      setAnalyzing(false);
    }
  }

  const latest = recentCheckins[0] || {};
  
  const stats = [
    { label: 'Sleep Efficiency', value: latest.sleep_hours ? `${Math.round((latest.sleep_hours / 8) * 100)}%` : 'N/A', status: latest.sleep_hours < 5 ? 'Warning' : 'Normal', color: 'text-blue-400', icon: Heart },
    { label: 'Stress Level', value: latest.stress_level || 'N/A', status: latest.stress_level > 7 ? 'Warning' : 'Stable', color: 'text-amber-400', icon: Zap },
    { label: 'Daily Mantras', value: intelReport?.motivationalQuote || "Your potential is infinite.", status: 'Active', color: 'text-emerald-400', icon: Quote, isQuote: true },
    { label: 'Hydration Level', value: latest.hydration_glasses ? `${latest.hydration_glasses}/8 Cups` : 'N/A', status: latest.hydration_glasses < 4 ? 'Critical' : 'Good', color: 'text-rose-400', icon: Droplets },
  ];

  const getWeatherIcon = (code: number) => {
    if (code === 0) return <Sun className="text-amber-400" size={24} />;
    if (code < 4) return <CloudSun className="text-zinc-400" size={24} />;
    if (code < 70) return <CloudRain className="text-blue-400" size={24} />;
    if (code < 90) return <Snowflake className="text-white" size={24} />;
    return <Zap className="text-violet-400" size={24} />;
  };

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-[#111113]/50 border border-zinc-800 p-8 rounded-[2.5rem]">
        <div>
          <h1 className="text-4xl font-serif italic text-white tracking-tight">Health Intelligence 2.0.</h1>
          <p className="text-zinc-500 mt-1 text-sm">Weather-adaptive biological optimization for high-performance students.</p>
        </div>
        <div className="flex gap-4">
          {weather && (
            <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-2xl flex items-center gap-3">
              {getWeatherIcon(weather.weather_code)}
              <div>
                <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest leading-none">Live Conditions</div>
                <div className="text-sm font-bold text-white">{weather.temperature_2m}°C</div>
              </div>
            </div>
          )}
          <button 
            onClick={() => runDeepAnalysis(latest, recentCheckins)}
            disabled={analyzing || recentCheckins.length === 0}
            className="px-6 py-2.5 bg-violet-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-violet-500 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {analyzing ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Zap size={14} />}
            {analyzing ? 'Analyzing Vitals...' : 'Refresh AI Analysis'}
          </button>
        </div>
      </header>

      {/* Primary Stats Grid - SQUARE-SHAPED BOXES */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-[#111113] border border-zinc-800 p-6 rounded-[2.5rem] group hover:border-zinc-700 transition-all aspect-square flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <stat.icon className={cn("w-5 h-5", stat.color)} />
              <span className={cn("text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 bg-zinc-900 rounded-md border border-zinc-800", stat.color)}>
                {stat.status}
              </span>
            </div>
            
            <div className="mt-auto space-y-1">
              <div className={cn(
                "font-serif italic text-white leading-tight",
                stat.isQuote ? "text-lg mb-2" : "text-2xl"
              )}>
                {stat.isQuote ? `"${stat.value}"` : stat.value}
              </div>
              <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">{stat.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="lg:col-span-2 space-y-8">
          {/* Main AI Analysis Section */}
          <div className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-serif italic text-white">Daily Biological Insights</h2>
              {intelReport && (
                <div className="px-4 py-1.5 bg-violet-600/10 border border-violet-500/20 text-violet-400 text-[10px] uppercase font-bold tracking-widest rounded-full flex items-center gap-2">
                   <Activity size={12} /> Focus Window: {intelReport.focusWindow}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-3xl space-y-4">
                  <div className="flex items-center gap-3 text-amber-400">
                    <CloudSun size={20} />
                    <h3 className="text-[10px] uppercase font-bold tracking-widest">Weather Impact</h3>
                  </div>
                  <p className="text-sm text-zinc-400 leading-relaxed italic">{intelReport?.weatherImpact || "Analyzing local conditions..."}</p>
               </div>

               <div className="p-6 bg-violet-600/5 border border-violet-500/10 rounded-3xl space-y-4">
                  <div className="flex items-center gap-3 text-violet-400">
                    <Brain size={20} />
                    <h3 className="text-[10px] uppercase font-bold tracking-widest">Mental State</h3>
                  </div>
                  <p className="text-sm text-white leading-relaxed">{intelReport?.mentalAdvice || "Awaiting physiological sync..."}</p>
               </div>
            </div>

            <div className="p-8 bg-zinc-900/30 border border-emerald-500/10 rounded-[2rem] space-y-4">
               <div className="flex items-center gap-3 text-emerald-400">
                  <Lightbulb size={24} />
                  <h3 className="text-lg font-serif italic text-white">Today's Smart Advice</h3>
               </div>
               <p className="text-zinc-400 leading-relaxed">{intelReport?.todayInsight || "Connect your daily check-in to generate a personalized recovery and study protocol."}</p>
               <div className="pt-4 border-t border-zinc-800 flex gap-4">
                  <div className="flex-1 space-y-1">
                     <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest flex items-center gap-2">
                        <Zap size={10} className="text-violet-400" /> Study Adaptation
                     </span>
                     <p className="text-xs text-white font-medium">{intelReport?.studyAdjustment || "Normal Intensity"}</p>
                  </div>
                  <div className="flex-1 space-y-1 text-right">
                     <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest flex items-center gap-2 justify-end">
                        <ShieldAlert size={10} className="text-rose-400" /> Burnout Risk
                     </span>
                     <p className={cn(
                       "text-xs font-bold uppercase",
                       intelReport?.burnoutRisk === 'High' ? "text-rose-500" : "text-emerald-400"
                     )}>{intelReport?.burnoutRisk || "Normal"}</p>
                  </div>
               </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             {/* Sleep Intelligence */}
             <div className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-6">
                <div className="flex items-center gap-3 text-blue-400">
                  <Moon size={24} />
                  <h3 className="text-xl font-serif italic text-white">Sleep Intelligence</h3>
                </div>
                <div className="space-y-4">
                   <div className="flex justify-between items-end">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">Restoration Phase</div>
                      <div className="text-white font-serif italic text-xl">{latest.sleep_hours || 0} Hours</div>
                   </div>
                   <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500" style={{ width: `${Math.min(100, (latest.sleep_hours / 8) * 100)}%` }} />
                   </div>
                   <p className="text-xs text-zinc-500 leading-relaxed">
                      {latest.sleep_hours < 7 
                        ? "Deep sleep cycle was likely abbreviated. Expect higher reactivity and lower patience." 
                        : "Optimal duration achieved. Synaptic pruning successfully completed."}
                   </p>
                </div>
             </div>

             {/* Lifestyle Recommender */}
             <div className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-6">
                <div className="flex items-center gap-3 text-amber-400">
                  <Utensils size={24} />
                  <h3 className="text-xl font-serif italic text-white">Bio-Protocol</h3>
                </div>
                <div className="space-y-6">
                   <div className="flex gap-4 items-start">
                      <div className="p-2 bg-amber-400/10 rounded-lg"><Utensils size={16} className="text-amber-400" /></div>
                      <div>
                        <h4 className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-1">Nutrition Tip</h4>
                        <p className="text-xs text-white leading-snug">{intelReport?.nutritionTip || "Eat light, focus-enhancing snacks."}</p>
                      </div>
                   </div>
                   <div className="flex gap-4 items-start">
                      <div className="p-2 bg-emerald-400/10 rounded-lg"><Dumbbell size={16} className="text-emerald-400" /></div>
                      <div>
                        <h4 className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-1">Micro-Exercise</h4>
                        <p className="text-xs text-white leading-snug">{intelReport?.exerciseSuggestion || "5-minute desk stretch recommended."}</p>
                      </div>
                   </div>
                </div>
             </div>
          </div>
        </section>

        {/* Sidebar Insights */}
        <section className="space-y-6">
           {/* Emotional Resonance Card */}
           {(latest.ai_mood_insight || latest.detected_mood) && (
              <div className="bg-[#111113] border border-zinc-800 rounded-3xl p-8 space-y-6">
                <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-2 flex items-center gap-2">
                   <Brain className="w-4 h-4" /> Emotional Resonance
                </h3>
                <div className="p-5 bg-violet-500/5 border border-violet-500/10 rounded-[2rem] text-center">
                  <div className="text-4xl mb-3">
                    {latest.detected_mood === 'calm' && '😌'}
                    {latest.detected_mood === 'motivated' && '🚀'}
                    {latest.detected_mood === 'tired' && '😴'}
                    {latest.detected_mood === 'stressed' && '🤯'}
                    {latest.detected_mood === 'anxious' && '😰'}
                    {latest.detected_mood === 'overwhelmed' && '🌊'}
                  </div>
                  <div className="text-lg font-serif italic text-white capitalize mb-2">{latest.detected_mood || 'Analyzing...'}</div>
                  <p className="text-xs text-zinc-500 leading-relaxed italic">{latest.ai_mood_insight}</p>
                </div>
              </div>
           )}

           {/* Quick Actions / Tips */}
           <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-8 space-y-6">
              <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-2">Environmental Sync</h3>
              <div className="space-y-4">
                 <EnvironmentalCheck title="Blue Light Filter" status="Recommended" color="text-blue-400" />
                 <EnvironmentalCheck title="Humidity" status={weather ? `${weather.relative_humidity_2m}%` : "55%"} color="text-zinc-400" />
                 <EnvironmentalCheck title="Ambient Noise" status="Lower Noise" color="text-emerald-400" />
              </div>
           </div>
        </section>
      </div>
    </div>
  );
}

function EnvironmentalCheck({ title, status, color }: any) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-zinc-800/50 last:border-0">
       <span className="text-[11px] text-zinc-500">{title}</span>
       <span className={cn("text-[11px] font-bold", color)}>{status}</span>
    </div>
  );
}
