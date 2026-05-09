import { GoogleGenAI, Type } from "@google/genai";
import { withRetry, safeParseJSON } from "../lib/aiUtils";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
const FLASH_MODEL = "gemini-3-flash-preview";

function checkApiKey() {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'undefined') {
    throw new Error('GEMINI_API_KEY is missing or invalid. Please configure it in Settings.');
  }
}

export async function getStudyRecommendation(payload: any) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      contents: `As ZGuide AI, give a comprehensive study recommendation based on this context: ${JSON.stringify(payload)}. 
      
      Return STRICT JSON format:
      { 
        "recommendation": "main summary", 
        "duration": number (minutes), 
        "difficulty": "Easy" | "Medium" | "Hard", 
        "reasoning": "detailed explanation", 
        "factors": [
          { "label": "e.g. Energy", "value": "High", "impact": "positive" | "negative" | "neutral" }
        ], 
        "confidence": number (0-100), 
        "formula": "e.g. Health + Focus / 2", 
        "healthWarning": "optional warning if burnout risk high" 
      }`
    });
    return safeParseJSON(response.text || '{}', {
      recommendation: 'Unable to generate recommendation',
      duration: 0,
      difficulty: 'N/A',
      reasoning: 'AI failed to provide reasoning',
      factors: [],
      confidence: 0,
      formula: 'No data',
      healthWarning: null
    });
  });
}

export async function analyzeBurnout(checkins: any[]) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      contents: `Analyze these recent health checkins for burnout risk: ${JSON.stringify(checkins)}. 
      
      Return JSON:
      { 
        "level": "Low" | "Medium" | "High", 
        "cause": "main driver", 
        "adjustment": "recommended change", 
        "explanation": "why" 
      }`
    });
    return safeParseJSON(response.text || '{}', {
      level: 'Low',
      cause: 'Insufficient data',
      adjustment: 'Continue tracking',
      explanation: 'Not enough data points yet.'
    });
  });
}

export async function analyzeMood(journal: string) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      contents: `Analyze mood and social pressure from this journal: "${journal}". 
      
      Return JSON:
      { 
        "mood": "happy" | "stressed" | "sad" | "anxious" | "neutral", 
        "socialPressure": number (0-10), 
        "insight": "AI insight", 
        "suggestion": "what to do" 
      }`
    });
    return safeParseJSON(response.text || '{}', {
      mood: 'neutral',
      socialPressure: 0,
      insight: 'Nothing significant found.',
      suggestion: 'Keep writing.'
    });
  });
}

export async function rebuildDay(reason: string, missedTasks: string[], hoursLeft: number) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: "You are ZGuide Recovery AI. Your job is to help students who missed their study targets to pivot effectively without guilt. Provide a detailed, realistic strategy for the remaining hours tonight and necessary adjustments for tomorrow.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tonight: { type: Type.STRING },
            tomorrowAdjustment: { type: Type.STRING },
            guiltFreeMessage: { type: Type.STRING }
          },
          required: ["tonight", "tomorrowAdjustment", "guiltFreeMessage"]
        }
      },
      contents: `REASON FOR FAILURE: ${reason}
      MISSED TASKS: ${missedTasks.join(", ")}
      HOURS LEFT TODAY: ${hoursLeft} hours
      
      Generate a recovery plan.`
    });
    return safeParseJSON(response.text || '{}', {
      tonight: "Take it easy and focus on a single high-impact task.",
      tomorrowAdjustment: "Shift the missed tasks to tomorrow morning with fresh energy.",
      guiltFreeMessage: "Progress isn't linear. You're doing fine by showing up now."
    });
  });
}

export async function generateEmergencyPlan(subject: string, examDate: string, hoursAvailable: number, confidence: number) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: "You are ZGuide Crisis AI. You create extremely detailed high-yield study plans for students who have an exam soon and limited hours. Focus ONLY on things that will improve their grade the most. Be specific and structured.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plan: { type: Type.ARRAY, items: { type: Type.STRING } },
            highPriority: { type: Type.ARRAY, items: { type: Type.STRING } },
            skip: { type: Type.ARRAY, items: { type: Type.STRING } },
            healthAdvice: { type: Type.STRING }
          },
          required: ["plan", "highPriority", "skip", "healthAdvice"]
        }
      },
      contents: `EXAM SUBJECT: ${subject}
      EXAM DATE: ${examDate}
      HOURS AVAILABLE: ${hoursAvailable}
      CONFIDENCE LEVEL: ${confidence}%
      
      Generate a detailed emergency plan.`
    });
    return safeParseJSON(response.text || '{}', {
      plan: ["Focus on core concepts"],
      highPriority: ["Fundamentals"],
      skip: ["Niche topics"],
      healthAdvice: "Stay calm and hydrated."
    });
  });
}

export async function getHealthIntelligence(data: {
  weather: any,
  sleep: any,
  mood: string,
  stress: number,
  energy: number,
  recentActivity: any[]
}) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: `You are ZGuide Health Intelligence AI. 
        Analyze weather, sleep, mood, and stress to provide actionable health and study advice.
        Keep it practical, supportive, and human-like.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            todayInsight: { type: Type.STRING },
            weatherImpact: { type: Type.STRING },
            mentalAdvice: { type: Type.STRING },
            physicalAdvice: { type: Type.STRING },
            studyAdjustment: { type: Type.STRING },
            nutritionTip: { type: Type.STRING },
            exerciseSuggestion: { type: Type.STRING },
            burnoutRisk: { type: Type.STRING },
            focusWindow: { type: Type.STRING },
            motivationalQuote: { type: Type.STRING }
          },
          required: ["todayInsight", "weatherImpact", "mentalAdvice", "physicalAdvice", "studyAdjustment", "nutritionTip", "exerciseSuggestion", "burnoutRisk", "focusWindow", "motivationalQuote"]
        }
      },
      contents: `CONTEXT:
      Weather: ${JSON.stringify(data.weather)}
      Sleep: ${JSON.stringify(data.sleep)}
      Mood: ${data.mood}
      Stress Level: ${data.stress}/10
      Energy: ${data.energy}/10
      Recent Activity: ${JSON.stringify(data.recentActivity)}

      Generate a comprehensive health intelligence report.`
    });
    return safeParseJSON<any>(response.text || '{}', {
        todayInsight: "Analyzing your data...",
        weatherImpact: "N/A",
        mentalAdvice: "Stay focused",
        physicalAdvice: "Keep moving",
        studyAdjustment: "Original plan",
        nutritionTip: "Eat well",
        exerciseSuggestion: "Light stretch",
        burnoutRisk: "Low",
        focusWindow: "Unknown",
        motivationalQuote: "Your potential is infinite. Keep pushing."
    });
  });
}

export async function solveWeakness(payload: any) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: "You are ZGuide Tutoring AI. Analyze a student's weak topic and generate a comprehensive mastery roadmap. Provide a phase-by-phase learning path with specific tasks, high-quality learning resources (videos, articles, textbooks), and recommended practice exams or quizzes. Be extremely structured and detailed.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tutorAdvice: { type: Type.STRING },
            scoreGapAnalysis: { type: Type.STRING },
            roadmap: { 
              type: Type.ARRAY, 
              items: { 
                type: Type.OBJECT,
                properties: {
                  phaseNumber: { type: Type.NUMBER },
                  phaseTitle: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        practiceInstruction: { type: Type.STRING },
                        difficulty: { type: Type.STRING, enum: ["Easy", "Medium", "Hard"] },
                        estimatedMinutes: { type: Type.NUMBER }
                      },
                      required: ["title", "description", "practiceInstruction", "difficulty", "estimatedMinutes"]
                    }
                  }
                },
                required: ["phaseNumber", "phaseTitle", "tasks"]
              }
            },
            resources: { 
              type: Type.ARRAY, 
              items: { 
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  type: { type: Type.STRING, enum: ["Video", "Article", "Interactive", "PDF", "Other"] },
                  platform: { type: Type.STRING },
                  url: { type: Type.STRING },
                  reason: { type: Type.STRING }
                },
                required: ["title", "type", "platform", "url", "reason"]
              }
            },
            recommendedExams: { 
              type: Type.ARRAY, 
              items: { 
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  platform: { type: Type.STRING },
                  url: { type: Type.STRING },
                  difficulty: { type: Type.STRING, enum: ["Easy", "Medium", "Hard"] },
                  estimatedDuration: { type: Type.STRING },
                  skillTested: { type: Type.STRING },
                  reason: { type: Type.STRING }
                },
                required: ["title", "platform", "url", "difficulty", "estimatedDuration", "skillTested", "reason"]
              }
            }
          },
          required: ["tutorAdvice", "scoreGapAnalysis", "roadmap", "resources", "recommendedExams"]
        }
      },
      contents: `STUDENT PERFORMANCE DATA: ${JSON.stringify(payload)}
      
      Generate a detailed mastery plan with structured roadmap, resources, and exams.`
    });
    return safeParseJSON(response.text || '{}', {
        tutorAdvice: "Mastery plan generated.", 
        scoreGapAnalysis: "Analysis unavailable.",
        roadmap: [], 
        resources: [], 
        recommendedExams: [] 
    });
  });
}

export async function generateProgressAnalysis(metrics: any, performanceData: any[], radarData: any[]) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: "You are ZGuide Intelligence AI. Your task is to analyze a student's study metrics and provide a deep, high-level intelligence report. Focus on the relationship between metrics like accuracy, focus time, and adherence. Mention specific trends and provide a forward-looking recommendation based on stability and cognitive balance. Keep the analysis concise, italic, and supportive.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analysis: { type: Type.STRING },
            netEfficiency: { type: Type.NUMBER }
          },
          required: ["analysis", "netEfficiency"]
        }
      },
      contents: `STUDENT METRICS:
      - Average Accuracy: ${metrics.accuracy} (Trend: ${metrics.accuracyTrend})
      - Total Focus Time: ${metrics.focusTime} (Trend: ${metrics.focusTrend})
      - Adherence Rate: ${metrics.adherence} (Trend: ${metrics.adherenceTrend})
      
      PERFORMANCE CURVE: ${JSON.stringify(performanceData)}
      COGNITIVE BALANCE: ${JSON.stringify(radarData)}
      
      Generate a deep intelligence report. Return analysis as a single paragraph string and netEfficiency as a number between 0 and 100.`
    });
    return safeParseJSON(response.text || '{}', {
      analysis: "Your cognitive mapping is in progress. Continue maintaining your current study streak for a more detailed analysis of your synaptic growth patterns.",
      netEfficiency: 75
    });
  });
}

export async function generateParentalAdvice(studentName: string, metrics: any, recentCheckins: any[]) {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: `You are ZGuide Parental Intelligence AI. Your task is to analyze study and health metrics of a student named ${studentName} and provide empathetic, non-judgmental, and strategically useful advice to their parent. 
        Focus on identifying 'Survival Mode' (high stress/low sleep) or 'Growth Mode' (balance). 
        Advise the parent on EXACTLY how to communicate (e.g., 'Validated persistence over outcome') based on the data. 
        Keep it concise, supportive, and professional. Return as JSON.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            empathyAdvice: { type: Type.STRING },
            summary: { type: Type.STRING },
            healthIndex: { type: Type.STRING, enum: ["Optimal", "Balanced", "Under Strain", "Critical Reserve"] },
            actions: { 
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["empathyAdvice", "summary", "healthIndex", "actions"]
        }
      },
      contents: `STUDENT: ${studentName}
      METRICS: ${JSON.stringify(metrics)}
      RECENT VITALS: ${JSON.stringify(recentCheckins)}
      
      Generate the parent report.`
    });
    return safeParseJSON(response.text || '{}', {
      empathyAdvice: "Focus on creating a supportive environment. The student is navigating complex learning curves.",
      summary: "Biological markers are stabilizing. Continuing to monitor for consistency.",
      healthIndex: "Balanced",
      actions: ["Validate effort before results", "Ensure hydration and rest", "Protect evening recovery time"]
    });
  });
}
