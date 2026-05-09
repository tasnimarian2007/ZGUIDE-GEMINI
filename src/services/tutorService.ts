import { GoogleGenAI, Type } from "@google/genai";
import { withRetry, safeParseJSON } from "../lib/aiUtils";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

function checkApiKey() {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'undefined') {
    throw new Error('GEMINI_API_KEY is missing or invalid. Please configure it in Settings.');
  }
}

const PRO_MODEL = "gemini-3-flash-preview";
const FLASH_MODEL = "gemini-3-flash-preview";

const MATH_PROMPT = `
MATH FORMATTING RULES (STRICT/CRITICAL):
1. ALWAYS use standard LaTeX for all mathematical expressions.
2. Use \\( ... \\) for inline math (e.g., \\( x = 2 \\)).
3. Use \\[ ... \\] for block equations (e.g., \\[ f(x) = \\frac{ax+b}{c} \\]).
4. NEVER use broken, non-standard tokens like (frac), (sqrt), (*), (plus), (minus), (equal).
5. DO NOT use words for symbols; use LaTeX (e.g., \\pi instead of "pi").
6. Fractions MUST be \\frac{numerator}{denominator}.
7. Multiplication: Use 3x, 2(x+1). Do NOT use * or \\times unless necessary for scientific notation.
8. Each step in a solution MUST be clearly separated and properly formatted.
9. Output MUST be visually clean like a textbook.
10. If you fail these rules, the student will not understand. BE PRECISE.
`;

function cleanMath(text: string): string {
  if (!text) return '';
  return text
    // Fix broken tokens recursively until none left
    .replace(/\(frac\)\((.*?)\)\((.*?)\)/g, '\\frac{$1}{$2}')
    .replace(/\(sqrt\)\((.*?)\)/g, '\\sqrt{$1}')
    .replace(/\(root\)\((.*?)\)/g, '\\sqrt{$1}')
    .replace(/\(pow\)\((.*?)\)\((.*?)\)/g, '{$1}^{$2}')
    .replace(/\(\+\)/g, ' + ')
    .replace(/\(\-\)/g, ' - ')
    .replace(/\(\*\)/g, '') 
    .replace(/\(\/\)/g, ' / ')
    .replace(/\(equal\)/g, ' = ')
    .replace(/\(plus\)/g, ' + ')
    .replace(/\(minus\)/g, ' - ')
    .replace(/\(times\)/g, ' \\times ')
    .replace(/\(div\)/g, ' \\div ')
    .replace(/\(dot\)/g, ' \\cdot ')
    .replace(/\(x\)/g, 'x')
    .replace(/\(y\)/g, 'y')
    .replace(/\(\(/g, '(')
    .replace(/\)\)/g, ')')
    // Remove double spaces introduced by replacements
    .replace(/\s+/g, ' ')
    ;
}

export interface TutorProfile {
  grade: string;
  subject: string;
  topic: string;
  depth_level: 'basic' | 'moderate' | 'deep';
  mood: string;
}

export interface QuizQuestion {
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
  type: 'mcq' | 'short_answer';
}

export interface QuizResult {
  score: number;
  weak_topics: string[];
  strengths: string[];
  recommended_actions: string[];
}

export const generateLecture = async (profile: TutorProfile, previousContext?: string) => {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: PRO_MODEL,
      config: {
        systemInstruction: `You are a friendly, highly intelligent AI Tutor inside ZGuide.
Your teaching style adapts based on:
- Student grade: ${profile.grade}
- Subject: ${profile.subject}
- Topic: ${profile.topic}
- Depth level: ${profile.depth_level}
- Emotional state: ${profile.mood}

RULES:
- Always be engaging, friendly, and human-like.
- Include concrete examples.
- Adjust complexity based on grade + depth.
- If depth is "deep", use a structured format with 10+ sources at end.
${MATH_PROMPT}`,
      },
      contents: `Generate a comprehensive lecture on the topic: ${profile.topic}.
Current Depth Level: ${profile.depth_level}.
${previousContext ? `Context: ${previousContext}` : ''}
Output as Markdown. ALL mathematical formulas MUST follow the strict LaTeX formatting rules provided. DO NOT use broken tokens.`,
    });

    return cleanMath(response.text || '');
  });
};

export const generateSummary = async (content: string) => {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: `You are an educational content summarizer. 
        ${MATH_PROMPT}
        Translate any raw or broken math tokens into clean LaTeX.`,
      },
      contents: `Summarize the following educational content into structured notes, key points, and a simplified explanation.
      
      CONTENT:
      ${content}

      Output as Markdown. Apply the math formatting rules to all equations.`,
    });
    return cleanMath(response.text || '');
  });
};

export const generateExam = async (topic: string, grade: string, mode: 'short' | 'deep') => {
  checkApiKey();
  return withRetry(async () => {
    const count = mode === 'short' ? 5 : 20;
    const response = await ai.models.generateContent({
      model: PRO_MODEL,
      config: {
        systemInstruction: `You are an expert question bank generator.
        ${MATH_PROMPT}
        Questions must be clear and adapt to the student's grade: ${grade}.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correct_answer: { type: Type.STRING },
              explanation: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["mcq", "short_answer"] }
            },
            required: ["question", "correct_answer", "explanation", "type"]
          }
        }
      },
      contents: `Generate a ${mode} exam for topic "${topic}" at ${grade} grade level. Include ${count} questions. 
      Ensure all questions and explanations follow the provided math formatting rules.`,
    });

    const questions = safeParseJSON(response.text || '[]', []);
    return questions.map((q: any) => ({
      ...q,
      question: cleanMath(q.question),
      explanation: cleanMath(q.explanation),
      options: q.options ? q.options.map((o: string) => cleanMath(o)) : undefined
    })) as QuizQuestion[];
  });
};

export const solveProblemFromImage = async (base64Image: string, mimeType: string, profile: TutorProfile) => {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: PRO_MODEL,
      config: {
        systemInstruction: `You are an expert problem solver.
        ${MATH_PROMPT}
        Analyze image problems and provide step-by-step solutions for a student at grade: ${profile.grade}.`,
      },
      contents: {
        parts: [
          { inlineData: { data: base64Image, mimeType } },
          { text: `Analyze this image problem related to ${profile.subject}: ${profile.topic}. Explain and solve step-by-step.
          
          Depth: ${profile.depth_level}.
          
          Each step MUST be properly formatted using LaTeX. Analyze and solve strictly following the math formatting rules provided.` }
        ]
      }
    });

    return cleanMath(response.text || '');
  });
};

export const evaluateExam = async (topic: string, results: { question: string, userAnswer: string, correctAnswer: string }[]) => {
  checkApiKey();
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: FLASH_MODEL,
      config: {
        systemInstruction: `You are an expert exam evaluator.
        ${MATH_PROMPT}
        Feedback must be encouraging and clear.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            weak_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommended_actions: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["score", "weak_topics", "strengths", "recommended_actions"]
        }
      },
      contents: `Evaluate performance on "${topic}": ${JSON.stringify(results)}. Provide detailed feedback in the strengths, weak_topics, and recommended_actions fields.
      
      Ensure all feedback follows the provided math formatting rules.`,
    });

    const evalData = safeParseJSON<any>(response.text || '{}', {});
    return {
      ...evalData,
      weak_topics: (evalData.weak_topics || []).map((t: string) => cleanMath(t)),
      strengths: (evalData.strengths || []).map((s: string) => cleanMath(s)),
      recommended_actions: (evalData.recommended_actions || []).map((a: string) => cleanMath(a))
    } as QuizResult;
  });
};
