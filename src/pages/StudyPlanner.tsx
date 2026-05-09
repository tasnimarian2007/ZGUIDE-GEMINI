import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, getDocs, addDoc, updateDoc, doc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { useAuth } from '../contexts/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Clock, BookOpen, CheckCircle2, MoreHorizontal, Plus, X, ListTodo, LayoutGrid, Zap, Info } from 'lucide-react';
import { cn } from '../lib/utils';

// New Features
import { WeeklyPlannerForm } from '../components/planner/WeeklyPlannerForm';
import { WeeklyPlannerView } from '../components/planner/WeeklyPlannerView';
import { PlannerInput, WeeklyPlan, generateWeeklyPlan } from '../services/plannerService';

interface StudyPlannerProps {
  onNavigate?: (page: string) => void;
}

export default function StudyPlanner({ onNavigate }: StudyPlannerProps) {
  const { user } = useAuth();
  const [activeView, setActiveView] = useState<'daily' | 'weekly'>('weekly');
  const [schedule, setSchedule] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTask, setNewTask] = useState({ task: '', time: '09:00', type: 'High Priority' });

  // Weekly Planner State
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlan | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchData();
    loadWeeklyPlan();
  }, [user]);

  const loadWeeklyPlan = () => {
    const saved = localStorage.getItem(`zguide_weekly_plan_${user?.uid}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Check expiry (approximate - usually 1 week)
        if (new Date(parsed.expiresAt) > new Date()) {
          setWeeklyPlan(parsed);
        } else {
          localStorage.removeItem(`zguide_weekly_plan_${user?.uid}`);
        }
      } catch (e) {
        console.error("Failed to load saved plan", e);
      }
    }
  };

  const saveWeeklyPlan = (plan: WeeklyPlan) => {
    localStorage.setItem(`zguide_weekly_plan_${user?.uid}`, JSON.stringify(plan));
    setWeeklyPlan(plan);
  };

  async function fetchData() {
    if (!user) return;
    try {
      const scheduleRef = collection(db, 'study_planner');
      const scheduleQuery = query(scheduleRef, where('user_id', '==', user.uid), orderBy('time', 'asc'));
      const scheduleSnap = await getDocs(scheduleQuery);
      setSchedule(scheduleSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      const subjectsRef = collection(db, 'study_subjects');
      const subjectsQuery = query(subjectsRef, where('user_id', '==', user.uid));
      const subjectsSnap = await getDocs(subjectsQuery);
      setSubjects(subjectsSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'multiple_collections');
    } finally {
      setLoading(false);
    }
  }

  const handleGeneratePlan = async (input: PlannerInput) => {
    setIsGenerating(true);
    try {
      const plan = await generateWeeklyPlan(input);
      saveWeeklyPlan(plan);
    } catch (err) {
      console.error(err);
      alert("Failed to generate plan. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleTask = (dayIdx: number, taskId: string) => {
    if (!weeklyPlan) return;
    const newPlan = { ...weeklyPlan };
    newPlan.plan[dayIdx].tasks = newPlan.plan[dayIdx].tasks.map(t => 
      t.id === taskId ? { ...t, isCompleted: !t.isCompleted } : t
    );
    saveWeeklyPlan(newPlan);
  };

  const handleDeletePlan = () => {
    localStorage.removeItem(`zguide_weekly_plan_${user?.uid}`);
    setWeeklyPlan(null);
  };

  async function addTask() {
    if (!user || !newTask.task) return;
    const path = 'study_planner';
    try {
      await addDoc(collection(db, path), {
        user_id: user.uid,
        ...newTask,
        completed: false,
        created_at: new Date().toISOString()
      });
      setShowAddModal(false);
      setNewTask({ task: '', time: '09:00', type: 'High Priority' });
      fetchData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function toggleTask(taskId: string, current: boolean) {
    const path = `study_planner/${taskId}`;
    try {
      const taskRef = doc(db, 'study_planner', taskId);
      await updateDoc(taskRef, { completed: !current });
      fetchData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubject, setNewSubject] = useState({ 
    subject_name: '', 
    exam_date: '', 
    exam_time: '09:00',
    prep_level: 'Beginning'
  });

  async function addSubject() {
    if (!user || !newSubject.subject_name) return;
    const path = 'study_subjects';
    try {
      await addDoc(collection(db, path), {
        user_id: user.uid,
        ...newSubject,
        mastery_level: newSubject.prep_level === 'Advanced' ? 80 : newSubject.prep_level === 'Intermediate' ? 50 : 20,
        created_at: new Date().toISOString()
      });
      setShowSubjectModal(false);
      setNewSubject({ subject_name: '', exam_date: '', exam_time: '09:00', prep_level: 'Beginning' });
      fetchData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  const [countdown, setCountdown] = useState<string>("N/A");
  const [nearestExam, setNearestExam] = useState<any>(null);

  useEffect(() => {
    if (subjects.length === 0) {
      setCountdown("N/A");
      setNearestExam(null);
      return;
    }

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const upcoming = subjects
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
        const next = upcoming[0];
        setNearestExam(next);
        const diff = next.fullDate - now;
        
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        setCountdown(`${days}d ${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m`);
      } else {
        setCountdown("N/A");
        setNearestExam(null);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [subjects]);

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-4xl font-serif italic text-white tracking-tight">Study Planner.</h1>
          <p className="text-zinc-500 mt-1 text-sm">Your adaptive schedule, optimized for cognitive efficiency.</p>
        </div>
        <div className="flex gap-4">
          <div className="bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 flex">
             <button 
               onClick={() => setActiveView('weekly')}
               className={cn(
                 "flex items-center gap-2 px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                 activeView === 'weekly' ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300"
               )}
             >
               <Calendar size={12} /> AI Weekly Planner
             </button>
             <button 
               onClick={() => setActiveView('daily')}
               className={cn(
                 "flex items-center gap-2 px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                 activeView === 'daily' ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300"
               )}
             >
               <ListTodo size={12} /> Quick Tasks
             </button>
          </div>
          <button 
            onClick={() => setShowSubjectModal(true)}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#111113] border border-zinc-800 text-zinc-400 rounded-xl hover:text-white transition-all text-xs font-bold uppercase tracking-widest"
          >
             <BookOpen className="w-4 h-4" />
             Subjects
          </button>
          <button 
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 text-white rounded-xl hover:bg-violet-500 transition-all text-xs font-bold uppercase tracking-widest shadow-lg shadow-violet-600/20"
          >
             <Plus className="w-4 h-4" />
             Add Task
          </button>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {activeView === 'weekly' ? (
          <motion.div
            key="weekly-view"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
          >
            {weeklyPlan ? (
              <WeeklyPlannerView 
                plan={weeklyPlan} 
                onToggleTask={handleToggleTask} 
                onDelete={handleDeletePlan}
                onNavigate={onNavigate}
              />
            ) : (
              <div className="space-y-8">
                 <div className="bg-violet-600/10 border border-violet-500/20 p-12 rounded-[3rem] text-center max-w-2xl mx-auto space-y-6">
                    <Zap size={48} className="text-violet-400 mx-auto fill-current" />
                    <h2 className="text-3xl font-serif italic text-white leading-tight">No Active Weekly Path.</h2>
                    <p className="text-zinc-400 text-sm leading-relaxed">
                      You haven't generated a structured weekly plan yet. ZGuide can analyze your subjects, availability, and goals to build a scientifically optimized routine for you.
                    </p>
                 </div>
                 <WeeklyPlannerForm onSubmit={handleGeneratePlan} isLoading={isGenerating} />
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="daily-view"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            <section className="lg:col-span-2 space-y-6">
              <div className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] overflow-hidden">
                 <div className="p-8 border-b border-zinc-800 flex items-center justify-between">
                    <h3 className="font-serif italic text-white text-xl">Today's Adaptive Path</h3>
                    <div className="flex gap-2">
                       <button className="p-2 text-zinc-500 hover:text-white transition-colors"><MoreHorizontal className="w-5 h-5" /></button>
                    </div>
                 </div>
                 
                 <div className="divide-y divide-zinc-800">
                    {loading ? (
                      <div className="p-12 text-center text-zinc-500 italic">Optimizing schedule...</div>
                    ) : schedule.length === 0 ? (
                      <div className="p-12 text-center text-zinc-500 italic">No tasks planned for today.</div>
                    ) : schedule.map((item, i) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="p-6 flex items-center gap-6 hover:bg-zinc-900/40 transition-colors group"
                      >
                        <div className="text-zinc-500 font-mono text-[10px] w-16 uppercase tracking-tighter">
                          {item.time}
                        </div>
                        <button 
                          onClick={() => toggleTask(item.id, item.completed)}
                          className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center border transition-all",
                            item.completed 
                              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
                              : "bg-zinc-800 border-zinc-700 text-zinc-500 group-hover:border-zinc-500"
                          )}
                        >
                          {item.completed ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                        </button>
                        <div className="flex-1">
                          <h4 className={cn("font-medium text-sm", item.completed ? "text-zinc-500 line-through" : "text-white")}>
                            {item.task}
                          </h4>
                          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">{item.type}</p>
                        </div>
                        <button className="opacity-0 group-hover:opacity-100 px-4 py-1.5 bg-zinc-800 border border-zinc-700 text-zinc-400 rounded-lg text-[10px] font-bold uppercase transition-all">
                           Reschedule
                        </button>
                      </motion.div>
                    ))}
                 </div>
              </div>
            </section>

            <section className="space-y-6">
               <div className="bg-[#111113] border border-zinc-800 rounded-3xl p-8 space-y-6">
                  <h3 className="text-zinc-500 uppercase text-[10px] tracking-widest mb-2">Subject Mastery</h3>
                  {subjects.length === 0 ? (
                    <p className="text-xs text-zinc-500 italic">No subject data tracked yet.</p>
                  ) : subjects.map(s => (
                    <MasteryItem key={s.id} subject={s.subject_name} progress={s.mastery_level || 50} color={s.mastery_level < 60 ? "bg-rose-500" : "bg-emerald-500"} />
                  ))}
               </div>

               <div className="bg-violet-600/10 border border-violet-500/20 rounded-3xl p-8 text-center space-y-4">
                  <BookOpen className="text-violet-400 w-8 h-8 mx-auto" />
                  <h4 className="text-white font-serif italic text-lg">Exam Countdown</h4>
                  <div className="text-3xl font-serif italic text-violet-400">
                    {countdown}
                  </div>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-widest leading-relaxed">
                    {nearestExam?.subject_name || "Add a subject"} Prep level: <span className="text-white">{nearestExam?.prep_level || 'N/A'}</span>.
                  </p>
               </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals remain the same */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#111113] border border-zinc-800 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="text-white font-serif italic text-xl">Plan a Task</h3>
              <button onClick={() => setShowAddModal(false)} className="text-zinc-500 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
               <div>
                  <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Task Name</label>
                  <input 
                    type="text" 
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none placeholder:text-zinc-700"
                    value={newTask.task}
                    onChange={(e) => setNewTask({...newTask, task: e.target.value})}
                    placeholder="e.g. Physics Revision"
                  />
               </div>
               <div className="grid grid-cols-2 gap-4">
                 <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Time</label>
                    <input 
                      type="time" 
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none"
                      value={newTask.time}
                      onChange={(e) => setNewTask({...newTask, time: e.target.value})}
                    />
                 </div>
                 <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Type</label>
                    <select 
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none cursor-pointer"
                      value={newTask.type}
                      onChange={(e) => setNewTask({...newTask, type: e.target.value})}
                    >
                      <option>High Priority</option>
                      <option>Deep Work</option>
                      <option>Light Reading</option>
                      <option>Emergency</option>
                    </select>
                 </div>
               </div>
               <button 
                onClick={addTask}
                className="w-full bg-violet-600 py-4 rounded-xl text-white font-bold mt-4 shadow-lg shadow-violet-600/20 active:scale-95 transition-all"
               >
                 Confirm Task
               </button>
            </div>
          </motion.div>
        </div>
      )}

      {showSubjectModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#111113] border border-zinc-800 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="text-white font-serif italic text-xl">Manage Subjects</h3>
              <button onClick={() => setShowSubjectModal(false)} className="text-zinc-500 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
               <div>
                  <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Subject Name</label>
                  <input 
                    type="text" 
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none placeholder:text-zinc-700"
                    value={newSubject.subject_name}
                    onChange={(e) => setNewSubject({...newSubject, subject_name: e.target.value})}
                    placeholder="e.g. Mathematics"
                  />
               </div>
               <div className="grid grid-cols-2 gap-4">
                 <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Exam Date</label>
                    <input 
                      type="date" 
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none"
                      value={newSubject.exam_date}
                      onChange={(e) => setNewSubject({...newSubject, exam_date: e.target.value})}
                    />
                 </div>
                 <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Exam Time</label>
                    <input 
                      type="time" 
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none"
                      value={newSubject.exam_time}
                      onChange={(e) => setNewSubject({...newSubject, exam_time: e.target.value})}
                    />
                 </div>
               </div>
               <div>
                  <label className="text-[10px] uppercase font-bold text-zinc-500 block mb-2">Preparation Level</label>
                  <select 
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none cursor-pointer"
                    value={newSubject.prep_level}
                    onChange={(e) => setNewSubject({...newSubject, prep_level: e.target.value})}
                  >
                    <option>Beginning</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
               </div>
               <button 
                onClick={addSubject}
                className="w-full bg-violet-600 py-4 rounded-xl text-white font-bold mt-4 shadow-lg shadow-violet-600/20 active:scale-95 transition-all"
               >
                 Add Subject
               </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function MasteryItem({ subject, progress, color }: any) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center text-xs">
        <span className="text-zinc-400 font-medium">{subject}</span>
        <span className="text-white font-serif italic">{progress}%</span>
      </div>
      <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className={cn("h-full", color)} 
        />
      </div>
    </div>
  );
}
