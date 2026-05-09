import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const calculateHealthScore = (data: {
  sleep: number;
  mood: string;
  energy: string;
  stress: number;
  hydration: number;
  pressure: number;
}) => {
  // Simple heuristic for score calculation
  let score = 0;
  const sleep = data.sleep || 0;
  const stress = data.stress || 0;
  const hydration = data.hydration || 0;
  const pressure = data.pressure || 0;

  score += Math.min(sleep * 10, 80) * 0.3; // Sleep (max 8hrs, 30%)
  
  const moodMap: Record<string, number> = { 'calm': 100, 'motivated': 90, 'tired': 60, 'stressed': 40, 'anxious': 30, 'overwhelmed': 20 };
  score += (moodMap[data.mood] || 50) * 0.2; // Mood (20%)
  
  const energyMap: Record<string, number> = { 'high': 100, 'moderate': 70, 'low': 30 };
  score += (energyMap[data.energy] || 50) * 0.15; // Energy (15%)
  
  score += (100 - (stress * 10)) * 0.15; // Stress (inverse, 15%)
  score += Math.min(hydration * 10, 100) * 0.1; // Hydration (10%)
  score += (100 - (pressure * 10)) * 0.1; // Pressure (inverse, 10%)
  
  return Math.round(score || 0);
};
