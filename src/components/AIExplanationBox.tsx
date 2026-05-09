import React from 'react';
import { motion } from 'motion/react';
import { 
  Dna, 
  Settings, 
  Brain, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  AlertTriangle,
  Clock,
  Zap
} from 'lucide-react';
import { cn } from '../lib/utils';

interface Factor {
  label: string;
  value: string;
  impact: 'positive' | 'negative' | 'neutral';
}

interface AIExplanationBoxProps {
  data: {
    recommendation: string;
    duration: number;
    difficulty: string;
    reasoning: string;
    factors: Factor[];
    confidence: number;
    formula: string;
    healthWarning?: string | null;
  };
}

export const AIExplanationBox: React.FC<AIExplanationBoxProps> = ({ data }) => {
  const getImpactIcon = (impact: string) => {
    switch (impact) {
      case 'positive': return <TrendingUp className="w-3 h-3 text-emerald-400" />;
      case 'negative': return <TrendingDown className="w-3 h-3 text-rose-400" />;
      default: return <Minus className="w-3 h-3 text-zinc-500" />;
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/40 border border-zinc-800 rounded-2xl overflow-hidden backdrop-blur-sm"
    >
      {/* Header with Glass Effect */}
      <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center text-violet-400">
            <Brain className="w-5 h-5" />
          </div>
          <h3 className="font-serif italic text-white">Logic Rationale</h3>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
          Confidence <span className="text-emerald-400 font-bold">{data.confidence}%</span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Main Recommendation Summary */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-zinc-900/50 p-4 rounded-xl border border-zinc-800/50">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-3 h-3 text-zinc-500" />
              <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter">Target Session</span>
            </div>
            <div className="text-xl font-serif italic text-white">{data.duration} mins</div>
          </div>
          <div className="bg-zinc-900/50 p-4 rounded-xl border border-zinc-800/50">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-3 h-3 text-zinc-500" />
              <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter">Intensity</span>
            </div>
            <div className="text-xl font-serif italic text-violet-400">{data.difficulty}</div>
          </div>
        </div>

        {/* Factors Grid */}
        <div>
          <div className="text-[10px] text-zinc-500 uppercase font-bold mb-3 flex items-center gap-2">
            <Dna className="w-3 h-3" /> Input Parameters
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Array.isArray(data.factors) && data.factors.map((factor, i) => (
              <div key={i} className="flex items-center justify-between px-3 py-2 bg-zinc-900/30 rounded-lg border border-zinc-800/30">
                <div className="flex flex-col">
                  <span className="text-[8px] text-zinc-500 uppercase font-bold">{factor.label}</span>
                  <span className="text-xs text-white">{factor.value}</span>
                </div>
                {getImpactIcon(factor.impact)}
              </div>
            ))}
          </div>
        </div>

        {/* Narrative Reason */}
        <div className="space-y-2">
           <div className="text-[10px] text-zinc-500 uppercase font-bold flex items-center gap-2">
            <Settings className="w-3 h-3" /> Reasoning
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed font-serif italic">
            "{data.reasoning}"
          </p>
        </div>

        {/* Formula Style Explanation */}
        <div className="bg-violet-500/5 border border-violet-500/10 p-4 rounded-xl">
          <div className="text-[9px] text-violet-400/60 uppercase font-bold mb-1 tracking-widest">Decision Formula</div>
          <div className="font-mono text-xs text-violet-300 overflow-x-auto whitespace-nowrap scrollbar-hide py-1">
             {data.formula}
          </div>
        </div>

        {/* Health Warning */}
        {data.healthWarning && (
          <div className="flex gap-3 p-4 bg-rose-500/5 border border-rose-500/10 rounded-xl">
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
            <p className="text-xs text-rose-400/80 leading-relaxed italic">
              {data.healthWarning}
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
};
