// AegisAI Content Script Bridge
// Acts as the bridge between injected script in webpage context and background service worker.

// 1. Inject inject.js into the webpage's DOM context
function injectScript() {
  try {
    const container = document.head || document.documentElement;
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('assets/inject.js');
    script.setAttribute('async', 'false');
    container.insertBefore(script, container.firstChild);
    script.onload = () => {
      script.remove(); // Clean up from DOM after execution starts
    };
  } catch (error) {
    console.error('[AegisAI] Failed to inject provider script:', error);
  }
}

// 2. Listen to messages from injected provider script
window.addEventListener('message', (event) => {
  // Verify message origin
  if (event.source !== window || !event.data || event.data.source !== 'aegis-inject') {
    return;
  }

  const { type, requestId, method, params } = event.data;

  if (type === 'INTERCEPT_REQUEST') {
    console.log('[AegisAI] Intercepted Request in Content Script:', method, params);

    // Forward the transaction payload to the background service worker
    chrome.runtime.sendMessage(
      {
        source: 'aegis-content-script',
        type: 'SCAN_TRANSACTION',
        requestId,
        method,
        params,
      },
      (response: any) => {
        // Safe check for runtime errors
        if (chrome.runtime.lastError) {
          console.error('[AegisAI] Background script communication failed:', chrome.runtime.lastError.message);
          // Safety Fallback: reject transaction to avoid silent exploits
          window.postMessage(
            {
              source: 'aegis-content',
              type: 'INTERCEPT_RESPONSE',
              requestId,
              approved: false,
              error: 'AegisAI Background script offline. Transaction rejected for your safety.',
            },
            '*'
          );
          return;
        }

        // Send user's approval response back to inject.js
        window.postMessage(
          {
            source: 'aegis-content',
            type: 'INTERCEPT_RESPONSE',
            requestId,
            approved: response?.approved ?? false,
            error: response?.error,
          },
          '*'
        );
      }
    );
  }
});

// Run injection immediately
injectScript();
