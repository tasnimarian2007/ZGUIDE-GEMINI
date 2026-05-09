import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar, 
  Clock, 
  CheckCircle2, 
  Trash2, 
  ChevronRight, 
  Info, 
  Layers,
  LayoutGrid,
  ListTodo,
  RefreshCcw,
  Zap
} from 'lucide-react';
import { WeeklyPlan, TimeBlock } from '../../services/plannerService';
import { cn } from '../../lib/utils';

interface WeeklyPlannerViewProps {
  plan: WeeklyPlan;
  onToggleTask: (dayIndex: number, taskId: string) => void;
  onDelete: () => void;
  onNavigate?: (page: string) => void;
}

export const WeeklyPlannerView: React.FC<WeeklyPlannerViewProps> = ({ plan, onToggleTask, onDelete, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');
  const [selectedDayIdx, setSelectedDayIdx] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1);

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const activeDayPlan = plan.plan[selectedDayIdx] || plan.plan[0];

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const calculateProgress = () => {
    let total = 0;
    let completed = 0;
    plan.plan.forEach(day => {
      day.tasks.forEach(task => {
        if (task.type === 'study') {
          total++;
          if (task.isCompleted) completed++;
        }
      });
    });
    return total > 0 ? Math.round((completed / total) * 100) : 0;
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-[#111113]/50 border border-zinc-800 p-8 rounded-[2.5rem]">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
             <h2 className="text-3xl font-serif italic text-white tracking-tight">Active Weekly Path.</h2>
             <span className="px-3 py-1 bg-violet-600/10 border border-violet-500/20 text-violet-400 text-[10px] uppercase font-bold tracking-widest rounded-full">Week of {new Date(plan.createdAt).toLocaleDateString()}</span>
          </div>
          <p className="text-zinc-500 text-sm max-w-xl">Goals: {plan.goals}</p>
        </div>
        <div className="flex items-center gap-4">
           {!showDeleteConfirm ? (
             <>
               <div className="text-right">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-1">Weekly Momentum</p>
                  <div className="flex items-center gap-3">
                     <div className="w-32 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${calculateProgress()}%` }}
                          className="h-full bg-violet-600"
                        />
                     </div>
                     <span className="text-white font-mono text-xs">{calculateProgress()}%</span>
                  </div>
               </div>
               <button 
                 onClick={() => setShowDeleteConfirm(true)}
                 className="p-3 bg-zinc-900 border border-red-500/20 text-red-500 rounded-xl hover:bg-red-500/10 transition-all"
               >
                 <Trash2 size={20} />
               </button>
             </>
           ) : (
             <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 p-2 rounded-2xl">
                <span className="text-[10px] uppercase font-bold text-red-400 px-3">Confirm Delete?</span>
                <button 
                  onClick={() => onDelete()}
                  className="bg-red-500 text-white px-4 py-2 rounded-xl text-[10px] font-bold uppercase"
                >
                  Yes
                </button>
                <button 
                  onClick={() => setShowDeleteConfirm(false)}
                  className="bg-zinc-800 text-zinc-400 px-4 py-2 rounded-xl text-[10px] font-bold uppercase"
                >
                  No
                </button>
             </div>
           )}
        </div>
      </header>

      {/* Tabs */}
      <div className="flex justify-center">
        <div className="bg-zinc-900/50 p-1 rounded-2xl border border-zinc-800 inline-flex">
          <button 
            onClick={() => setActiveTab('daily')}
            className={cn(
               "flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
               activeTab === 'daily' ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-zinc-500 hover:text-white"
            )}
          >
            <ListTodo size={14} /> Daily Flow
          </button>
          <button 
            onClick={() => setActiveTab('weekly')}
            className={cn(
               "flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
               activeTab === 'weekly' ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-zinc-500 hover:text-white"
            )}
          >
            <LayoutGrid size={14} /> Weekly Table
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'daily' ? (
          <motion.div 
            key="daily"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="grid grid-cols-1 lg:grid-cols-4 gap-8"
          >
            {/* Day Selector */}
            <div className="lg:col-span-1 space-y-2">
               {days.map((day, i) => (
                 <button
                   key={day}
                   onClick={() => setSelectedDayIdx(i)}
                   className={cn(
                     "w-full flex items-center justify-between p-4 rounded-2xl border transition-all text-sm font-medium",
                     selectedDayIdx === i 
                       ? "bg-violet-600/10 border-violet-500/30 text-white" 
                       : "bg-zinc-900/30 border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:border-zinc-700"
                   )}
                 >
                   {day}
                   {selectedDayIdx === i && <motion.div layoutId="day-dot" className="w-1.5 h-1.5 rounded-full bg-violet-400" />}
                 </button>
               ))}

               <div className="mt-8 p-6 bg-zinc-900/50 border border-zinc-800 rounded-3xl space-y-4">
                  <div className="flex items-center gap-2 text-violet-400">
                    <Info size={16} />
                    <span className="text-[10px] uppercase font-bold tracking-widest">Strategy Used</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed italic">{plan.strategy}</p>
               </div>
            </div>

            {/* Timeline */}
            <div className="lg:col-span-3 space-y-4">
              <div className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] overflow-hidden">
                <div className="p-8 border-b border-zinc-800 flex items-center justify-between">
                  <h3 className="font-serif italic text-white text-xl">{days[selectedDayIdx]} Detailed Plan</h3>
                   <button 
                     onClick={() => onNavigate?.('rebuild')}
                     className="flex items-center gap-2 px-4 py-2 bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-[10px] font-bold uppercase transition-all"
                   >
                     <RefreshCcw size={12} />
                     Smart Reschedule
                   </button>
                </div>

                <div className="p-4 md:p-8 space-y-8">
                  {activeDayPlan.tasks.map((task, i) => (
                    <motion.div 
                      key={task.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex gap-6 relative"
                    >
                      {/* Timeline Line */}
                      {i !== activeDayPlan.tasks.length - 1 && (
                        <div className="absolute top-10 bottom-[-32px] left-[15px] w-[1px] bg-zinc-800" />
                      )}

                      <div className="flex flex-col items-center">
                         <div className={cn(
                           "w-8 h-8 rounded-full border-2 flex items-center justify-center z-10 transition-all",
                           task.isCompleted ? "bg-emerald-500 border-emerald-500 text-black" : "bg-zinc-900 border-zinc-800 text-zinc-500"
                         )}>
                           {task.isCompleted ? <CheckCircle2 size={16} strokeWidth={3} /> : <div className="w-1.5 h-1.5 rounded-full bg-zinc-700" />}
                         </div>
                      </div>

                      <div className="flex-1 pb-8">
                        <div className="flex items-center justify-between mb-2">
                           <div className="flex items-center gap-3">
                              <span className="text-zinc-500 font-mono text-[10px] tracking-widest">{task.time}</span>
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[8px] uppercase font-bold tracking-widest",
                                task.type === 'study' ? "bg-violet-600/10 text-violet-400" :
                                task.type === 'break' ? "bg-amber-600/10 text-amber-400" :
                                task.type === 'activity' ? "bg-blue-600/10 text-blue-400" :
                                "bg-zinc-800 text-zinc-500"
                              )}>
                                {task.type}
                              </span>
                           </div>
                           <button 
                             onClick={() => onToggleTask(selectedDayIdx, task.id)}
                             className={cn(
                               "px-4 py-1.5 rounded-xl text-[10px] font-bold uppercase transition-all",
                               task.isCompleted ? "bg-emerald-500/10 text-emerald-400" : "bg-zinc-800 text-zinc-500 hover:text-white"
                             )}
                           >
                             {task.isCompleted ? 'Completed' : 'Mark as Done'}
                           </button>
                        </div>
                        <div className={cn(
                          "p-4 rounded-2xl border transition-all",
                          task.isCompleted ? "bg-zinc-900/30 border-zinc-800/50 opacity-60" : "bg-zinc-900/50 border-zinc-800"
                        )}>
                          <h4 className={cn("text-sm font-medium", task.isCompleted ? "text-zinc-500" : "text-white")}>{task.activity}</h4>
                          {task.subject && <p className="text-[10px] text-zinc-500 mt-1 uppercase tracking-widest">{task.subject}</p>}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="weekly"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-[#111113] border border-zinc-800 rounded-[2.5rem] overflow-x-auto shadow-2xl"
          >
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900/50">
                  <th className="p-6 text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Time Blocks</th>
                  {days.map(day => (
                    <th key={day} className="p-6 text-[10px] uppercase font-bold text-zinc-500 tracking-widest border-l border-zinc-800/50">{day}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {/* 
                  We group by hour to show a clean table. 
                  This is a simplification since blocks can start at any minute.
                */}
                {Array.from({ length: 16 }).map((_, h) => {
                  const hour = h + 7; // From 7 AM to 10 PM
                  const hourLabel = `${hour}:00`;
                  
                  return (
                    <tr key={hourLabel}>
                      <td className="px-6 py-4 font-mono text-[10px] text-zinc-600 align-top">{hourLabel}</td>
                      {days.map((_, dayIdx) => {
                        const dayPlan = plan.plan[dayIdx];
                        const relevantTasks = dayPlan.tasks.filter(t => t.time.startsWith(`${hour}:`) || t.time.startsWith(`${hour.toString().padStart(2, '0')}:`));
                        
                        return (
                          <td key={dayIdx} className="p-3 border-l border-zinc-800/50 align-top h-32">
                            <div className="space-y-2">
                              {relevantTasks.map((task) => (
                                <div 
                                  key={task.id} 
                                  className={cn(
                                    "p-2 rounded-lg text-[10px] border leading-tight transition-all",
                                    task.type === 'study' ? "bg-violet-600/10 border-violet-500/20 text-violet-300" :
                                    task.type === 'break' ? "bg-amber-600/10 border-amber-500/20 text-amber-300" :
                                    task.type === 'activity' ? "bg-blue-600/10 border-blue-500/20 text-blue-300" :
                                    "bg-zinc-800/50 border-zinc-700 text-zinc-500"
                                  )}
                                >
                                  <div className="flex justify-between items-start gap-2">
                                     <span className="font-bold">{task.time}</span>
                                     {task.isCompleted && <CheckCircle2 size={10} className="text-emerald-500" />}
                                  </div>
                                  <div className="font-medium mt-1 truncate">{task.activity}</div>
                                </div>
                              ))}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="p-6 bg-violet-600/5 border border-violet-500/10 rounded-3xl flex items-start gap-4">
            <Zap className="text-violet-400 mt-1" size={18} />
            <div>
               <h4 className="text-white text-xs font-bold uppercase tracking-widest mb-1">Adaptive Logic</h4>
               <p className="text-[10px] text-zinc-500 leading-relaxed">Prioritizing subjects with exams while maintaining cognitive balance with {plan.plan[0].tasks.filter(t => t.type === 'break').length} daily break cycles.</p>
            </div>
         </div>
         <div className="p-6 bg-emerald-600/5 border border-emerald-500/10 rounded-3xl flex items-start gap-4">
            <CheckCircle2 className="text-emerald-400 mt-1" size={18} />
            <div>
               <h4 className="text-white text-xs font-bold uppercase tracking-widest mb-1">Consistency Tracker</h4>
               <p className="text-[10px] text-zinc-500 leading-relaxed">Each checkmark feeds your Z-Score and adjusts next week's session intensity.</p>
            </div>
         </div>
         <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-3xl flex items-start gap-4">
            <Calendar className="text-zinc-500 mt-1" size={18} />
            <div>
               <h4 className="text-white text-xs font-bold uppercase tracking-widest mb-1">Plan Control</h4>
               <p className="text-[10px] text-zinc-500 leading-relaxed">Your plan expires in {Math.ceil((new Date(plan.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days. Reset anytime to rebuild from scratch.</p>
            </div>
         </div>
      </div>
    </div>
  );
};
