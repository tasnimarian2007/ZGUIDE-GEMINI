import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { 
  Activity, 
  AlertCircle, 
  ChevronRight, 
  Target,
  BrainCircuit,
  HeartPulse,
  Flame,
  ArrowRight,
  Settings,
  Sparkles as SparklesIcon,
  Zap as ZapIcon,
  LayoutDashboard,
  Brain,
  Timer
} from 'lucide-react';
import { useFocusTracker } from '../lib/focusTracker';
import { motion, AnimatePresence } from 'motion/react';
import { cn, calculateHealthScore } from '../lib/utils';
import { AIExplanationBox } from '../components/AIExplanationBox';
import { getStudyRecommendation, getHealthIntelligence } from '../services/gemini';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';

export default function Dashboard({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { user } = useAuth();
  const focusData = useFocusTracker(user?.uid);
  const [profile, setProfile] = useState<any>(null);
  const [latestCheckin, setLatestCheckin] = useState<any>(null);
  const [upcomingExam, setUpcomingExam] = useState<any>(null);
  const [countdown, setCountdown] = useState<string>("N/A");
  const [weakTopic, setWeakTopic] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [aiRecommendation, setAiRecommendation] = useState<any>(null);
  const [motivationalQuote, setMotivationalQuote] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);

  async function getAiRecommendation() {
    if (!latestCheckin) {
      alert("Please complete a Daily Check-in first to get personalized advice.");
      return;
    }
    setIsGenerating(true);
    try {
      const data = await getStudyRecommendation({
        checkin: latestCheckin,
        weakness: weakTopic,
        upcomingExam: upcomingExam,
        timeUntilExam: countdown
      });
      setAiRecommendation(data);
    } catch (error) {
      console.error('Failed to get AI recommendation:', error);
    } finally {
      setIsGenerating(false);
    }
  }

  useEffect(() => {
    async function fetchData() {
      if (!user) return;
      
      try {
        // Profile
        const profilePath = `profiles/${user.uid}`;
        try {
          const profileRef = doc(db, 'profiles', user.uid);
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            setProfile(profileSnap.data());
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, profilePath);
        }

        // Latest Checkin
        const checkinPath = 'daily_checkins';
        try {
          const checkinsRef = collection(db, checkinPath);
          const checkinQuery = query(
            checkinsRef, 
            where('user_id', '==', user.uid),
            orderBy('date', 'desc'),
            limit(1)
          );
          const checkinSnap = await getDocs(checkinQuery);
          if (!checkinSnap.empty) {
            const latest = checkinSnap.docs[0].data();
            setLatestCheckin(latest);
            
            // Auto-fetch motivational quote if we have a checkin
            getHealthIntelligence({
              weather: { temp: latest.temperature || 20, weather: latest.weather || 'Clear' },
              sleep: { hours: latest.sleep_hours || 7, quality: latest.sleep_quality || 'medium' },
              mood: latest.detected_mood || latest.mood || 'neutral',
              stress: latest.stress_level || 5,
              energy: latest.energy_level || 5,
              recentActivity: []
            }).then(report => {
              if (report.motivationalQuote) setMotivationalQuote(report.motivationalQuote);
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, checkinPath);
        }

        // Fetch all subjects
        const subjectsPath = 'study_subjects';
        try {
          const subjectsRef = collection(db, subjectsPath);
          const subjectQuery = query(
            subjectsRef,
            where('user_id', '==', user.uid)
          );
          const subjectSnap = await getDocs(subjectQuery);
          const allSubjects: any[] = subjectSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          
          const now = new Date().getTime();
          const upcoming = allSubjects
            .map(s => {
              const [hours, minutes] = (s.exam_time || '09:00').split(':');
              const date = new Date(s.exam_date);
              if (isNaN(date.getTime())) return { ...s, fullDate: NaN };
              date.setHours(parseInt(hours) || 9, parseInt(minutes) || 0);
              return { ...s, fullDate: date.getTime() };
            })
            .filter(s => !isNaN(s.fullDate) && s.fullDate > now)
            .sort((a, b) => a.fullDate - b.fullDate);

          if (upcoming.length > 0) {
            setUpcomingExam(upcoming[0]);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, subjectsPath);
        }

        // Weakness
        let topWeakness: any = null;
        
        // 1. Try Firebase first
        const weaknessPath = 'weakness_topics';
        try {
          const weaknessRef = collection(db, weaknessPath);
          const weaknessQuery = query(
            weaknessRef,
            where('user_id', '==', user.uid),
            orderBy('weakness_level', 'desc'),
            limit(1)
          );
          const weaknessSnap = await getDocs(weaknessQuery);
          if (!weaknessSnap.empty) {
            const fbWeakness = weaknessSnap.docs[0].data();
            topWeakness = {
              topic: fbWeakness.topic,
              subject_name: fbWeakness.subject_name || 'General',
              average_score: fbWeakness.average_score || 0,
              source: 'firebase'
            };
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, weaknessPath);
        }

        // 2. Override with Supabase if it's a more recent/detailed mastery plan
        if (isSupabaseConfigured) {
          const { data: supabaseGoals, error: sbError } = await supabase
            .from('weakness_goals')
            .select('*')
            .eq('user_id', user.uid)
            .order('created_at', { ascending: false })
            .limit(1);
          
          if (!sbError && supabaseGoals && supabaseGoals.length > 0) {
            const sbGoal = supabaseGoals[0];
            topWeakness = {
              topic: sbGoal.weak_topic,
              subject_name: sbGoal.weak_subject,
              average_score: sbGoal.average_score,
              source: 'supabase',
              id: sbGoal.id
            };
          }
        }

        setWeakTopic(topWeakness);
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user]);

  useEffect(() => {
    if (!upcomingExam) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const diff = upcomingExam.fullDate - now;

      if (diff <= 0) {
        setCountdown("EXAM START");
        clearInterval(timer);
      } else {
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        
        if (d > 0) setCountdown(`${d}d ${h}h`);
        else if (h > 0) setCountdown(`${h}h ${m}m`);
        else setCountdown(`${m}m LEFT`);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [upcomingExam]);

  const [currentTime, setCurrentTime] = useState(new Date());
  const [liveWeather, setLiveWeather] = useState<{temp: number, weather: string} | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
          if (!res.ok) throw new Error('Weather API rejected request');
          const data = await res.json();
          if (data.current_weather) {
            const weatherCode = data.current_weather.weathercode;
            let type = 'Clear';
            if (weatherCode >= 51 && weatherCode <= 67) type = 'Rainy';
            else if (weatherCode >= 71 && weatherCode <= 86) type = 'Windy';
            else if (weatherCode >= 1 && weatherCode <= 3) type = 'Cloudy';
            setLiveWeather({ temp: Math.round(data.current_weather.temperature), weather: type });
          }
        } catch (e) {
          console.warn("Weather fetch suppressed to prevent error UI. Reason:", e instanceof Error ? e.message : String(e));
        }
      }, (geoErr) => {
        console.warn("Geolocation denied or unavailable:", geoErr.message);
      }, { timeout: 10000 });
    }
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <motion.div 
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
        className="w-12 h-12 border-4 border-violet-500 border-t-transparent rounded-full"
      />
    </div>
  );

  const healthScore = latestCheckin ? calculateHealthScore({
    sleep: latestCheckin.sleep_hours,
    mood: latestCheckin.mood,
    energy: latestCheckin.energy_level,
    stress: latestCheckin.stress_level,
    hydration: latestCheckin.hydration_glasses,
    pressure: latestCheckin.study_pressure
  }) : 0;

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    if (hour < 21) return 'Good evening';
    return 'Good night';
  };

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
             <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
             <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-500 font-bold">System Online & Active • {currentTime.toLocaleTimeString()}</span>
          </div>
          <h1 className="text-3xl font-serif italic text-white tracking-tight">{getGreeting()}, {profile?.full_name?.split(' ')[0] || 'Student'}.</h1>
          <p className="text-zinc-500 text-sm mt-1">Your second brain has analyzed {latestCheckin ? 'multi-layer' : '0'} bio-signals for {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onNavigate('settings')}
            className="bg-[#161618] border border-zinc-800 text-zinc-400 hover:text-white px-5 py-2.5 rounded-xl transition-all flex items-center gap-2 font-medium text-sm">
            <Settings className="w-4 h-4" />
            Control Center
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          icon={HeartPulse} 
          label="Health Score" 
          value={healthScore}
          unit="/100"
          color="text-amber-400"
          barValue={healthScore}
          desc="Based on your vitals"
        />
        <StatCard 
          icon={Flame} 
          label="Burnout Risk" 
          value={latestCheckin?.burnout_risk || 'Low'} 
          color={latestCheckin?.burnout_risk === 'High' ? "text-rose-500" : "text-amber-400"}
          desc="Action Required Today"
          isStatus
        />
        <StatCard 
          icon={Target} 
          label="Weak Topic" 
          value={weakTopic?.topic || 'None'} 
          color="text-violet-400"
          desc={weakTopic ? `Critical: ${weakTopic.subject_name || 'General'}` : 'All caught up!'}
        />
        <StatCard 
          icon={Activity} 
          label="Next Exam" 
          value={upcomingExam ? countdown : 'N/A'} 
          color="text-zinc-400"
          desc={upcomingExam?.subject_name || 'No exams near'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recommendation Centerpiece */}
        <div className="lg:col-span-3">
          <section className="bg-zinc-900/40 border border-zinc-800 rounded-3xl p-10 flex flex-col md:flex-row gap-10 items-center relative overflow-hidden backdrop-blur-md">
            <div className="absolute top-0 right-0 p-6">
              <span className="bg-violet-600/20 text-violet-400 text-[10px] px-3 py-1 rounded-full border border-violet-600/30 uppercase tracking-widest font-semibold">Gemini Adaptive Engine</span>
            </div>
            
            <div className="flex-1 space-y-6">
              <h3 className="text-zinc-500 uppercase text-[11px] tracking-widest flex items-center gap-2">
                <BrainCircuit className="w-3.5 h-3.5" />
                Adaptive Guidance
              </h3>
              
              {latestCheckin ? (
                <>
                  <div className="space-y-6">
                    {isGenerating ? (
                      <h2 className="text-3xl lg:text-4xl text-white font-serif italic leading-tight opacity-50 animate-pulse">
                        Analyzing your bio-signals and study data...
                      </h2>
                    ) : aiRecommendation ? (
                      <div className="space-y-8">
                        <div className="space-y-4">
                          <h2 className="text-3xl lg:text-4xl text-white font-serif italic leading-tight">
                            "{aiRecommendation.recommendation}"
                          </h2>
                          <div className="flex flex-wrap gap-3">
                            <span className="px-3 py-1 bg-violet-500/10 border border-violet-500/20 rounded-full text-[10px] text-violet-400 font-bold uppercase tracking-wider">
                              Target: {aiRecommendation.duration} mins
                            </span>
                            <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                              Confidence: {aiRecommendation.confidence}%
                            </span>
                          </div>
                        </div>
                        
                        <AIExplanationBox data={aiRecommendation} />

                        <div className="flex flex-wrap gap-4 pt-4">
                          <button 
                            onClick={getAiRecommendation}
                            disabled={isGenerating}
                            className="px-8 py-3.5 bg-violet-600 text-white rounded-xl font-semibold hover:bg-violet-500 transition-all shadow-lg shadow-violet-600/30 active:scale-95 disabled:opacity-50"
                          >
                            Recalculate
                          </button>
                          <button 
                            onClick={() => onNavigate('health')}
                            className="px-8 py-3.5 bg-[#161618] text-zinc-300 border border-zinc-700 rounded-xl font-semibold hover:bg-zinc-800 transition-all active:scale-95"
                          >
                            Check Health Intel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h2 className="text-3xl lg:text-4xl text-white font-serif italic leading-tight">
                           "Ready for your daily analysis? Click below to see what ZGuide suggests."
                        </h2>
                        <div className="flex flex-wrap gap-4 pt-2">
                          <button 
                            onClick={getAiRecommendation}
                            disabled={isGenerating}
                            className="px-8 py-3.5 bg-violet-600 text-white rounded-xl font-semibold hover:bg-violet-500 transition-all shadow-lg shadow-violet-600/30 active:scale-95 disabled:opacity-50"
                          >
                            What should I do now?
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-4">
                  <h2 className="text-2xl text-zinc-500 font-serif italic mb-6">Complete your daily check-in to receive your adaptive study plan.</h2>
                  <button 
                    onClick={() => onNavigate('checkin')}
                    className="px-8 py-3.5 bg-violet-600 text-white rounded-xl font-semibold hover:bg-violet-500 transition-all active:scale-95 shadow-lg shadow-violet-600/20"
                  >
                    Start Check-in
                  </button>
                </div>
              )}
            </div>

            {/* Logic context removed to avoid redundancy with the detailed box */}
          </section>
        </div>

        {/* Live Weather & Academic Wellness (Replaced Weakness Detection) */}
        <div className="bg-[#161618] border border-zinc-800 rounded-3xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <SparklesIcon className="w-24 h-24 text-amber-500" />
          </div>
          <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Climate & Academic Wellness
          </h3>
          
          <div className="flex items-center gap-6 mb-6">
            <div className="relative">
              <motion.div 
                animate={{ 
                  scale: [1, 1.1, 1],
                  rotate: liveWeather?.weather === 'Windy' ? [0, 5, -5, 0] : 0 
                }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-full flex items-center justify-center text-3xl shadow-inner relative z-10"
              >
                {liveWeather?.weather === 'Rainy' ? '🌧' : liveWeather?.weather === 'Windy' ? '🌬' : liveWeather?.weather === 'Cloudy' ? '☁' : '☼'}
              </motion.div>
              <div className="absolute inset-0 bg-amber-500/10 blur-2xl rounded-full opacity-50" />
            </div>
            
            <div className="flex flex-col">
              <div className="text-3xl font-serif italic text-white flex items-center gap-2">
                {liveWeather?.temp || '24'}°C
                <span className="text-sm font-sans not-italic text-zinc-500 font-medium uppercase tracking-widest">
                  {liveWeather?.weather || 'Clear'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="h-1.5 w-24 bg-zinc-800 rounded-full overflow-hidden">
                   <motion.div 
                     initial={{ width: 0 }}
                     animate={{ width: `${Math.min(100, ((liveWeather?.temp || 24) / 40) * 100)}%` }}
                     className="h-full bg-amber-500"
                   />
                </div>
                <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter">Thermal Sync</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
             <div className="p-3 bg-violet-500/5 border border-violet-500/10 rounded-xl">
               <div className="flex items-center gap-2 text-[9px] font-bold text-violet-400 uppercase tracking-widest mb-1">
                 <Brain className="w-3 h-3" /> Focus Strategy
               </div>
               <p className="text-[11px] text-zinc-300 italic leading-relaxed">
                 {liveWeather?.weather === 'Rainy' 
                   ? "Low natural light favors deep analytical reading. Use warm task lighting." 
                   : liveWeather?.weather === 'Windy' 
                   ? "Ambient wind noise is ideal for creative tasks. Allow the breeze to refresh your thinking."
                   : "Bright conditions trigger peak alertness. High-intensity problem solving recommended."}
               </p>
             </div>

             <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
               <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-400 uppercase tracking-widest mb-1">
                 <HeartPulse className="w-3 h-3" /> Vitality Tip
               </div>
               <p className="text-[11px] text-zinc-300 italic leading-relaxed">
                 {liveWeather?.weather === 'Rainy'
                   ? "Increased humidity triggers lethargy. Hydrate more frequently to bridge the energy gap."
                   : "Consistent temperature detected. Best time for a 5-minute movement break."}
               </p>
             </div>
          </div>
        </div>

        <div className="bg-[#161618] border border-zinc-800 rounded-3xl p-6">
          <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-4">Daily Mantra</h3>
          <div className="bg-violet-600/5 p-6 rounded-2xl border border-violet-500/10 mb-4 flex flex-col justify-center min-h-[120px] relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">
              <SparklesIcon size={40} className="text-violet-500" />
            </div>
            <p className="text-sm text-white italic leading-relaxed font-serif relative z-10">
              {motivationalQuote ? `"${motivationalQuote}"` : "Checking your bio-signals for today's affirmation..."}
            </p>
          </div>
          <p className="text-[10px] text-zinc-500 leading-relaxed uppercase font-bold tracking-widest">
            ZGuide Intelligence • <span className="text-violet-400">Personalized</span>
          </p>
        </div>

        <div className="bg-[#161618] border border-zinc-800 rounded-3xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <Timer className="w-24 h-24 text-violet-500" />
          </div>
          <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2">
            <Activity className="w-3 h-3 text-emerald-400" />
            Live Focus Tracker
          </h3>
          <div className="flex items-center gap-4 mb-6 pt-2 h-12">
            <div className="flex flex-col">
              <div className="text-2xl font-serif italic text-white leading-none mb-1">
                {focusData.formattedTotal}
              </div>
              <div className="text-[10px] text-zinc-500 uppercase tracking-widest flex items-center gap-1.5 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active Session: {focusData.formattedSession}
              </div>
            </div>
          </div>
          <div className="p-4 bg-violet-500/5 border border-violet-500/10 rounded-2xl relative z-10">
            <p className="text-[11px] text-violet-400 leading-normal italic">
              Your focus threshold is currently <span className="font-bold underline">Adaptive</span>. ZGuide is documenting every synaptic pulse.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, unit, color, barValue, desc, isStatus }: any) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[#161618] border border-zinc-800 p-5 rounded-2xl hover:border-zinc-700 transition-all group relative overflow-hidden"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={cn("text-[10px] uppercase tracking-wider text-zinc-500 font-medium")}>{label}</div>
        <Icon className={cn("w-4 h-4 opacity-20 group-hover:opacity-100 transition-opacity", color)} />
      </div>
      
      <div className="flex items-baseline gap-1">
        <h3 className={cn("text-3xl font-serif italic tracking-tight mb-2", color)}>{value}</h3>
        {unit && <span className="text-xs text-zinc-600 mb-2 font-serif uppercase tracking-widest">{unit}</span>}
      </div>

      {barValue !== undefined ? (
        <div className="h-1 w-full bg-zinc-800/50 mt-1 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${isNaN(barValue) ? 0 : barValue}%` }}
            className={cn("h-full", color.replace('text-', 'bg-'))}
          />
        </div>
      ) : isStatus ? (
        <div className={cn("text-[10px] font-bold uppercase tracking-wider", color)}>{desc}</div>
      ) : (
        <div className="text-[10px] text-zinc-500/80 italic font-serif leading-tight">{desc}</div>
      )}
    </motion.div>
  );
}

function LogicBadge({ label, active, shadow }: { label: string; active?: boolean; shadow?: boolean }) {
  return (
    <span className={cn(
      "text-[10px] font-medium px-2.5 py-1 rounded-lg border",
      active 
        ? "bg-violet-600/10 border-violet-500/20 text-violet-400" 
        : "bg-zinc-800 border-zinc-700 text-zinc-500",
      shadow && "shadow-[0_0_15px_-3px_rgba(139,92,246,0.3)]"
    )}>
      {label}
    </span>
  )
}

const DUMMY_TREND_DATA = [
  { name: 'Mon', score: 65 },
  { name: 'Tue', score: 70 },
  { name: 'Wed', score: 45 },
  { name: 'Thu', score: 80 },
  { name: 'Fri', score: 55 },
  { name: 'Sat', score: 60 },
  { name: 'Sun', score: 75 },
];

const Sparkles = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
    <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
  </svg>
);
