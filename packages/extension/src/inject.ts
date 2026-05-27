// AegisAI Injected Provider Interceptor
// This script runs in the webpage's main execution context and hooks window.ethereum.

interface EthereumProvider {
  request: (args: { method: string; params?: any[] }) => Promise<any>;
  [key: string]: any;
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

(function () {
  // Wait for window.ethereum to be available
  const maxAttempts = 50;
  let attempts = 0;

  function initInterceptor() {
    if (!window.ethereum) {
      if (attempts < maxAttempts) {
        attempts++;
        setTimeout(initInterceptor, 100);
      }
      return;
    }

    const originalRequest = window.ethereum.request;
    if (!originalRequest) return;

    // Track pending transactions to resolve/reject them when background responses arrive
    const pendingRequests = new Map<string, { resolve: (val: any) => void; reject: (err: any) => void; args: any }>();

    // Hook request method
    window.ethereum.request = async function (args: { method: string; params?: any[] }) {
      const { method, params } = args;

      // Intercept key transaction and signing methods
      if (
        method === 'eth_sendTransaction' ||
        method === 'personal_sign' ||
        method === 'eth_signTypedData' ||
        method === 'eth_signTypedData_v4'
      ) {
        const requestId = 'aegis_' + Math.random().toString(36).substring(2, 15);

        return new Promise((resolve, reject) => {
          // Store callbacks
          pendingRequests.set(requestId, { resolve, reject, args });

          // Send message to Content Script
          window.postMessage(
            {
              source: 'aegis-inject',
              type: 'INTERCEPT_REQUEST',
              requestId,
              method,
              params,
            },
            '*'
          );
        });
      }

      // Pass-through for other methods
      return originalRequest.apply(this, [args]);
    };

    // Listen for responses from Content Script
    window.addEventListener('message', async (event) => {
      // Validate sender
      if (event.source !== window || !event.data || event.data.source !== 'aegis-content') {
        return;
      }

      const { type, requestId, approved, error } = event.data;

      if (type === 'INTERCEPT_RESPONSE') {
        const pending = pendingRequests.get(requestId);
        if (!pending) return;

        pendingRequests.delete(requestId);

        if (approved) {
          try {
            // Forward transaction to original wallet provider
            const result = await originalRequest.apply(window.ethereum, [pending.args]);
            pending.resolve(result);
          } catch (err) {
            pending.reject(err);
          }
        } else {
          // User or AegisAI rejected/cancelled the transaction
          pending.reject({
            code: 4001, // EIP-1193 userRejectedRequest error code
            message: error || 'Transaction rejected by AegisAI security guidelines.',
          });
        }
      }
    });

    console.log('[AegisAI] Injected Provider hook successful.');
  }

  // Start initialization
  initInterceptor();
})();
