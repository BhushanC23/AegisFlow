// AegisAI Background Service Worker
// Manages the state of intercepted transactions and displays the security review window.

interface ScanRequest {
  requestId: string;
  method: string;
  params: any[];
  sendResponse: (response: any) => void;
  windowId?: number;
}

const activeScans = new Map<string, ScanRequest>();

// Listen for messages from contentScript or Popup React app
chrome.runtime.onMessage.addListener((message: any, _sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
  const { type, requestId, method, params, approved, error } = message;

  // 1. Transaction intercepted on webpage -> Launch safety popup
  if (type === 'SCAN_TRANSACTION') {
    console.log('[AegisAI-Background] Received Scan Request:', requestId, method);

    // Save details and response callback
    activeScans.set(requestId, {
      requestId,
      method,
      params,
      sendResponse,
    });

    // Create a pop-up window centered on the screen
    const width = 450;
    const height = 650;

    chrome.windows.create(
      {
        url: `index.html?requestId=${requestId}`,
        type: 'popup',
        width,
        height,
      },
      (window: chrome.windows.Window | undefined) => {
        if (window && window.id) {
          const scan = activeScans.get(requestId);
          if (scan) {
            scan.windowId = window.id;
            activeScans.set(requestId, scan);
          }
        }
      }
    );

    // Return true to indicate asynchronous response handler
    return true;
  }

  // 2. Popup UI requested transaction details for rendering
  if (type === 'GET_TRANSACTION_DETAILS') {
    const scan = activeScans.get(requestId);
    if (scan) {
      sendResponse({
        success: true,
        method: scan.method,
        params: scan.params,
      });
    } else {
      sendResponse({
        success: false,
        error: 'No active transaction transaction found for this ID.',
      });
    }
  }

  // 3. User made decision in Popup UI -> Resolve pending transaction
  if (type === 'DECIDE_TRANSACTION') {
    console.log('[AegisAI-Background] Decision received for:', requestId, 'Approved:', approved);

    const scan = activeScans.get(requestId);
    if (scan) {
      // Send result back to content script
      scan.sendResponse({ approved, error });
      activeScans.delete(requestId);

      // Close the pop-up window
      if (scan.windowId) {
        chrome.windows.remove(scan.windowId).catch((err: any) => {
          console.warn('[AegisAI] Could not close window:', err);
        });
      }
    }
  }
});
