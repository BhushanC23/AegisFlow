import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
// Services
import { simulateTransaction } from './services/simulator';
import { decodeTransaction } from './services/abiDecoder';
import { generateSafetyAnalysis, handleConversationalQA } from './services/geminiClient';
import { analyzeHeuristics } from './services/heuristics';
import { initCache, getCache, setCache } from './services/cache';
import { sanitizeChatInput, validateTxParams } from './services/sanitizer';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize Caching connections (Memory TTL / Redis)
initCache();

// Main scan endpoint with Caching & Parameter Validation
app.post('/api/scan', async (req: express.Request, res: express.Response) => {
  try {
    const { from, to, value, data, method, params } = req.body;
    
    console.log(`[AegisAI-Orchestrator] Intercepted scan request for method: ${method || 'eth_sendTransaction'}`);

    // Identify standard parameter layouts
    const txData = data || params?.[0]?.data;
    const txTo = to || params?.[0]?.to;
    const txValue = value || params?.[0]?.value || '0';
    const txFrom = from || params?.[0]?.from;

    // 1. Hardening: Parameter Validation Guard
    const isValid = validateTxParams({ from: txFrom, to: txTo, data: txData });
    if (!isValid) {
      return res.status(400).json({
        success: false,
        error: 'Invalid transaction parameters. Blocked by AegisAI Sanitization Guard.'
      });
    }

    // 2. Latency Optimization: Cache Check
    const cacheKey = `scan_${txTo}_${txData}_${txValue}`;
    const cachedResponse = await getCache(cacheKey);
    
    if (cachedResponse) {
      console.log('[AegisAI-Orchestrator] Dynamic cache hit. Returning saved analysis instantly.');
      return res.json(JSON.parse(cachedResponse));
    }

    let simulationResult = null;
    let decodedDetails = null;

    if (txData && txTo) {
      // 3. Simulate on EVM
      simulationResult = await simulateTransaction({
        from: txFrom,
        to: txTo,
        value: txValue,
        data: txData
      });

      // 4. Decode Contract ABI
      decodedDetails = await decodeTransaction(txTo, txData);
    }

    let safetyAssessment = null;

    // 5. Try Gemini AI evaluation first
    if (process.env.GEMINI_API_KEY) {
      try {
        safetyAssessment = await generateSafetyAnalysis(
          { method, to: txTo, value: txValue, data: txData },
          simulationResult,
          decodedDetails
        );
      } catch (geminiErr: any) {
        console.warn('[AegisAI-Orchestrator] Gemini AI scan failed. Using heuristics fallback:', geminiErr.message);
      }
    }

    // Heuristics Fallback if Gemini failed or is not configured
    if (!safetyAssessment) {
      safetyAssessment = evaluateHeuristics(method, txTo, simulationResult, decodedDetails);
    }

    const payloadResponse = {
      success: true,
      simulation: simulationResult,
      decoded: decodedDetails,
      assessment: safetyAssessment,
      cachedAt: new Date().toISOString()
    };

    // 6. Write final result to cache (Store for 1 Hour to save RPC/LLM cost)
    await setCache(cacheKey, JSON.stringify(payloadResponse), 3600);

    res.json(payloadResponse);

  } catch (error: any) {
    console.error('[AegisAI-Orchestrator] Error processing transaction scan:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal simulation error'
    });
  }
});

// Interactive Chat Q&A Endpoint with Prompt Injection Shielding
app.post('/api/chat', async (req: express.Request, res: express.Response) => {
  try {
    const { from, to, value, data, method, params, chatHistory, userMessage } = req.body;

    console.log(`[AegisAI-Orchestrator] Received custom Q&A chat question: "${userMessage}"`);

    // 1. Hardening: Prompt Injection Sanitization Shield
    const sanitizedQuery = sanitizeChatInput(userMessage);
    if (sanitizedQuery.startsWith('[Benign Request Blocked:')) {
      return res.json({
        success: true,
        answer: sanitizedQuery // Return block description directly to user UI
      });
    }

    const txData = data || params?.[0]?.data;
    const txTo = to || params?.[0]?.to;
    const txValue = value || params?.[0]?.value || '0';
    const txFrom = from || params?.[0]?.from;

    // Simulate and decode to give full security context to chat
    const simulationResult = await simulateTransaction({
      from: txFrom,
      to: txTo,
      value: txValue,
      data: txData
    });

    const decodedDetails = await decodeTransaction(txTo, txData);

    const answer = await handleConversationalQA(
      { method, to: txTo, value: txValue, data: txData },
      simulationResult,
      decodedDetails,
      chatHistory || [],
      sanitizedQuery
    );

    res.json({
      success: true,
      answer
    });

  } catch (error: any) {
    console.error('[AegisAI-Orchestrator] Error in conversational QA route:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error processing chat query'
    });
  }
});

// Basic local safety heuristics fallback
function evaluateHeuristics(method: string, toAddress: string, simulation: any, decoded: any) {
  const result = analyzeHeuristics(method, toAddress || '', simulation, decoded);
  return {
    rating: result.threatLevel,
    flags: result.flags,
    explanation: result.description,
    recommendations: result.threatLevel === 'Critical' ? ['Decline transaction immediately', 'Revoke permissions'] : result.threatLevel === 'High' ? ['Set custom allowance limit', 'Decline transaction'] : ['Verify destination address'],
    timestamp: new Date().toISOString()
  };
}

app.listen(PORT, () => {
  console.log(`[AegisAI-Orchestrator] Server running at http://localhost:${PORT}`);
});
