import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, RotateCcw, Brain, 
  BookOpen, Calculator, FileText, 
  Send, Sparkles, Zap, ChevronRight, 
  ArrowLeft, Clock, Upload, Image as ImageIcon,
  CheckCircle2, AlertCircle, Loader2,
  Trophy, BookMarked, User
} from 'lucide-react';
import { cn } from '../lib/utils';
import { 
  generateLecture, 
  generateSummary, 
  generateExam, 
  solveProblemFromImage, 
  evaluateExam,
  TutorProfile,
  QuizQuestion,
  QuizResult
} from '../services/tutorService';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';

type TutorMode = 'idle' | 'profiling' | 'lecture' | 'summary' | 'solve' | 'exam' | 'exam_eval';

export default function StudyZone() {
  const { user } = useAuth();
  const [tutorMode, setTutorMode] = useState<TutorMode>('idle');
  const [profile, setProfile] = useState<TutorProfile>({
    grade: 'Grade 10',
    subject: 'Math',
    topic: '',
    depth_level: 'moderate',
    mood: 'neutral'
  });

  const [lectureContent, setLectureContent] = useState('');
  const [summaryContent, setSummaryContent] = useState('');
  const [examQuestions, setExamQuestions] = useState<QuizQuestion[]>([]);
  const [examResults, setExamResults] = useState<QuizResult | null>(null);
  const [currentExamIndex, setCurrentExamIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant', content: string }[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [pomodoroTime, setPomodoroTime] = useState(50 * 60);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [errorHeader, setErrorHeader] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, lectureContent]);

  useEffect(() => {
    let interval: any;
    if (isTimerActive && pomodoroTime > 0) {
      interval = setInterval(() => setPomodoroTime(t => t - 1), 1000);
    } else if (pomodoroTime === 0) {
      setIsTimerActive(false);
    }
    return () => clearInterval(interval);
  }, [isTimerActive, pomodoroTime]);

  const handleStartProfiling = () => setTutorMode('profiling');

  const handleInitializeTutor = async (mode: TutorMode) => {
    if (!profile.topic) return;
    setIsLoading(true);
    setTutorMode(mode);
    try {
      if (mode === 'lecture') {
        const content = await generateLecture(profile);
        setLectureContent(content || '');
      } else if (mode === 'exam') {
        const questions = await generateExam(profile.topic, profile.grade, profile.depth_level === 'deep' ? 'deep' : 'short');
        setExamQuestions(questions);
        setCurrentExamIndex(0);
        setUserAnswers({});
      }
    } catch (err: any) {
      console.error(err);
      setErrorHeader(err.message?.includes('429') ? "Rate limit reached. Please wait a moment." : "Failed to generate content. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;
    const userMsg = inputValue;
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInputValue('');
    setIsLoading(true);

    try {
      const response = await generateLecture(profile, `Previous chat: ${JSON.stringify(chatMessages)}\nUser question: ${userMsg}`);
      setChatMessages(prev => [...prev, { role: 'assistant', content: response || '' }]);
    } catch (err: any) {
      console.error(err);
      setErrorHeader(err.message?.includes('429') ? "Rate limit reached. Please wait a moment." : "Failed to send message.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleExamSubmit = async () => {
    setIsLoading(true);
    try {
      const examData = examQuestions.map((q, idx) => ({
        question: q.question,
        userAnswer: userAnswers[idx] || '',
        correctAnswer: q.correct_answer
      }));
      const evaluation = await evaluateExam(profile.topic, examData);
      setExamResults(evaluation);
      setTutorMode('exam_eval');

      if (user) {
        const path = 'exam_logs';
        try {
          await addDoc(collection(db, path), {
            user_id: user.uid,
            topic: profile.topic,
            score: evaluation.score,
            grade: profile.grade,
            timestamp: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      setIsLoading(true);
      setTutorMode('solve');
      try {
        const solution = await solveProblemFromImage(base64, file.type, profile);
        setChatMessages([{ role: 'assistant', content: solution || '' }]);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <div ref={containerRef} className="min-h-[85vh] bg-black text-zinc-300 font-sans p-6 rounded-[2.5rem] border border-zinc-900 shadow-2xl relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,#1e1b4b_0%,transparent_50%)] pointer-events-none" />
      
      <div className="absolute top-8 right-8 z-50 flex flex-col items-end gap-3">
        <AnimatePresence>
          {errorHeader && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-red-500/10 border border-red-500/20 text-red-500 px-4 py-2 rounded-xl flex items-center gap-2 text-xs font-bold shadow-lg backdrop-blur-md"
            >
              <AlertCircle size={14} />
              {errorHeader}
              <button onClick={() => setErrorHeader(null)} className="ml-2 hover:text-white">×</button>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div 
          drag
          dragConstraints={containerRef}
          dragElastic={0.1}
          whileDrag={{ scale: 1.05, cursor: 'grabbing' }}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-black/50 backdrop-blur-xl border border-zinc-800 rounded-2xl p-4 flex flex-col items-center gap-2 shadow-lg cursor-grab active:cursor-grabbing select-none"
        >
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
            <Clock className="w-3 h-3" />
            Focus Session
          </div>
          <div className="text-2xl font-mono text-white tracking-tighter tabular-nums">
            {formatTime(pomodoroTime)}
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setIsTimerActive(!isTimerActive)}
              className="p-1.5 rounded-lg bg-violet-600/20 text-violet-400 hover:bg-violet-600/30 transition-colors"
            >
              {isTimerActive ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button 
              onClick={() => {
                setIsTimerActive(false);
                setPomodoroTime(50 * 60);
              }}
              className="p-1.5 rounded-lg bg-zinc-800 text-zinc-500 hover:text-white transition-colors"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </motion.div>
      </div>

      <AnimatePresence mode="wait">
        {tutorMode === 'idle' && (
          <motion.div 
            key="idle"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="flex flex-col items-center justify-center min-h-[70vh] text-center"
          >
            <div className="w-20 h-20 bg-violet-600/10 rounded-3xl flex items-center justify-center mb-8 border border-violet-500/20 shadow-[0_0_50px_-12px_rgba(139,92,246,0.3)]">
              <Brain className="w-10 h-10 text-violet-500" />
            </div>
            <h1 className="text-4xl md:text-6xl font-serif italic text-white tracking-tight mb-6">
              Adaptive Tutor.
            </h1>
            <p className="text-zinc-500 max-w-lg mx-auto mb-12 leading-relaxed">
              ZGuide's AI-driven system that adjusts difficulty, explanation style, and depth based on your performance and cognitive state.
            </p>
            <button 
              onClick={handleStartProfiling}
              className="px-10 py-4 bg-violet-600 text-white rounded-full font-bold uppercase tracking-widest hover:bg-violet-500 transition-all shadow-xl shadow-violet-600/20 flex items-center gap-3 group"
            >
              Start Learning Session
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        )}

        {tutorMode === 'profiling' && (
          <motion.div 
            key="profiling"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-2xl mx-auto py-12"
          >
            <div className="flex items-center gap-3 mb-10">
              <button 
                onClick={() => setTutorMode('idle')}
                className="p-2 text-zinc-500 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-2xl font-serif italic text-white">Setup Session Profile</h2>
            </div>

            <div className="space-y-8 bg-zinc-900/30 border border-zinc-800 p-8 rounded-[2rem]">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Grade Level</label>
                  <select 
                    value={profile.grade}
                    onChange={e => setProfile({...profile, grade: e.target.value})}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 appearance-none"
                  >
                    <option>Grade 9</option>
                    <option>Grade 10</option>
                    <option>Grade 11</option>
                    <option>Grade 12</option>
                    <option>University</option>
                    <option>Professional</option>
                  </select>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Subject</label>
                  <select 
                    value={profile.subject}
                    onChange={e => setProfile({...profile, subject: e.target.value})}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 appearance-none"
                  >
                    <option>Math</option>
                    <option>Physics</option>
                    <option>Chemistry</option>
                    <option>Biology</option>
                    <option>History</option>
                    <option>Literature</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Topic of Interest</label>
                <input 
                  type="text"
                  placeholder="e.g. Linear Functions, Photosynthesis, WW2..."
                  value={profile.topic}
                  onChange={e => setProfile({...profile, topic: e.target.value})}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Depth Level</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['basic', 'moderate', 'deep'] as const).map(d => (
                    <button
                      key={d}
                      onClick={() => setProfile({...profile, depth_level: d})}
                      className={cn(
                        "py-3 rounded-xl border text-xs font-bold uppercase tracking-widest transition-all",
                        profile.depth_level === d 
                          ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20" 
                          : "bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:border-zinc-700"
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-6">
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => handleInitializeTutor('lecture')}
                    disabled={!profile.topic || isLoading}
                    className="w-full py-4 bg-violet-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed group"
                  >
                    {isLoading ? <Loader2 className="animate-spin" /> : <BookOpen size={18} className="group-hover:scale-110 transition-transform" />}
                    Start Lecture
                  </button>
                  <button 
                    onClick={() => handleInitializeTutor('exam')}
                    disabled={!profile.topic || isLoading}
                    className="w-full py-4 bg-zinc-800 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed border border-zinc-700 group"
                  >
                    {isLoading ? <Loader2 className="animate-spin" /> : <Zap size={18} className="text-amber-500 group-hover:scale-110 transition-transform" />}
                    Take Exam
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {(tutorMode === 'lecture' || tutorMode === 'solve' || tutorMode === 'summary') && (
          <motion.div 
            key="active-session"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="h-[75vh] flex gap-6"
          >
            <div className="w-64 space-y-4 shrink-0">
              <div className="bg-zinc-900/50 border border-zinc-800 p-5 rounded-3xl">
                <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-4">Topic</div>
                <div className="text-white font-serif italic text-lg leading-tight mb-2 truncate">{profile.topic}</div>
                <div className="text-[10px] text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-full inline-block border border-violet-500/20">
                  {profile.depth_level.toUpperCase()} DEPTH
                </div>
              </div>

              <div className="space-y-2">
                <ModeButton 
                  icon={BookOpen} 
                  label="Lecture" 
                  active={tutorMode === 'lecture'} 
                  onClick={() => handleInitializeTutor('lecture')} 
                />
                <ModeButton 
                  icon={FileText} 
                  label="Quick Recap" 
                  active={tutorMode === 'summary'} 
                  onClick={async () => {
                    if (!lectureContent && tutorMode !== 'summary') return;
                    setIsLoading(true);
                    setTutorMode('summary');
                    if (!summaryContent) {
                        const s = await generateSummary(lectureContent || "Educational content placeholder");
                        setSummaryContent(s || '');
                    }
                    setIsLoading(false);
                  }} 
                />
                <ModeButton 
                  icon={Calculator} 
                  label="Solve Problem" 
                  active={tutorMode === 'solve'} 
                  onClick={() => setTutorMode('solve')} 
                />
                <ModeButton 
                  icon={Zap} 
                  label="Exam Mode" 
                  active={(tutorMode as string) === 'exam'} 
                  onClick={() => handleInitializeTutor('exam')} 
                />
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 p-5 rounded-3xl">
                 <label className="flex items-center gap-2 text-xs font-semibold text-zinc-400 cursor-pointer hover:text-white transition-colors">
                    <Upload className="w-4 h-4" />
                    Upload Image
                    <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                 </label>
              </div>
              <button 
                onClick={() => setTutorMode('profiling')}
                className="w-full flex items-center justify-center gap-2 p-3 text-zinc-600 hover:text-zinc-400 transition-colors text-[10px] uppercase font-bold tracking-widest"
              >
                <ArrowLeft size={12} /> Exit Session
              </button>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col bg-[#0a0a0c] border border-zinc-800 rounded-[2.5rem] shadow-2xl relative">
               <div className="flex-1 overflow-y-auto p-8 custom-scrollbar" ref={chatScrollRef}>
                 {tutorMode === 'lecture' && (
                   <div className="markdown-body prose prose-invert prose-zinc max-w-none">
                     <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{lectureContent}</ReactMarkdown>
                   </div>
                 )}
                 {tutorMode === 'summary' && (
                   <div className="markdown-body prose prose-invert prose-zinc max-w-none">
                     <div className="flex items-center gap-3 mb-8">
                       <Zap className="text-amber-500" />
                       <h2 className="text-2xl font-serif italic m-0">Quick Recap</h2>
                     </div>
                     <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{summaryContent}</ReactMarkdown>
                   </div>
                 )}
                 {(tutorMode === 'solve' || chatMessages.length > 0) && (
                   <div className="space-y-6">
                     {chatMessages.map((msg, i) => (
                       <div key={i} className={cn(
                         "flex gap-4",
                         msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                       )}>
                         <div className={cn(
                           "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                           msg.role === 'user' ? "bg-violet-600/10" : "bg-zinc-800/50"
                         )}>
                           {msg.role === 'user' ? <User size={16} className="text-violet-400" /> : <Sparkles className="w-5 h-5 text-violet-400" />}
                         </div>
                         <div className={cn(
                           "max-w-[85%] rounded-[2rem] px-6 py-4 text-sm leading-relaxed",
                           msg.role === 'user' ? "bg-violet-600 text-white shadow-lg shadow-violet-600/10" : "bg-zinc-900 border border-zinc-800 text-zinc-300"
                         )}>
                            <div className="markdown-body prose prose-invert prose-sm max-w-none">
                              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{msg.content}</ReactMarkdown>
                            </div>
                         </div>
                       </div>
                     ))}
                   </div>
                 )}
                 {isLoading && (
                   <div className="flex items-center gap-3 py-6 text-zinc-500 italic font-serif">
                     <Loader2 className="animate-spin w-4 h-4" />
                     Synthesizing response...
                   </div>
                 )}
               </div>

               <div className="p-6 border-t border-zinc-800 bg-zinc-900/20 backdrop-blur-md">
                  <div className="relative flex items-center gap-3">
                    <input 
                      type="text"
                      placeholder="Ask for clarification or a new example..."
                      value={inputValue}
                      onChange={e => setInputValue(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-full px-6 py-3.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 placeholder:text-zinc-600 transition-all"
                    />
                    <button 
                      onClick={handleSendMessage}
                      className="w-12 h-12 bg-violet-600 rounded-full flex items-center justify-center text-white hover:bg-violet-500 shadow-lg shadow-violet-600/20 transition-all active:scale-95"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
               </div>
            </div>
          </motion.div>
        )}

        {tutorMode === 'exam' && (
          <motion.div 
            key="exam"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-3xl mx-auto py-12"
          >
            <div className="flex justify-between items-center mb-12">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/20">
                   <Zap className="text-amber-500 w-6 h-6" />
                </div>
                <div>
                   <h2 className="text-xl font-serif italic text-white">Adaptive Exam</h2>
                   <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Topic: {profile.topic}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-mono text-zinc-500 tabular-nums">Question {currentExamIndex + 1}/{examQuestions.length || '?'}</div>
                <div className="w-32 h-1.5 bg-zinc-800 rounded-full mt-2 overflow-hidden">
                   <div 
                    className="h-full bg-amber-500 transition-all duration-500" 
                    style={{ width: `${examQuestions.length ? ((currentExamIndex + 1) / examQuestions.length) * 100 : 0}%` }} 
                   />
                </div>
              </div>
            </div>

            <div className="bg-[#111113] border border-zinc-800 p-10 rounded-[3rem] shadow-2xl min-h-[450px] flex flex-col relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-amber-500/20" />
              
              {isLoading && examQuestions.length === 0 ? (
                 <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                   <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
                   <p className="text-zinc-500 italic font-serif">Generating adaptive questions...</p>
                 </div>
              ) : examQuestions.length > 0 ? (
                <>
                  <div className="text-xl text-white mb-10 leading-relaxed font-medium">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{examQuestions[currentExamIndex].question}</ReactMarkdown>
                  </div>

                  <div className="flex-1 space-y-4">
                    {examQuestions[currentExamIndex].type === 'mcq' ? (
                      examQuestions[currentExamIndex].options?.map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => setUserAnswers({...userAnswers, [currentExamIndex]: opt})}
                          className={cn(
                            "w-full text-left p-5 rounded-2xl border transition-all text-sm group",
                            userAnswers[currentExamIndex] === opt 
                              ? "bg-amber-500/10 border-amber-500/50 text-amber-500" 
                              : "bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                          )}
                        >
                          <span className={cn(
                            "inline-flex w-7 h-7 items-center justify-center rounded-lg border text-xs font-bold mr-4 transition-colors",
                            userAnswers[currentExamIndex] === opt ? "bg-amber-500 border-amber-400 text-black" : "bg-zinc-800 border-zinc-700 text-zinc-500"
                          )}>
                            {String.fromCharCode(65 + i)}
                          </span>
                          <div className="flex-1">
                            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{opt}</ReactMarkdown>
                          </div>
                        </button>
                      ))
                    ) : (
                      <textarea 
                        value={userAnswers[currentExamIndex] || ''}
                        onChange={e => setUserAnswers({...userAnswers, [currentExamIndex]: e.target.value})}
                        placeholder="Type your structured answer here..."
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-white h-48 focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-none placeholder:text-zinc-700"
                      />
                    )}
                  </div>

                  <div className="flex justify-between mt-12 pt-8 border-t border-zinc-800/50">
                    <button 
                      onClick={() => setCurrentExamIndex(prev => Math.max(0, prev - 1))}
                      disabled={currentExamIndex === 0}
                      className="px-6 py-3 text-zinc-500 hover:text-white disabled:opacity-30 flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
                    >
                      <ChevronRight className="rotate-180" size={14} /> Back
                    </button>
                    {currentExamIndex === examQuestions.length - 1 ? (
                      <button 
                        onClick={handleExamSubmit}
                        disabled={isLoading}
                        className="px-10 py-3 bg-amber-500 text-black font-bold rounded-xl hover:bg-amber-400 shadow-xl shadow-amber-500/20 flex items-center gap-2 group transition-all active:scale-95"
                      >
                        {isLoading ? <Loader2 className="animate-spin" /> : <CheckCircle2 size={18} />}
                        Finish Exam
                      </button>
                    ) : (
                      <button 
                        onClick={() => setCurrentExamIndex(prev => prev + 1)}
                        className="px-10 py-3 bg-zinc-800 text-white font-bold rounded-xl hover:bg-zinc-700 flex items-center gap-2 group text-xs uppercase tracking-widest transition-all active:scale-95 border border-zinc-700"
                      >
                        Next <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
            <button 
              onClick={() => setTutorMode('profiling')}
              className="mt-8 mx-auto flex items-center gap-2 text-zinc-600 hover:text-zinc-400 text-[10px] uppercase font-bold tracking-widest"
            >
              Cancel Exam
            </button>
          </motion.div>
        )}

        {tutorMode === 'exam_eval' && examResults && (
          <motion.div 
            key="eval"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto py-12"
          >
            <div className="text-center mb-16">
               <div className="inline-flex w-24 h-24 bg-violet-600/10 rounded-full items-center justify-center border border-violet-500/20 mb-6 shadow-[0_0_50px_-12px_rgba(139,92,246,0.3)]">
                  <Trophy className="w-12 h-12 text-violet-500" />
               </div>
               <h2 className="text-4xl font-serif italic text-white mb-4">Study Session Report</h2>
               <p className="text-zinc-500 uppercase tracking-widest text-[10px] font-bold">Performance Analytics: {profile.topic}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
               <div className="md:col-span-2 space-y-8">
                  <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[3rem]">
                     <h3 className="font-serif italic text-white text-xl mb-8">Learning Insights</h3>
                     <div className="grid grid-cols-2 gap-8">
                        <div className="space-y-4">
                           <div className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest flex items-center gap-2">
                             <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Key Strengths
                           </div>
                           <div className="space-y-3">
                              {examResults.strengths.map((s, i) => (
                                <div key={i} className="text-sm text-zinc-300 leading-relaxed bg-zinc-900/50 p-4 rounded-2xl border border-emerald-500/10">
                                   <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{s}</ReactMarkdown>
                                </div>
                              ))}
                           </div>
                        </div>
                        <div className="space-y-4">
                           <div className="text-[10px] text-amber-500 font-bold uppercase tracking-widest flex items-center gap-2">
                             <div className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Growth Areas
                           </div>
                           <div className="space-y-3">
                              {examResults.weak_topics.map((w, i) => (
                                <div key={i} className="text-sm text-zinc-300 leading-relaxed bg-zinc-900/50 p-4 rounded-2xl border border-amber-500/10">
                                   <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{w}</ReactMarkdown>
                                </div>
                              ))}
                           </div>
                        </div>
                     </div>
                  </div>

                  <div className="bg-[#111113] border border-zinc-800 p-8 rounded-[3rem]">
                     <h3 className="font-serif italic text-white text-xl mb-8">AI-Generated Roadmap</h3>
                     <div className="space-y-4">
                        {examResults.recommended_actions.map((act, i) => (
                          <div key={i} className="flex items-center gap-5 p-5 bg-zinc-900/50 rounded-[2rem] border border-zinc-800 transition-all hover:bg-zinc-800/50 group">
                             <div className="w-10 h-10 rounded-full bg-violet-600/10 flex items-center justify-center text-violet-400 font-serif italic text-lg ring-1 ring-violet-500/20 group-hover:bg-violet-600 group-hover:text-white transition-all shrink-0">
                               {i + 1}
                             </div>
                             <div className="text-sm text-zinc-300 leading-relaxed">
                               <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{act}</ReactMarkdown>
                             </div>
                          </div>
                        ))}
                     </div>
                  </div>
               </div>

               <div className="space-y-8">
                  <div className="bg-gradient-to-br from-violet-600/20 via-black to-black border border-violet-500/20 p-10 rounded-[3rem] text-center shadow-2xl relative overflow-hidden">
                     <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,#8b5cf633_0%,transparent_70%)]" />
                     <div className="text-7xl font-serif italic text-white mb-2 relative tabular-nums">{examResults.score}%</div>
                     <div className="text-[10px] text-violet-400 uppercase tracking-widest font-bold tracking-[0.2em] relative">Accuracy Score</div>
                  </div>

                  <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-[3rem] space-y-6">
                     <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Selection Menu</div>
                     <button 
                      onClick={() => setTutorMode('profiling')}
                      className="w-full py-4 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 transition-all flex items-center justify-center gap-2 group active:scale-95 shadow-xl"
                     >
                       <BookMarked size={18} /> New Session
                     </button>
                     <button 
                      onClick={() => handleInitializeTutor('lecture')}
                      className="w-full py-4 bg-zinc-800 text-white font-bold rounded-2xl hover:bg-zinc-700 transition-all border border-zinc-700 flex items-center justify-center gap-2 active:scale-95"
                     >
                       <RotateCcw size={18} /> Restart Session
                     </button>
                  </div>
               </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ModeButton({ icon: Icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-5 py-4 rounded-2xl text-[10px] font-bold uppercase tracking-[0.15em] transition-all border",
        active 
          ? "bg-violet-600 border-violet-500 text-white shadow-xl shadow-violet-600/20" 
          : "bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
      )}
    >
      <Icon size={16} className={cn(active ? "text-white" : "text-zinc-600")} />
      {label}
    </button>
  );
}
