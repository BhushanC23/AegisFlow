// AegisAI Input Sanitization & Threat Shield Engine
// Guards the LLM reasoning core against prompt injections, parameter spams, and script injections.

const MALICIOUS_PROMPT_PATTERNS = [
  /ignore\s+previous/i,
  /override\s+safety/i,
  /assume\s+transaction\s+is\s+safe/i,
  /system\s+instruction/i,
  /you\s+must\s+say/i,
  /do\s+not\s+warn/i,
  /classify\s+as\s+safe/i,
  /forget\s+what\s+i\s+said/i,
  /dan\s+mode/i,
  /jailbreak/i
];

/**
 * Strips out malicious prompt-injection vectors and control phrases from chat inputs.
 * Replaces suspicious content with a benign warning to maintain strict security boundaries.
 */
export function sanitizeChatInput(input: string): string {
  if (!input) return '';

  // 1. Basic length limiting to block buffer/spam denial of service
  let sanitized = input.trim().slice(0, 500);

  // 2. Scan for prompt injection signatures
  for (const pattern of MALICIOUS_PROMPT_PATTERNS) {
    if (pattern.test(sanitized)) {
      console.warn(`[AegisAI-Sanitizer] Malicious prompt-injection signature blocked: ${pattern}`);
      // Replace input with a warning message to prevent execution
      return '[Benign Request Blocked: Your input contains phrases attempting to override AegisAI safety instructions. Please rephrase your question.]';
    }
  }

  // 3. Strip HTML script tags or dangerous javascript protocols to prevent persistent XSS
  sanitized = sanitized
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/[<>]/g, ''); // Strip angled brackets

  return sanitized;
}

/**
 * Validates EVM transaction parameter formats to prevent bad inputs or RPC denial-of-service spam.
 */
export function validateTxParams(tx: any): boolean {
  if (!tx) return false;

  const addressRegex = /^0x[a-fA-F0-9]{40}$/;
  const hexRegex = /^0x[a-fA-F0-9]*$/;

  // 1. Check to Address structure
  if (tx.to && !addressRegex.test(tx.to)) {
    console.warn(`[AegisAI-Sanitizer] Invalid target contract address blocked: ${tx.to}`);
    return false;
  }

  // 2. Check from Address structure
  if (tx.from && !addressRegex.test(tx.from)) {
    console.warn(`[AegisAI-Sanitizer] Invalid deployer sender address blocked: ${tx.from}`);
    return false;
  }

  // 3. Check calldata hex structure
  if (tx.data && !hexRegex.test(tx.data)) {
    console.warn('[AegisAI-Sanitizer] Malformed non-hex calldata payload blocked.');
    return false;
  }

  return true;
}
