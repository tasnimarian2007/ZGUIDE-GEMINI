import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { motion } from 'motion/react';
import { 
  CloudRain, 
  Sun, 
  Wind, 
  Droplets, 
  Thermometer, 
  Save, 
  PenLine,
  BatteryMedium,
  Heart,
  Brain
} from 'lucide-react';
import { calculateHealthScore } from '../lib/utils';
import { analyzeMood } from '../services/gemini';

export default function DailyCheckin({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [currentTime] = useState(new Date());

  const [formData, setFormData] = useState({
    sleep_hours: 7,
    study_hours: 4,
    mood: 'calm',
    energy_level: 'moderate',
    hydration_glasses: 4,
    stress_level: 5,
    study_pressure: 5,
    journal_entry: '',
    temperature: 25,
    weather: 'clear'
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
          if (!res.ok) throw new Error('Weather API failed');
          const data = await res.json();
          if (data.current_weather) {
            const temp = Math.round(data.current_weather.temperature);
            const weatherCode = data.current_weather.weathercode;
            let weatherType = 'clear';
            if (weatherCode >= 51 && weatherCode <= 67) weatherType = 'rainy';
            else if (weatherCode >= 71 && weatherCode <= 86) weatherType = 'windy';
            else if (weatherCode >= 1 && weatherCode <= 3) weatherType = 'cloudy';

            setFormData(prev => ({
              ...prev,
              temperature: temp,
              weather: weatherType
            }));
          }
        } catch (err) {
          console.warn("Daily check-in weather fetch suppressed. Reason:", err instanceof Error ? err.message : String(err));
        }
      }, (geoError) => {
        console.warn("Geolocation skipped in DailyCheckin:", geoError.message);
      }, { timeout: 10000 });
    }
  }, []);

  const moods = [
    { id: 'calm', icon: '😌', label: 'Calm' },
    { id: 'motivated', icon: '🚀', label: 'Motivated' },
    { id: 'tired', icon: '😴', label: 'Tired' },
    { id: 'stressed', icon: '🤯', label: 'Stressed' },
    { id: 'anxious', icon: '😰', label: 'Anxious' },
    { id: 'overwhelmed', icon: '🌊', label: 'Overwhelmed' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      const score = calculateHealthScore({
        sleep: formData.sleep_hours,
        mood: formData.mood,
        energy: formData.energy_level,
        stress: formData.stress_level,
        hydration: formData.hydration_glasses,
        pressure: formData.study_pressure
      });

      let burnoutRisk = (formData.stress_level > 7 && formData.sleep_hours < 5) ? 'High' : 'Low';
      let aiMood = null;

      if (formData.journal_entry) {
        try {
          aiMood = await analyzeMood(formData.journal_entry);
          if (aiMood.socialPressure) {
            burnoutRisk = 'High'; // Elevate risk if social pressure is detected
          }
        } catch (aiErr) {
          console.error("AI Mood analysis failed:", aiErr);
        }
      }

      const dateStr = new Date().toISOString().split('T')[0];
      const checkinId = `${user.uid}_${dateStr}`;
      
      await setDoc(doc(db, 'daily_checkins', checkinId), {
        user_id: user.uid,
        date: dateStr,
        ...formData,
        health_score: score,
        burnout_risk: burnoutRisk,
        ai_mood_insight: aiMood?.insight || null,
        detected_mood: aiMood?.mood || formData.mood,
        created_at: new Date().toISOString()
      });

      setSuccess(true);
      setTimeout(() => onNavigate('dashboard'), 1500);
    } catch (err) {
      console.error(err);
      alert('Error saving check-in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <header>
        <h1 className="text-4xl font-serif italic text-white tracking-tight">Daily Check-in.</h1>
        <p className="text-zinc-500 mt-1 text-sm">Let ZGuide know how you feel to adapt your study plan.</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-[#111113] border border-zinc-800 p-8 rounded-3xl space-y-8 shadow-xl">
          {/* Health Vitals */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-medium text-zinc-400">
                <Thermometer className="w-4 h-4 text-violet-400" />
                Sleep Duration (Hours)
              </label>
              <div className="flex items-center gap-4">
                <input 
                  type="range" min="0" max="15" step="0.5" 
                  value={formData.sleep_hours} 
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setFormData({...formData, sleep_hours: isNaN(val) ? 0 : val});
                  }}
                  className="flex-1 accent-violet-600 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" 
                />
                <span className="w-12 text-center bg-zinc-800 text-white font-mono rounded-lg py-1 border border-zinc-700">{formData.sleep_hours}h</span>
              </div>
            </div>

            <div className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-medium text-zinc-400">
                <Brain className="w-4 h-4 text-emerald-400" />
                Study Session Duration (Hours)
              </label>
              <div className="flex items-center gap-4">
                <input 
                  type="range" min="0" max="12" step="0.5" 
                  value={formData.study_hours} 
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setFormData({...formData, study_hours: isNaN(val) ? 0 : val});
                  }}
                  className="flex-1 accent-emerald-600 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" 
                />
                <span className="w-12 text-center bg-zinc-800 text-white font-mono rounded-lg py-1 border border-zinc-700">{formData.study_hours}h</span>
              </div>
            </div>

            <div className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-medium text-zinc-400">
                <Droplets className="w-4 h-4 text-blue-400" />
                Hydration (Glasses)
              </label>
              <div className="flex justify-between gap-2">
                {[...Array(10)].map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setFormData({...formData, hydration_glasses: i + 1})}
                    className={`flex-1 h-10 rounded-lg border transition-all ${formData.hydration_glasses > i ? 'bg-blue-600 border-blue-500 shadow-lg shadow-blue-600/20' : 'bg-zinc-800 border-zinc-700'}`}
                  >
                    💧
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mood Selector */}
          <div className="space-y-4">
             <label className="flex items-center gap-2 text-sm font-medium text-zinc-400">
                <Heart className="w-4 h-4 text-red-400" />
                Current Mood
              </label>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                {moods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFormData({...formData, mood: m.id})}
                    className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all ${formData.mood === m.id ? 'bg-violet-600/10 border-violet-500 text-white scale-105 shadow-xl' : 'bg-zinc-800/40 border-zinc-700 text-zinc-500 hover:border-zinc-500'}`}
                  >
                    <span className="text-2xl">{m.icon}</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest">{m.label}</span>
                  </button>
                ))}
              </div>
          </div>

          {/* Levels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
             <LevelSelector 
              label="Energy Level" 
              icon={BatteryMedium}
              value={formData.energy_level}
              options={['low', 'moderate', 'high']}
              onChange={(val: string) => setFormData({...formData, energy_level: val})}
             />
             <RangeSelector 
              label="Stress Level" 
              value={formData.stress_level}
              onChange={(val: number) => setFormData({...formData, stress_level: val})}
             />
             <RangeSelector 
              label="Study Pressure" 
              value={formData.study_pressure}
              onChange={(val: number) => setFormData({...formData, study_pressure: val})}
             />
          </div>

          {/* Smart Journal Entry */}
          <div className="space-y-4">
             <label className="flex items-center gap-2 text-sm font-medium text-zinc-400">
                <PenLine className="w-4 h-4 text-emerald-400" />
                Journal Entry (ZGuide Mood Insight)
              </label>
              <textarea 
                placeholder="How was your day? Any specific social pressure or worries? (Don't hold back, AI will analyze your tone privately...)"
                className="w-full bg-zinc-800/50 border border-zinc-700 rounded-2xl p-4 text-white focus:ring-2 focus:ring-violet-500/50 focus:outline-none min-h-[120px]"
                value={formData.journal_entry}
                onChange={(e) => setFormData({...formData, journal_entry: e.target.value})}
              />
              <p className="text-[10px] text-zinc-600 italic">Sensitive info is handled securely. AI detects motifs like comparing yourself to others or burnout signs.</p>
          </div>
        </section>

        <section className="bg-zinc-900/50 border border-zinc-800 p-8 rounded-3xl">
           <div className="flex justify-between items-start mb-6">
             <div>
               <h3 className="text-lg font-semibold flex items-center gap-2">
                 <Wind className="w-5 h-5 text-zinc-400" />
                 Climate-Adaptive Settings
               </h3>
               <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">Live Sync • {currentTime.toLocaleDateString()} {currentTime.getHours()}:00</p>
             </div>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="text-sm font-medium text-zinc-400">Outdoor Temperature (°C)</label>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" min="0" max="50" 
                    value={formData.temperature} 
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setFormData({...formData, temperature: isNaN(val) ? 0 : val});
                    }}
                    className="flex-1 accent-amber-500 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" 
                  />
                  <span className="w-12 text-center bg-zinc-800 text-white font-mono rounded-lg py-1 border border-zinc-700">{formData.temperature}°C</span>
                </div>
              </div>
              <div className="space-y-4">
                <label className="text-sm font-medium text-zinc-400">Weather Condition</label>
                <div className="flex gap-2">
                  {['clear', 'rainy', 'windy', 'cloudy'].map(w => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setFormData({...formData, weather: w})}
                      className={`flex-1 py-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${formData.weather === w ? 'bg-zinc-700 border-zinc-500 text-white' : 'bg-zinc-800/40 border-zinc-700 text-zinc-500'}`}
                    >
                      {w === 'clear' && <Sun className="w-4 h-4" />}
                      {w === 'rainy' && <CloudRain className="w-4 h-4" />}
                      {w === 'windy' && <Wind className="w-4 h-4" />}
                      {w === 'cloudy' && <Droplets className="w-4 h-4 text-zinc-500" />}
                      <span className="capitalize text-xs font-semibold">{w}</span>
                    </button>
                  ))}
                </div>
              </div>
           </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-violet-600 hover:bg-violet-500 text-white px-10 py-4 rounded-2xl font-bold transition-all shadow-xl shadow-violet-600/20 disabled:opacity-50 flex items-center gap-3"
          >
            {loading ? 'Analyzing...' : success ? 'Successfully Logged!' : (
              <>
                <Save className="w-5 h-5" />
                Submit Daily Log
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

function LevelSelector({ label, icon: Icon, value, options, onChange }: any) {
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm font-medium text-zinc-400">
        <Icon className="w-4 h-4 text-zinc-500" />
        {label}
      </label>
      <select 
        value={value} 
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white focus:outline-none capitalize"
      >
        {options.map((o: string) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function RangeSelector({ label, value, onChange }: any) {
  return (
    <div className="space-y-4">
      <label className="text-sm font-medium text-zinc-400">{label}</label>
      <div className="flex gap-1.5">
        {[...Array(10)].map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i + 1)}
            className={`flex-1 h-8 rounded-md border transition-all text-[10px] font-bold ${value > i ? 'bg-zinc-600 border-zinc-500 text-white' : 'bg-zinc-800/40 border-zinc-700 text-zinc-600'}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
