import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, X, BookOpen, Target, Clock, Zap, AlertCircle } from 'lucide-react';
import { PlannerInput } from '../../services/plannerService';

interface WeeklyPlannerFormProps {
  onSubmit: (data: PlannerInput) => void;
  isLoading: boolean;
}

export const WeeklyPlannerForm: React.FC<WeeklyPlannerFormProps> = ({ onSubmit, isLoading }) => {
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subjectInput, setSubjectInput] = useState('');
  const [goals, setGoals] = useState('');
  const [dailyHours, setDailyHours] = useState(4);
  const [wakeTime, setWakeTime] = useState('07:00');
  const [sleepTime, setSleepTime] = useState('23:00');
  const [exams, setExams] = useState<{ subject: string; date: string; priority: 'low' | 'medium' | 'high' }[]>([]);
  const [extraActivities, setExtraActivities] = useState<{ activity: string; day: string; time: string }[]>([]);

  const handleAddSubject = () => {
    if (subjectInput.trim() && !subjects.includes(subjectInput.trim())) {
      setSubjects([...subjects, subjectInput.trim()]);
      setSubjectInput('');
    }
  };

  const handleAddExam = () => {
    setExams([...exams, { subject: '', date: '', priority: 'medium' }]);
  };

  const handleAddActivity = () => {
    setExtraActivities([...extraActivities, { activity: '', day: 'Mon', time: '17:00-19:00' }]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (subjects.length === 0) return;
    onSubmit({
      subjects,
      weekly_goals: goals,
      exams,
      daily_study_hours: dailyHours,
      wake_time: wakeTime,
      sleep_time: sleepTime,
      extra_activities: extraActivities
    });
  };

  return (
    <motion.form 
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] p-8 space-y-8 max-w-4xl mx-auto shadow-2xl"
    >
      <div className="space-y-2">
        <h2 className="text-2xl font-serif italic text-white">Design Your Weekly Routine.</h2>
        <p className="text-zinc-500 text-sm">Tell ZGuide about your week, and we'll engineer the perfect path.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Subjects & Goals */}
        <div className="space-y-6">
          <div className="space-y-4">
            <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest flex items-center gap-2">
              <BookOpen size={14} className="text-violet-400" />
              Subjects to Focus On
            </label>
            <div className="flex gap-2">
              <input 
                type="text"
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSubject())}
                placeholder="Add a subject..."
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm focus:border-violet-500 transition-all outline-none"
              />
              <button 
                type="button"
                onClick={handleAddSubject}
                className="p-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white hover:bg-zinc-700 transition-all"
              >
                <Plus size={20} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <AnimatePresence>
                {subjects.map(s => (
                  <motion.span 
                    key={s}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    className="px-3 py-1.5 bg-violet-600/10 border border-violet-500/20 text-violet-400 rounded-lg text-xs font-medium flex items-center gap-2"
                  >
                    {s}
                    <button onClick={() => setSubjects(subjects.filter(sub => sub !== s))}><X size={12} /></button>
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest flex items-center gap-2">
              <Target size={14} className="text-emerald-400" />
              Weekly Goals
            </label>
            <textarea 
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder="e.g. Complete Linear Algebra, Finish Physics Chapter 4..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm h-32 focus:border-emerald-500 transition-all outline-none resize-none"
            />
          </div>
        </div>

        {/* Constraints */}
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-4">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest flex items-center gap-2">
                <Clock size={14} className="text-blue-400" />
                Wake Time
              </label>
              <input 
                type="time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none"
              />
            </div>
            <div className="space-y-4">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Sleep Time</label>
              <input 
                type="time"
                value={sleepTime}
                onChange={(e) => setSleepTime(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest flex items-center gap-2">
                <Zap size={14} className="text-amber-400" />
                Daily Study Capacity
              </label>
              <span className="text-white font-mono text-xs">{dailyHours}h</span>
            </div>
            <input 
              type="range"
              min="1"
              max="12"
              value={dailyHours}
              onChange={(e) => setDailyHours(parseInt(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="space-y-4">
             <div className="flex justify-between items-center">
                <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Upcoming Exams</label>
                <button type="button" onClick={handleAddExam} className="text-violet-400 text-[10px] uppercase font-bold hover:text-violet-300">Add Exam</button>
             </div>
             {exams.map((exam, i) => (
               <div key={i} className="flex gap-2 items-center bg-zinc-900/50 p-3 rounded-xl border border-zinc-800">
                  <input 
                    placeholder="Subject"
                    className="bg-transparent text-white text-xs w-24 outline-none"
                    value={exam.subject}
                    onChange={(e) => {
                      const newExams = [...exams];
                      newExams[i].subject = e.target.value;
                      setExams(newExams);
                    }}
                  />
                  <input 
                    type="date"
                    className="bg-transparent text-white text-xs outline-none flex-1"
                    value={exam.date}
                    onChange={(e) => {
                      const newExams = [...exams];
                      newExams[i].date = e.target.value;
                      setExams(newExams);
                    }}
                  />
                  <select 
                    className="bg-transparent text-white text-[10px] uppercase font-bold outline-none cursor-pointer"
                    value={exam.priority}
                    onChange={(e) => {
                      const newExams = [...exams];
                      newExams[i].priority = e.target.value as any;
                      setExams(newExams);
                    }}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Med</option>
                    <option value="high">High</option>
                  </select>
                  <button onClick={() => setExams(exams.filter((_, idx) => idx !== i))} className="text-zinc-600 hover:text-red-400"><X size={14} /></button>
               </div>
             ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Extra Activities (Classes, Sports, etc.)</label>
          <button type="button" onClick={handleAddActivity} className="text-violet-400 text-[10px] uppercase font-bold hover:text-violet-300">Add Activity</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {extraActivities.map((act, i) => (
            <div key={i} className="flex gap-4 items-center bg-zinc-900/50 p-3 rounded-xl border border-zinc-800">
              <input 
                placeholder="Activity"
                className="bg-transparent text-white text-xs flex-1 outline-none"
                value={act.activity}
                onChange={(e) => {
                  const newActs = [...extraActivities];
                  newActs[i].activity = e.target.value;
                  setExtraActivities(newActs);
                }}
              />
              <input 
                placeholder="Mon, Wed"
                className="bg-transparent text-white text-xs w-20 outline-none"
                value={act.day}
                onChange={(e) => {
                  const newActs = [...extraActivities];
                  newActs[i].day = e.target.value;
                  setExtraActivities(newActs);
                }}
              />
              <input 
                placeholder="17:00-19:00"
                className="bg-transparent text-white text-xs w-24 outline-none font-mono"
                value={act.time}
                onChange={(e) => {
                  const newActs = [...extraActivities];
                  newActs[i].time = e.target.value;
                  setExtraActivities(newActs);
                }}
              />
              <button onClick={() => setExtraActivities(extraActivities.filter((_, idx) => idx !== i))} className="text-zinc-600 hover:text-red-400"><X size={14} /></button>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-zinc-800">
        <button 
          disabled={isLoading || subjects.length === 0}
          className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-bold py-5 rounded-[2rem] transition-all shadow-xl shadow-violet-600/20 flex items-center justify-center gap-3 active:scale-95"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>
              <Zap className="fill-current" />
              Generate My Weekly Path
            </>
          )}
        </button>
        {subjects.length === 0 && (
          <p className="text-center text-[10px] text-amber-500/80 uppercase font-bold tracking-widest mt-4 flex items-center justify-center gap-2">
            <AlertCircle size={12} />
            Please add at least one subject
          </p>
        )}
      </div>
    </motion.form>
  );
};
