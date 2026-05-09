import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, 
  Plus, 
  Target, 
  BookOpen, 
  ChevronRight, 
  CheckCircle2, 
  Clock, 
  ExternalLink,
  PieChart as PieChartIcon,
  Layout,
  GraduationCap,
  AlertCircle,
  ArrowRight,
  MonitorPlay,
  FileText,
  HelpCircle,
  Brain,
  Zap,
  ArrowLeft
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { solveWeakness } from '../services/gemini';
import { cn } from '../lib/utils';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

interface WeaknessGoal {
  id: string;
  user_id: string;
  weak_subject: string;
  weak_topic: string;
  average_score: number;
  target_score: number;
  confidence_level: number;
  academic_level?: string;
  deadline?: string;
  student_note?: string;
  tutor_advice: string;
  score_gap_analysis: string;
  progress_percentage: number;
  status: string;
  created_at: string;
}

interface RoadmapTask {
  id: string;
  weakness_goal_id: string;
  phase_number: number;
  phase_title: string;
  task_title: string;
  task_description: string;
  practice_instruction: string;
  difficulty: string;
  estimated_minutes: number;
  is_completed: boolean;
}

interface Resource {
  id: string;
  title: string;
  type: string;
  platform: string;
  url: string;
  reason: string;
}

interface RecommendedExam {
  id: string;
  title: string;
  platform: string;
  url: string;
  difficulty: string;
  estimated_duration: string;
  skill_tested: string;
  reason: string;
}

export default function WeaknessSolver() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<WeaknessGoal[]>([]);
  const [selectedGoal, setSelectedGoal] = useState<WeaknessGoal | null>(null);
  const [tasks, setTasks] = useState<RoadmapTask[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [exams, setExams] = useState<RecommendedExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showPortal, setShowPortal] = useState(false);

  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [lastErrorMessage, setLastErrorMessage] = useState<string | null>(null);

  const [isRegenerating, setIsRegenerating] = useState(false);

  const fetchGoals = async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('weakness_goals')
        .select('*')
        .eq('user_id', user.uid)
        .order('created_at', { ascending: false });

      if (error) {
        setLastErrorMessage(error.message);
        if (error.message.includes('relation "weakness_goals" does not exist')) {
          setErrorStatus('tables_missing');
        } else {
          setErrorStatus('connection_error');
        }
        throw error;
      }
      setGoals(data || []);
      setLoading(false);
    } catch (err: any) {
      console.error("Error fetching goals:", err);
      setLastErrorMessage(err.message || String(err));
      setLoading(false);
    }
  };

  const fetchGoalDetails = async (goalId: string) => {
    if (!isSupabaseConfigured) return;
    try {
      const [tasksRes, resourcesRes, examsRes] = await Promise.all([
        supabase.from('weakness_roadmap_tasks').select('*').eq('weakness_goal_id', goalId).order('phase_number', { ascending: true }),
        supabase.from('weakness_resources').select('*').eq('weakness_goal_id', goalId),
        supabase.from('weakness_recommended_exams').select('*').eq('weakness_goal_id', goalId)
      ]);

      if (tasksRes.error) throw tasksRes.error;
      setTasks(tasksRes.data || []);
      setResources(resourcesRes.data || []);
      setExams(examsRes.data || []);
    } catch (err) {
      console.error("Error fetching goal details:", err);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, [user]);

  useEffect(() => {
    if (selectedGoal) {
      fetchGoalDetails(selectedGoal.id);
    }
  }, [selectedGoal]);

  const regeneratePlan = async () => {
    if (!selectedGoal || !user || !isSupabaseConfigured) return;
    setIsRegenerating(true);
    try {
      const aiResponse = await solveWeakness({
        weak_subject: selectedGoal.weak_subject,
        weak_topic: selectedGoal.weak_topic,
        average_score: selectedGoal.average_score,
        target_score: selectedGoal.target_score,
        confidence_level: selectedGoal.confidence_level,
        academic_level: selectedGoal.academic_level,
        deadline: selectedGoal.deadline,
        student_note: selectedGoal.student_note
      });

      if (!aiResponse || !aiResponse.roadmap) {
        throw new Error("Invalid AI response format");
      }

      // 1. Update Goal with new advice
      const { error: updateError } = await supabase
        .from('weakness_goals')
        .update({
          tutor_advice: aiResponse.tutorAdvice,
          score_gap_analysis: aiResponse.scoreGapAnalysis
        })
        .eq('id', selectedGoal.id);

      if (updateError) throw updateError;

      // 2. Delete old details
      await Promise.all([
        supabase.from('weakness_roadmap_tasks').delete().eq('weakness_goal_id', selectedGoal.id),
        supabase.from('weakness_resources').delete().eq('weakness_goal_id', selectedGoal.id),
        supabase.from('weakness_recommended_exams').delete().eq('weakness_goal_id', selectedGoal.id)
      ]);

      // 3. Insert new data
      const roadmapTasks = aiResponse.roadmap.flatMap((phase: any) => 
        (phase.tasks || []).map((task: any) => ({
          weakness_goal_id: selectedGoal.id,
          phase_number: phase.phaseNumber,
          phase_title: phase.phaseTitle,
          task_title: task.title,
          task_description: task.description,
          practice_instruction: task.practiceInstruction,
          difficulty: task.difficulty,
          estimated_minutes: task.estimatedMinutes,
          is_completed: false
        }))
      );

      if (roadmapTasks.length > 0) {
        await supabase.from('weakness_roadmap_tasks').insert(roadmapTasks);
      }

      const resourceData = (aiResponse.resources || []).map((r: any) => ({
        weakness_goal_id: selectedGoal.id,
        title: r.title,
        type: r.type,
        platform: r.platform,
        url: r.url,
        reason: r.reason
      }));

      if (resourceData.length > 0) {
        await supabase.from('weakness_resources').insert(resourceData);
      }

      const examData = (aiResponse.recommendedExams || []).map((e: any) => ({
        weakness_goal_id: selectedGoal.id,
        title: e.title,
        platform: e.platform,
        url: e.url,
        difficulty: e.difficulty,
        estimated_duration: e.estimatedDuration,
        skill_tested: e.skillTested,
        reason: e.reason
      }));

      if (examData.length > 0) {
        await supabase.from('weakness_recommended_exams').insert(examData);
      }

      // Refresh view
      fetchGoalDetails(selectedGoal.id);
      setSelectedGoal({
        ...selectedGoal,
        tutor_advice: aiResponse.tutorAdvice,
        score_gap_analysis: aiResponse.scoreGapAnalysis
      });
      alert("Mastery Roadmap successfully regenerated!");
    } catch (err) {
      console.error("Error regenerating plan:", err);
      alert("Failed to regenerate plan. Please try again.");
    } finally {
      setIsRegenerating(false);
    }
  };

  const toggleTask = async (taskId: string, isCompleted: boolean) => {
    if (!selectedGoal || !isSupabaseConfigured) return;
    try {
      const { error } = await supabase
        .from('weakness_roadmap_tasks')
        .update({ is_completed: !isCompleted, completed_at: !isCompleted ? new Date().toISOString() : null })
        .eq('id', taskId);

      if (error) throw error;

      // Update local state
      const updatedTasks = tasks.map(t => t.id === taskId ? { ...t, is_completed: !isCompleted } : t);
      setTasks(updatedTasks);

      // Update progress percentage
      const totalTasks = updatedTasks.length;
      const completedCount = updatedTasks.filter(t => t.is_completed).length;
      const progress = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;
      
      await supabase
        .from('weakness_goals')
        .update({ progress_percentage: progress })
        .eq('id', selectedGoal.id);
      
      setSelectedGoal({ ...selectedGoal, progress_percentage: progress });
      setGoals(goals.map(g => g.id === selectedGoal.id ? { ...g, progress_percentage: progress } : g));
    } catch (err) {
      console.error("Error toggling task:", err);
    }
  };

  if (loading) return <WeaknessSolverLoadingState />;

  if (!isSupabaseConfigured || errorStatus) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-12 bg-[#111113] border border-zinc-800 rounded-[3rem]">
        <AlertCircle className="w-16 h-16 text-amber-500 mb-6" />
        <h2 className="text-2xl font-serif italic text-white mb-4">
          {errorStatus === 'tables_missing' ? 'System Tables Missing' : 'Database Connection Required'}
        </h2>
        <div className="text-zinc-500 max-w-lg mx-auto mb-8 font-serif italic space-y-4">
          {!isSupabaseConfigured ? (
            <p>To use the Weakness Solver, please configure your Supabase environment variables (URL and Anon Key) in the Secrets panel.</p>
          ) : errorStatus === 'tables_missing' ? (
            <div className="space-y-4">
              <p>The required Supabase tables do not exist in your project yet.</p>
              <div className="bg-black/50 p-4 rounded-xl text-left font-mono text-[10px] text-zinc-400 overflow-auto max-h-60">
                {`-- Run this in Supabase SQL Editor:

-- 1. Create Tables
CREATE TABLE weakness_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  weak_subject TEXT NOT NULL,
  weak_topic TEXT NOT NULL,
  average_score INTEGER,
  target_score INTEGER,
  confidence_level TEXT,
  academic_level TEXT,
  deadline DATE,
  student_note TEXT,
  tutor_advice TEXT,
  score_gap_analysis TEXT,
  progress_percentage INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE weakness_roadmap_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  weakness_goal_id UUID REFERENCES weakness_goals(id) ON DELETE CASCADE,
  phase_number INTEGER,
  phase_title TEXT,
  task_title TEXT,
  task_description TEXT,
  is_completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE weakness_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  weakness_goal_id UUID REFERENCES weakness_goals(id) ON DELETE CASCADE,
  title TEXT,
  type TEXT,
  platform TEXT,
  url TEXT,
  reason TEXT
);

CREATE TABLE weakness_recommended_exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  weakness_goal_id UUID REFERENCES weakness_goals(id) ON DELETE CASCADE,
  title TEXT,
  platform TEXT,
  url TEXT,
  difficulty TEXT,
  estimated_duration TEXT,
  skill_tested TEXT,
  reason TEXT
);

-- 2. Open Permissions (Needed for Hybrid Firebase + Supabase Setup)
ALTER TABLE weakness_goals DISABLE ROW LEVEL SECURITY;
ALTER TABLE weakness_roadmap_tasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE weakness_resources DISABLE ROW LEVEL SECURITY;
ALTER TABLE weakness_recommended_exams DISABLE ROW LEVEL SECURITY;

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon;`}
              </div>
              <p className="text-xs text-zinc-600">Copy the code above and paste it into the Supabase SQL Editor, then click "Run".</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p>We encountered a connection error. Please verify your Supabase URL and credentials.</p>
              {lastErrorMessage && (
                <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-lg text-rose-400 text-xs font-mono">
                  Error: {lastErrorMessage}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (showPortal) {
    return (
      <WeaknessInputPortal 
        onCancel={() => setShowPortal(false)} 
        onSuccess={(newGoal) => {
          setGoals([newGoal, ...goals]);
          setSelectedGoal(newGoal);
          setShowPortal(false);
        }}
      />
    );
  }

  if (selectedGoal) {
    return (
      <div className="space-y-8 pb-20">
        <button 
          onClick={() => setSelectedGoal(null)}
          className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Solver
        </button>

        <header className="flex justify-between items-end">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 bg-violet-500/10 border border-violet-500/20 rounded-full text-[10px] text-violet-400 font-bold uppercase tracking-widest">
                Weakness Mastery Plan
              </span>
              <span className="text-zinc-700">•</span>
              <span className="text-zinc-500 text-xs font-medium">{selectedGoal.weak_subject}</span>
            </div>
            <h1 className="text-4xl font-serif italic text-white tracking-tight">
              {selectedGoal.weak_topic}
            </h1>
          </div>
          <div className="text-right">
             <div className="text-3xl font-serif italic text-violet-400">{isNaN(selectedGoal.progress_percentage) ? 0 : (selectedGoal.progress_percentage || 0)}%</div>
             <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Total Mastery</div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <WeaknessTutorAdviceCard goal={selectedGoal} onRegenerate={regeneratePlan} isRegenerating={isRegenerating} />
            <WeaknessRoadmapTable tasks={tasks} onToggle={toggleTask} />
          </div>
          <div className="space-y-8">
            <WeaknessProgressPieChart 
              progress={selectedGoal.progress_percentage} 
              completed={tasks.filter(t => t.is_completed).length} 
              total={tasks.length} 
            />
            <WeaknessResources resources={resources} />
            <RecommendedExams exams={exams} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-serif italic text-white tracking-tight">Weakness Solver.</h1>
          <p className="text-zinc-500 mt-1 text-sm">Convert your academic vulnerabilities into core strengths with AI roadmaps.</p>
        </div>
        <button 
          onClick={() => setShowPortal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-500 text-white rounded-2xl font-bold transition-all shadow-xl shadow-violet-600/20 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Solve New Weakness
        </button>
      </header>

      {goals.length === 0 ? (
        <WeaknessSolverEmptyState onStart={() => setShowPortal(true)} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((goal: any) => (
            <WeaknessGoalCard key={goal.id} goal={goal} onClick={() => setSelectedGoal(goal)} />
          ))}
        </div>
      )}
    </div>
  );
}

function WeaknessGoalCard({ goal, onClick }: any) {
  return (
    <motion.button
      whileHover={{ y: -4 }}
      onClick={onClick}
      className="bg-[#111113] border border-zinc-800 p-6 rounded-3xl text-left group transition-all hover:border-zinc-700"
    >
      <div className="flex justify-between items-start mb-4">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-violet-400 group-hover:scale-110 transition-transform">
          <Shield className="w-6 h-6" />
        </div>
        <div className="text-[10px] font-bold text-emerald-400 bg-emerald-500/5 px-2 py-1 rounded border border-emerald-500/10">
          {isNaN(goal.progress_percentage) ? 0 : (goal.progress_percentage || 0)}% DONE
        </div>
      </div>
      <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">{goal.weak_subject}</div>
      <h3 className="text-xl font-serif italic text-white mb-4 line-clamp-1">{goal.weak_topic}</h3>
      
      <div className="space-y-3 mb-6">
        <div className="flex justify-between items-center text-xs">
          <span className="text-zinc-500">Confidence</span>
          <span className="text-white font-mono">{goal.confidence_level}/10</span>
        </div>
        <div className="w-full h-1 bg-zinc-900 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${isNaN(goal.progress_percentage) ? 0 : (goal.progress_percentage || 0)}%` }}
            className="h-full bg-violet-600"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-zinc-500 font-medium group-hover:text-violet-400 transition-colors">
        Open Mastery Plan <ChevronRight className="w-4 h-4" />
      </div>
    </motion.button>
  );
}

function WeaknessInputPortal({ onCancel, onSuccess }: { onCancel: () => void; onSuccess: (goal: WeaknessGoal) => void }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    weak_subject: '',
    weak_topic: '',
    average_score: 50,
    target_score: 90,
    confidence_level: 5,
    academic_level: 'High School',
    deadline: '',
    student_note: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured) {
      alert("Database connection is missing. Please check your Supabase configuration.");
      return;
    }
    setLoading(true);

    try {
      // 1. Generate AI Plan
      const aiResponse = await solveWeakness(formData);

      if (!aiResponse || !aiResponse.roadmap) {
        throw new Error("Invalid AI response format");
      }

      // 2. Save Weakness Goal
      const { data: goalData, error: goalError } = await supabase
        .from('weakness_goals')
        .insert({
          user_id: user.uid,
          weak_subject: formData.weak_subject,
          weak_topic: formData.weak_topic,
          average_score: formData.average_score,
          target_score: formData.target_score,
          confidence_level: formData.confidence_level,
          academic_level: formData.academic_level,
          deadline: formData.deadline,
          student_note: formData.student_note,
          tutor_advice: aiResponse.tutorAdvice,
          score_gap_analysis: aiResponse.scoreGapAnalysis,
          progress_percentage: 0,
          status: 'active'
        })
        .select()
        .single();

      if (goalError) {
        if (goalError.message.includes('relation "weakness_goals" does not exist')) {
          throw new Error("DATABASE_TABLES_MISSING: The 'weakness_goals' table was not found in your Supabase project.");
        }
        throw goalError;
      }

      const goalId = goalData.id;

      // 3. Save Roadmap Tasks
      const roadmapTasks = aiResponse.roadmap.flatMap((phase: any) => 
        (phase.tasks || []).map((task: any) => ({
          weakness_goal_id: goalId,
          phase_number: phase.phaseNumber,
          phase_title: phase.phaseTitle,
          task_title: task.title,
          task_description: task.description,
          practice_instruction: task.practiceInstruction,
          difficulty: task.difficulty,
          estimated_minutes: task.estimatedMinutes,
          is_completed: false
        }))
      );

      if (roadmapTasks.length > 0) {
        const { error: tasksError } = await supabase
          .from('weakness_roadmap_tasks')
          .insert(roadmapTasks);

        if (tasksError) throw tasksError;
      }

      // 4. Save Resources
      const resourceData = (aiResponse.resources || []).map((r: any) => ({
        weakness_goal_id: goalId,
        title: r.title,
        type: r.type,
        platform: r.platform,
        url: r.url,
        reason: r.reason
      }));

      if (resourceData.length > 0) {
        const { error: resourcesError } = await supabase
          .from('weakness_resources')
          .insert(resourceData);
        if (resourcesError) console.error("Error saving resources:", resourcesError);
      }

      // 5. Save Recommended Exams
      const examData = (aiResponse.recommendedExams || []).map((e: any) => ({
        weakness_goal_id: goalId,
        title: e.title,
        platform: e.platform,
        url: e.url,
        difficulty: e.difficulty,
        estimated_duration: e.estimatedDuration,
        skill_tested: e.skillTested,
        reason: e.reason
      }));

      if (examData.length > 0) {
        const { error: examsError } = await supabase
          .from('weakness_recommended_exams')
          .insert(examData);
        if (examsError) console.error("Error saving exams:", examsError);
      }

      onSuccess(goalData);
    } catch (err: any) {
      console.error("Error creating weakness plan:", err);
      if (err.message?.includes('DATABASE_TABLES_MISSING')) {
        alert(err.message);
      } else {
        alert("Failed to generate plan. Please ensure your Gemini API key and Supabase project are correctly set up.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <header>
        <button onClick={onCancel} className="text-zinc-500 hover:text-white mb-4 flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Cancel
        </button>
        <h1 className="text-4xl font-serif italic text-white tracking-tight">Solve a Weakness.</h1>
        <p className="text-zinc-500 mt-1 text-sm">Tell ZGuide what you're struggling with, and we'll build a roadmap to mastery.</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2.5rem] space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Subject Name</label>
              <input 
                required
                placeholder="e.g. Mathematics"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.weak_subject}
                onChange={e => setFormData({...formData, weak_subject: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Specific Topic</label>
              <input 
                required
                placeholder="e.g. Quadratic Equations"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.weak_topic}
                onChange={e => setFormData({...formData, weak_topic: e.target.value})}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Avg Score (%)</label>
              <input 
                type="number" min="0" max="100"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.average_score || 0}
                onChange={e => {
                  const val = parseInt(e.target.value);
                  setFormData({...formData, average_score: isNaN(val) ? 0 : val});
                }}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Target Score (%)</label>
              <input 
                type="number" min="1" max="100"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.target_score || 0}
                onChange={e => {
                  const val = parseInt(e.target.value);
                  setFormData({...formData, target_score: isNaN(val) ? 0 : val});
                }}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Confidence (1-10)</label>
              <input 
                type="number" min="1" max="10"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.confidence_level || 0}
                onChange={e => {
                  const val = parseInt(e.target.value);
                  setFormData({...formData, confidence_level: isNaN(val) ? 0 : val});
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Academic Level</label>
              <select 
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.academic_level}
                onChange={e => setFormData({...formData, academic_level: e.target.value})}
              >
                <option>Middle School</option>
                <option>High School</option>
                <option>Undergraduate</option>
                <option>Graduate</option>
                <option>Professional</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Target Date</label>
              <input 
                type="date"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                value={formData.deadline}
                onChange={e => setFormData({...formData, deadline: e.target.value})}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Note for AI Tutor</label>
            <textarea 
              placeholder="Why is this topic difficult for you?"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 min-h-[120px]"
              value={formData.student_note}
              onChange={e => setFormData({...formData, student_note: e.target.value})}
            />
          </div>
        </div>

        <div className="flex justify-end gap-4">
          <button 
            type="button" onClick={onCancel}
            className="px-8 py-4 bg-zinc-900 border border-zinc-800 text-zinc-400 rounded-2xl font-bold hover:text-white transition-all"
          >
            Cancel
          </button>
          <button 
            type="submit"
            disabled={loading}
            className="px-10 py-4 bg-violet-600 text-white rounded-2xl font-bold hover:bg-violet-500 transition-all shadow-xl shadow-violet-600/20 flex items-center gap-3 disabled:opacity-50"
          >
            {loading ? (
              <>
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                />
                Building Mastery Roadmap...
              </>
            ) : (
              <>
                <Brain className="w-5 h-5" />
                Generate AI Solution
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

function WeaknessTutorAdviceCard({ goal, onRegenerate, isRegenerating }: { goal: WeaknessGoal; onRegenerate: () => void; isRegenerating: boolean }) {
  return (
    <div className="space-y-6">
      <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2.5rem] relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/5 blur-[80px] rounded-full -mr-32 -mt-32" />
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center text-violet-400">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-serif italic text-white">AI Tutor Insights</h3>
            </div>
            <button 
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors disabled:opacity-50"
            >
              {isRegenerating ? (
                <>
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-3 h-3 border border-white border-t-transparent rounded-full" />
                  Regenerating...
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 text-amber-500" />
                  Regenerate Plan
                </>
              )}
            </button>
          </div>
          <div className="space-y-6">
            <div className="prose prose-invert prose-zinc max-w-none">
              <p className="text-zinc-300 leading-relaxed font-serif italic text-lg">
                {goal.tutor_advice}
              </p>
            </div>
            <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
               <h4 className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-2 flex items-center gap-2">
                 <Target className="w-3 h-3" /> Score Gap Analysis
               </h4>
               <p className="text-sm text-zinc-400 leading-relaxed italic">
                 {goal.score_gap_analysis}
               </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function WeaknessRoadmapTable({ tasks, onToggle }: { tasks: RoadmapTask[]; onToggle: (id: string, current: boolean) => void }) {
  // Group tasks by phase
  const phases = tasks.reduce((acc: any, task) => {
    const phaseKey = `${task.phase_number}-${task.phase_title}`;
    if (!acc[phaseKey]) acc[phaseKey] = [];
    acc[phaseKey].push(task);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-serif italic text-white">Learning Roadmap</h3>
        <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">Phase-by-Phase Roadmap</span>
      </div>

      <div className="space-y-12">
        {Object.entries(phases).length > 0 ? Object.entries(phases).map(([key, phaseTasks]: [string, any], pIdx) => {
          const [num, title] = key.split('-');
          return (
            <div key={key} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-8 h-8 rounded-full bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400 font-bold text-xs">
                  {num}
                </div>
                <h4 className="text-lg font-serif italic text-zinc-300">{title}</h4>
                <div className="flex-1 h-px bg-zinc-800/50" />
              </div>

              <div className="grid grid-cols-1 gap-3">
                {phaseTasks.map((task: RoadmapTask) => (
                  <div 
                    key={task.id}
                    className={cn(
                      "group relative bg-[#111113] border p-5 rounded-2xl transition-all duration-300",
                      task.is_completed ? "border-emerald-500/30 bg-emerald-500/5 opacity-60" : "border-zinc-800 hover:border-zinc-700"
                    )}
                  >
                    <div className="flex items-start gap-4">
                      <button 
                        onClick={() => onToggle(task.id, task.is_completed)}
                        className={cn(
                          "mt-1 w-6 h-6 rounded-lg border flex items-center justify-center transition-all",
                          task.is_completed ? "bg-emerald-500 border-emerald-400 text-white" : "border-zinc-700 text-transparent hover:border-violet-500"
                        )}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-4 mb-1">
                          <h5 className={cn("font-semibold text-sm transition-all", task.is_completed ? "text-emerald-400 line-through" : "text-white")}>
                            {task.task_title}
                          </h5>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[8px] px-1.5 py-0.5 rounded border border-zinc-800 text-zinc-500 uppercase font-bold tracking-tighter">
                              {task.estimated_minutes}M
                            </span>
                            <span className={cn(
                              "text-[8px] px-1.5 py-0.5 rounded border uppercase font-bold tracking-tighter",
                              task.difficulty === 'Hard' ? "text-rose-400 border-rose-500/20" : task.difficulty === 'Medium' ? "text-amber-400 border-amber-500/20" : "text-emerald-400 border-emerald-500/20"
                            )}>
                              {task.difficulty}
                            </span>
                          </div>
                        </div>
                        <p className={cn("text-xs leading-relaxed", task.is_completed ? "text-emerald-400/40" : "text-zinc-500 italic font-serif")}>
                          {task.task_description}
                        </p>
                        {!task.is_completed && (
                          <div className="mt-3 pt-3 border-t border-zinc-800/50 flex items-start gap-2">
                             <Zap className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                             <p className="text-[10px] text-zinc-400 italic">
                                <span className="text-zinc-500 font-bold uppercase not-italic mr-1 text-[8px]">Practice:</span> {task.practice_instruction}
                             </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }) : (
          <div className="p-12 border-2 border-dashed border-zinc-800 rounded-[2.5rem] text-center space-y-4">
            <Brain className="w-12 h-12 text-zinc-800 mx-auto" />
            <p className="text-zinc-500 italic font-serif italic text-lg">Your learning roadmap is currently being calibrated. Click 'Regenerate Plan' to build it.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function WeaknessProgressPieChart({ progress, completed, total }: { progress: number; completed: number; total: number }) {
  const safeCompleted = completed || 0;
  const safeTotal = total || 0;
  
  const data = [
    { name: 'Completed', value: safeCompleted },
    { name: 'Remaining', value: Math.max(0, safeTotal - safeCompleted) || (safeTotal === 0 ? 1 : 0) },
  ];
  
  const COLORS = ['#8b5cf6', '#18181b'];

  return (
    <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2.5rem] text-center">
      <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-widest mb-6">Subject Mastery</h3>
      <div className="h-48 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <RechartsTooltip 
               contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '12px' }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-3xl font-serif italic text-white">{progress}%</span>
          <span className="text-[8px] text-zinc-500 uppercase font-bold tracking-widest">Mastered</span>
        </div>
      </div>
      <div className="mt-6 space-y-2">
        <p className="text-xs text-zinc-400 leading-relaxed">
          {progress === 100 ? (
            <span className="text-emerald-400 font-bold italic">“Great job! You have completed the roadmap for this weak topic. Now take a final recommended exam to confirm your mastery.”</span>
          ) : (
            <>You have completed <span className="text-white font-bold">{completed} out of {total}</span> steps. You are <span className="text-violet-400 font-bold">{progress}%</span> done with mastering this weak topic.</>
          )}
        </p>
      </div>
    </div>
  );
}

function WeaknessResources({ resources }: { resources: Resource[] }) {
  return (
    <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2.5rem]">
      <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-widest mb-6 flex items-center gap-2">
        <MonitorPlay className="w-4 h-4" /> Resources
      </h3>
      <div className="space-y-4">
        {resources.map((res) => (
          <a 
            key={res.id} 
            href={res.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="block group bg-zinc-900/50 border border-zinc-800 p-4 rounded-2xl hover:border-zinc-600 transition-all"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-500 group-hover:text-violet-400 group-hover:border-violet-500/30 transition-all">
                {res.type === 'Video' ? <MonitorPlay className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-white group-hover:text-violet-400 transition-colors truncate">{res.title}</h4>
                <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold flex items-center gap-2 mt-1">
                  {res.platform} • {res.type}
                </div>
                <p className="text-[10px] text-zinc-500 italic mt-2 line-clamp-2">{res.reason}</p>
              </div>
            </div>
          </a>
        ))}
        {resources.length === 0 && <p className="text-xs text-zinc-600 text-center italic">No resources found.</p>}
      </div>
    </div>
  );
}

function RecommendedExams({ exams }: { exams: RecommendedExam[] }) {
  return (
    <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[2.5rem]">
      <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-widest mb-6 flex items-center gap-2">
        <GraduationCap className="w-4 h-4" /> Recommended Exams
      </h3>
      <div className="space-y-4">
        {exams.map((exam) => (
          <a 
            key={exam.id} 
            href={exam.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="block group bg-zinc-900/50 border border-zinc-800 p-4 rounded-2xl hover:border-zinc-600 transition-all"
          >
            <div className="flex justify-between items-start mb-2">
              <h4 className="text-xs font-bold text-white group-hover:text-violet-400 transition-colors uppercase tracking-tight">{exam.title}</h4>
              <ExternalLink className="w-3 h-3 text-zinc-600 group-hover:text-violet-400" />
            </div>
            <div className="flex items-center gap-2 mb-3">
               <span className="text-[8px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 font-bold uppercase">{exam.platform}</span>
               <span className="text-[8px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-400 font-bold uppercase">{exam.difficulty}</span>
            </div>
            <div className="p-3 bg-black/30 rounded-lg border border-zinc-800/50">
               <div className="text-[8px] text-zinc-600 uppercase font-bold tracking-tighter mb-1">Key Focus</div>
               <p className="text-[10px] text-zinc-400 italic line-clamp-2">{exam.skill_tested}</p>
            </div>
          </a>
        ))}
        {exams.length === 0 && <p className="text-xs text-zinc-600 text-center italic">No exams recommended yet.</p>}
      </div>
    </div>
  );
}

function WeaknessSolverEmptyState({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-4 bg-[#111113] border border-zinc-800 rounded-[3rem]">
      <div className="w-24 h-24 bg-violet-600/10 rounded-[2rem] flex items-center justify-center mb-8 relative">
        <Shield className="w-12 h-12 text-violet-500" />
        <motion.div 
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 4 }}
          className="absolute inset-0 bg-violet-500/20 blur-2xl rounded-full -z-10"
        />
      </div>
      <h2 className="text-3xl font-serif italic text-white mb-4">No weaknesses identified yet.</h2>
      <p className="text-zinc-500 max-w-md mx-auto mb-10 leading-relaxed font-serif italic text-lg">
        Master every subject by identifying your vulnerabilities. ZGuide will generate a step-by-step roadmap to total mastery.
      </p>
      <button 
        onClick={onStart}
        className="px-10 py-4 bg-violet-600 hover:bg-violet-500 text-white rounded-2xl font-bold transition-all shadow-2xl shadow-violet-600/30 active:scale-95 flex items-center gap-3"
      >
        <Plus className="w-5 h-5" />
        Identify First Weakness
      </button>
    </div>
  );
}

function WeaknessSolverLoadingState() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-12">
      <motion.div 
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
        className="w-16 h-16 border-4 border-violet-500 border-t-transparent rounded-full shadow-[0_0_25px_rgba(139,92,246,0.5)] mb-8"
      />
      <h2 className="text-2xl font-bold text-white mb-2">Syncing with Mastery Lab</h2>
      <p className="text-zinc-500 max-w-md">Retrieving your weakness data and mastery roadmaps...</p>
    </div>
  );
}
