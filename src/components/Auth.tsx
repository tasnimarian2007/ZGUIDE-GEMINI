import React, { useState } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Brain, Sparkles, LogIn, UserPlus } from 'lucide-react';

export default function AuthPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        await updateProfile(user, { displayName: fullName });
        
        await setDoc(doc(db, 'profiles', user.uid), {
          full_name: fullName,
          email: email,
          created_at: new Date().toISOString()
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      // Check if profile exists
      const profileRef = doc(db, 'profiles', user.uid);
      const profileSnap = await getDoc(profileRef);
      
      if (!profileSnap.exists()) {
        await setDoc(profileRef, {
          full_name: user.displayName || 'Student',
          email: user.email,
          created_at: new Date().toISOString()
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-zinc-300 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#111113] border border-zinc-800 p-10 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
        {/* Decorative elements */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-violet-600/10 blur-[80px] rounded-full" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-blue-600/10 blur-[80px] rounded-full" />
        
        <div className="relative z-10">
          <div className="flex flex-col items-center mb-10">
            <div className="w-12 h-12 bg-violet-600 rounded-xl flex items-center justify-center mb-6 shadow-xl shadow-violet-600/20">
              <Brain className="text-white w-6 h-6" />
            </div>
            <h1 className="text-4xl font-serif italic text-white tracking-tight">ZGuide</h1>
            <p className="text-zinc-500 text-xs mt-3 uppercase tracking-[0.2em] font-medium">Second Brain for Students</p>
          </div>

          <form onSubmit={handleAuth} className="space-y-5">
            {isSignUp && (
              <div className="space-y-1.5 focus-within:text-violet-400 transition-colors">
                <label className="block text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#161618] border border-zinc-800 rounded-2xl px-5 py-3.5 text-white text-sm focus:outline-none focus:border-violet-500/50 transition-all placeholder:text-zinc-700"
                  placeholder="e.g. Sarah Chen"
                  required
                />
              </div>
            )}
            <div className="space-y-1.5 focus-within:text-violet-400 transition-colors">
              <label className="block text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#161618] border border-zinc-800 rounded-2xl px-5 py-3.5 text-white text-sm focus:outline-none focus:border-violet-500/50 transition-all placeholder:text-zinc-700"
                placeholder="name@university.edu"
                required
              />
            </div>
            <div className="space-y-1.5 focus-within:text-violet-400 transition-colors">
              <label className="block text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#161618] border border-zinc-800 rounded-2xl px-5 py-3.5 text-white text-sm focus:outline-none focus:border-violet-500/50 transition-all placeholder:text-zinc-700"
                placeholder="••••••••"
                required
              />
            </div>

            {error && <p className="text-rose-500 text-[10px] font-medium mt-2 ml-1 italic">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-violet-600 hover:bg-violet-500 active:scale-[0.98] text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-3 mt-8 shadow-xl shadow-violet-600/30 disabled:opacity-50 disabled:active:scale-100"
            >
              {loading ? <Sparkles className="animate-spin w-4 h-4" /> : (isSignUp ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />)}
              <span className="text-sm uppercase tracking-widest">{isSignUp ? 'Create Profile' : 'Enter Dashboard'}</span>
            </button>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-800"></div>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase tracking-widest">
                <span className="bg-[#111113] px-4 text-zinc-600 font-bold">Or continue with</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full bg-[#161618] hover:bg-zinc-800 border border-zinc-800 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-1 .67-2.28 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span className="text-sm uppercase tracking-widest">Google Account</span>
            </button>
          </form>

          <div className="mt-8 text-center pt-6 border-t border-zinc-800/50">
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-zinc-500 hover:text-violet-400 text-[11px] font-medium transition-colors uppercase tracking-widest"
            >
              {isSignUp ? "Already a member? Sign In" : "New student? Create your brain"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
