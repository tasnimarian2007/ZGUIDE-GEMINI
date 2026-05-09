
export function safeParseJSON<T>(text: string, defaultValue: T): T {
  try {
    let cleaned = text.trim();
    
    // Find absolute boundaries of JSON object or array
    const firstBrace = cleaned.indexOf('{');
    const firstBracket = cleaned.indexOf('[');
    
    let start = -1;
    if (firstBrace !== -1 && firstBracket !== -1) start = Math.min(firstBrace, firstBracket);
    else if (firstBrace !== -1) start = firstBrace;
    else if (firstBracket !== -1) start = firstBracket;

    const lastBrace = cleaned.lastIndexOf('}');
    const lastBracket = cleaned.lastIndexOf(']');
    const end = Math.max(lastBrace, lastBracket);
    
    if (start !== -1 && end !== -1 && end > start) {
      cleaned = cleaned.substring(start, end + 1);
    }

    return JSON.parse(cleaned) as T;
  } catch (e) {
    console.error("Failed to parse JSON from AI response:", text, e);
    return defaultValue;
  }
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2, delay = 1000): Promise<T> {
  let lastError: any;
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      // If it's a 429 error, retry after delay
      const isRateLimit = error?.message?.includes('429') || 
                          error?.status === 429 || 
                          (error?.error?.code === 429);
      
      if (isRateLimit) {
        if (i < maxRetries) {
          console.warn(`AI Rate limit hit, retrying in ${delay * (i + 1)}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
          continue;
        }
        throw new Error('You have reached the Gemini API quota limit. On the free plan, you may need to wait a minute or two before trying again. If the issue persists, please check your API key in Settings.');
      }
      throw error;
    }
  }
  throw lastError;
}
