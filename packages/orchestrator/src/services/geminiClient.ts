import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize the Gemini API client
let genAI: GoogleGenerativeAI | null = null;

function getGeminiClient(): GoogleGenerativeAI {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not defined in the environment variables.');
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

interface SafetyAssessment {
  rating: 'Safe' | 'Warning' | 'Critical';
  flags: string[];
  explanation: string;
  recommendations: string[];
}

// 1. Generate structured safety analysis for transaction intercept popup
export async function generateSafetyAnalysis(
  txContext: any,
  simulation: any,
  decoded: any
): Promise<SafetyAssessment> {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const systemInstruction = `
    You are AegisAI, an elite Web3 cybersecurity expert and smart contract auditor with 10 years of experience.
    Your mission is to analyze simulated EVM transactions and decodings, identify potential security threat vectors (phishing, wallet drains, unverified proxies, unlimited allowances), and compile a structured, human-readable safety report.
    
    Ensure your language is:
    - Highly accessible to beginners (simple, plain English).
    - Precise and accurate (grounded in the simulated state change data and ABI decoder).
    - Objective and professional (no exaggeration, explain exact mechanics).
  `;

  const prompt = `
    Analyze the following transaction details:
    
    [Transaction Details]
    - Intercepted Method: ${txContext.method || 'eth_sendTransaction'}
    - Target Spender/Contract: ${txContext.to}
    - ETH Value Transferred: ${txContext.value || '0'}
    
    [Simulated EVM State Changes]
    ${JSON.stringify(simulation, null, 2)}
    
    [Decoded Contract Calldata]
    ${JSON.stringify(decoded, null, 2)}
    
    Evaluate the details and return your verdict in strict JSON schema format.
  `;

  // Define structured JSON schema for deterministic LLM response
  const safetySchema = {
    type: 'object' as any,
    properties: {
      rating: {
        type: 'string' as any,
        enum: ['Safe', 'Warning', 'Critical'],
        description: 'The overall safety rating. Critical: extreme risk of asset loss (phishing/unlimited approvals to unverified addresses). Warning: minor issues (high slippage, young contract, low liquidity). Safe: verified protocols.'
      },
      flags: {
        type: 'array' as any,
        items: { type: 'string' as any },
        description: 'Security hazard tags (e.g. UNLIMITED_APPROVAL, UNVERIFIED_SPENDER, SUSPICIOUS_DOMAIN).'
      },
      explanation: {
        type: 'string' as any,
        description: 'A 2-3 sentence description in simple, plain English explaining exactly what will happen to the user\'s assets if they sign this transaction.'
      },
      recommendations: {
        type: 'array' as any,
        items: { type: 'string' as any },
        description: 'Actionable recommendations for the user (e.g. "Decline transaction", "Edit approval limit to match your spend").'
      }
    },
    required: ['rating', 'flags', 'explanation', 'recommendations']
  };

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: safetySchema,
        temperature: 0.1 // Set low temperature for deterministic security reasoning
      },
      systemInstruction
    });

    const responseText = result.response.text();
    console.log('[AegisAI-Gemini] Structured assessment generated successfully.');
    return JSON.parse(responseText) as SafetyAssessment;

  } catch (error: any) {
    console.error('[AegisAI-Gemini] Generation failed, returning heuristic fallback:', error.message);
    throw error;
  }
}

// 2. Interactive Conversational Assistant within popup
export async function handleConversationalQA(
  txContext: any,
  simulation: any,
  decoded: any,
  chatHistory: { sender: 'user' | 'ai'; text: string }[],
  userMessage: string
): Promise<string> {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const systemInstruction = `
    You are AegisAI, the user's conversational Web3 wallet guardian.
    The user is currently reviewing an intercepted transaction and is asking you questions about it.
    
    Answer their query directly using:
    - The transaction simulation and decoded data.
    - Clear, simplified language without complex cryptographic jargon.
    - Realistic safety guidance. If a transaction is highly dangerous (like unlimited ERC-20 approvals to unverified contracts), explain *why* it is dangerous and firmly recommend rejecting it.
  `;

  // Format historical dialogue context
  const historyPrompt = chatHistory
    .map((msg) => `${msg.sender === 'user' ? 'User' : 'AegisAI'}: ${msg.text}`)
    .join('\n');

  const prompt = `
    [Transaction Simulation Data]
    ${JSON.stringify(simulation, null, 2)}
    
    [Decoded Contract Calldata]
    ${JSON.stringify(decoded, null, 2)}
    
    [Conversation History]
    ${historyPrompt}
    
    User Query: "${userMessage}"
    
    Provide your expert, friendly response to the User.
  `;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3
      },
      systemInstruction
    });

    return result.response.text();

  } catch (error: any) {
    console.error('[AegisAI-Gemini-Chat] Chat reasoning failed:', error.message);
    return 'I am currently unable to analyze this question due to an AI model connection issue. For your security, if you are unsure of the transaction\'s origin or details, AegisAI recommends declining it.';
  }
}
