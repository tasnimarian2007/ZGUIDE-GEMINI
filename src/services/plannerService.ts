import { GoogleGenAI, Type } from "@google/genai";
import { withRetry, safeParseJSON } from "../lib/aiUtils";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

function checkApiKey() {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'undefined') {
    throw new Error('GEMINI_API_KEY is missing or invalid. Please configure it in Settings.');
  }
}

const MODEL = "gemini-3-flash-preview";

export interface TimeBlock {
  id: string;
  time: string;
  activity: string;
  type: 'study' | 'break' | 'personal' | 'activity';
  subject?: string;
  isCompleted: boolean;
}

export interface DayPlan {
  day: string;
  tasks: TimeBlock[];
}

export interface WeeklyPlan {
  id: string;
  createdAt: string;
  expiresAt: string;
  subjects: string[];
  goals: string;
  plan: DayPlan[];
  strategy: string;
}

export interface PlannerInput {
  subjects: string[];
  weekly_goals: string;
  exams: { subject: string; date: string; priority: 'low' | 'medium' | 'high' }[];
  daily_study_hours: number;
  wake_time: string;
  sleep_time: string;
  extra_activities: { activity: string; day: string; time: string }[];
}

export const generateWeeklyPlan = async (input: PlannerInput): Promise<WeeklyPlan> => {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: MODEL,
      config: {
        systemInstruction: `You are an expert academic planner inside ZGuide. 
        Create a realistic, flexible weekly study routine.
        
        RULES:
        - Do NOT exceed daily study hours.
        - Use 45–60 min study blocks.
        - Add 5–10 min breaks between sessions.
        - Prioritize subjects with upcoming exams.
        - Balance workload across the week.
        - Keep schedule realistic (not overloaded).
        - Ensure output includes specific subjects for each study block.
        - Use a friendly, encouraging tone in strategy.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            strategy: { type: Type.STRING },
            plan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING },
                        activity: { type: Type.STRING },
                        type: { type: Type.STRING, enum: ["study", "break", "personal", "activity"] },
                        subject: { type: Type.STRING }
                      },
                      required: ["time", "activity", "type"]
                    }
                  }
                },
                required: ["day", "tasks"]
              }
            }
          },
          required: ["strategy", "plan"]
        }
      },
      contents: `Create a weekly plan for these subjects: ${input.subjects.join(', ')}.
      Goals: ${input.weekly_goals}
      Exams: ${JSON.stringify(input.exams)}
      Available Study Hours/Day: ${input.daily_study_hours}
      Wake: ${input.wake_time}, Sleep: ${input.sleep_time}
      Constraints: ${JSON.stringify(input.extra_activities)}`
    });

    const data = safeParseJSON<any>(response.text || '{}', { plan: [], strategy: '' });
    
    // Add IDs and completion status
    const planWithIds = data.plan.map((day: any) => ({
      ...day,
      tasks: day.tasks.map((task: any, idx: number) => ({
        ...task,
        id: `${day.day}-${idx}-${Math.random().toString(36).substr(2, 9)}`,
        isCompleted: false
      }))
    }));

    const now = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(now.getDate() + 7);

    return {
      id: Math.random().toString(36).substr(2, 9),
      createdAt: now.toISOString(),
      expiresAt: nextWeek.toISOString(),
      subjects: input.subjects,
      goals: input.weekly_goals,
      plan: planWithIds,
      strategy: data.strategy
    };
  });
};
