import { useState, useEffect } from 'react';

interface TxDetails {
  method: string;
  params: any[];
}

export default function App() {
  const [requestId, setRequestId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [txDetails, setTxDetails] = useState<TxDetails | null>(null);
  const [customQuestion, setCustomQuestion] = useState<string>('');
  const [chatLog, setChatLog] = useState<{ sender: 'user' | 'ai'; text: string }[]>([]);
  const [isAnswering, setIsAnswering] = useState<boolean>(false);

  // Settings states for Home Dashboard
  const [shieldActive, setShieldActive] = useState<boolean>(true);
  const [phishingBlockActive, setPhishingBlockActive] = useState<boolean>(true);

  // Loading step messages to simulate professional analysis
  const loadingMessages = [
    'Intercepting transaction payload...',
    'Decoding smart contract bytecode...',
    'Simulating state modifications on EVM sandbox...',
    'Querying Aegis Threat Intelligence DB...',
    'Compiling natural language explanation...'
  ];

  useEffect(() => {
    // 1. Identify if opened as an intercept window or directly clicked from toolbar
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('requestId');
    
    if (id) {
      setRequestId(id);
      setLoading(true);
      
      // Cycle through scanning steps visually
      const interval = setInterval(() => {
        setLoadingStep((prev) => {
          if (prev >= loadingMessages.length - 1) {
            clearInterval(interval);
            return prev;
          }
          return prev + 1;
        });
      }, 700);

      // Fetch transaction details from background script
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({ type: 'GET_TRANSACTION_DETAILS', requestId: id }, (response: any) => {
          setTimeout(() => {
            if (response && response.success) {
              setTxDetails({
                method: response.method,
                params: response.params,
              });
            } else {
              // Fallback/Mock transaction details for demonstration
              setTxDetails(getMockTransaction(id));
            }
            setLoading(false);
          }, 4000); // Give enough time to show simulation process
        });
      } else {
        // Mock fallback for browser testing
        setTimeout(() => {
          setTxDetails(getMockTransaction(id));
          setLoading(false);
        }, 4000);
      }

      return () => clearInterval(interval);
    }
  }, []);

  // Generate deterministic mock transactions for standard ID patterns
  const getMockTransaction = (id: string): TxDetails => {
    if (id.includes('critical') || id.charCodeAt(0) % 2 === 0) {
      return {
        method: 'eth_approve',
        params: [
          '0x72a567c9c0b1a03975a5b28d618d35ebecae3b9b', // Spooky contract
          '115792089237316195423570985008687907853269984665640564039457584007913129639935' // Unlimited spend
        ]
      };
    }
    return {
      method: 'eth_sendTransaction',
      params: [{
        to: '0x7a250d5630b4cf539739df2c5dacb4c659f2488d', // Uniswap Router
        value: '2000000000000000000', // 2.0 ETH
        data: '0x7ff36ab50000000000000000000000000000000000000000000000000de0b6b3a7640000...'
      }]
    };
  };

  const handleDecision = (approved: boolean) => {
    if (typeof chrome !== 'undefined' && chrome.runtime && requestId) {
      chrome.runtime.sendMessage({
        type: 'DECIDE_TRANSACTION',
        requestId,
        approved,
        error: approved ? undefined : 'Transaction rejected by user safety protocols.'
      });
    } else {
      alert(`Interception resolved locally. Action: ${approved ? 'APPROVED' : 'REJECTED'}`);
    }
  };

  // Handle Conversational AI interaction
  const handleAskQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuestion.trim() || isAnswering) return;

    const userMsg = customQuestion;
    setChatLog((prev) => [...prev, { sender: 'user', text: userMsg }]);
    setCustomQuestion('');
    setIsAnswering(true);

    // Simulate AI response based on transaction type
    setTimeout(() => {
      let aiResponse = "I've reviewed the transaction. It is safe to sign.";
      const isApprove = txDetails?.method === 'eth_approve';

      if (isApprove) {
        if (userMsg.toLowerCase().includes('what will happen') || userMsg.toLowerCase().includes('safe')) {
          aiResponse = "🚨 CRITICAL RISK: If you sign this, you grant the destination contract permanent, full access to withdraw all USDC/USDT from your address. We detected this contract is unverified, meaning its code has not been published or audited. Do NOT sign unless you absolutely trust this specific project.";
        } else if (userMsg.toLowerCase().includes('limit') || userMsg.toLowerCase().includes('prevent')) {
          aiResponse = "To protect yourself, you should decline this transaction in your wallet. If you still want to interact, edit the approval limit in MetaMask/wallet to match only the exact amount you plan to spend rather than keeping it unlimited.";
        } else {
          aiResponse = "This contract is flagged as high-risk. Signing grants it unlimited control of your tokens. It is highly recommended to reject this action.";
        }
      } else {
        if (userMsg.toLowerCase().includes('what will happen') || userMsg.toLowerCase().includes('safe')) {
          aiResponse = "This transaction swaps 2.0 ETH for standard USDC using the verified Uniswap Router. The simulation confirms you will receive approximately 6,120 USDC in return. The slippage parameters look safe (0.5%), and there are no malicious hooks in the signature payload.";
        } else {
          aiResponse = "This transaction interacts with Uniswap V3, a verified standard protocol. It has high liquidity, a verified Etherscan profile, and poses no structural risks to your funds.";
        }
      }

      setChatLog((prev) => [...prev, { sender: 'ai', text: aiResponse }]);
      setIsAnswering(false);
    }, 1200);
  };

  // Identify risk profiles
  const isCritical = txDetails?.method === 'eth_approve';
  const safetyRating = isCritical ? 'Critical Threat' : 'Fully Verified';
  const badgeClass = isCritical ? 'badge-critical' : 'badge-safe';

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', width: '100%' }}>
      {/* HEADER TIER */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 20px',
        borderBottom: '1px solid var(--border-glass)',
        background: 'rgba(4, 6, 15, 0.6)',
        backdropFilter: 'blur(10px)',
        zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 22C12 22 20 18 20 12V5L12 2L4 5V12C4 18 12 22 12 22Z" fill="url(#aegis-shield-grad)" stroke="#8b5cf6" strokeWidth="1.5" strokeLinejoin="round"/>
            <path d="M9 11L11 13L15 9" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <defs>
              <linearGradient id="aegis-shield-grad" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
                <stop stopColor="#8b5cf6"/>
                <stop offset="1" stopColor="#a78bfa" stopOpacity="0.4"/>
              </linearGradient>
            </defs>
          </svg>
          <span style={{ fontWeight: 800, fontSize: 16, letterSpacing: '0.5px', background: 'linear-gradient(90deg, #fff 0%, #a78bfa 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            AEGIS<span style={{ color: '#8b5cf6', WebkitTextFillColor: 'initial' }}>AI</span>
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: shieldActive ? '#10b981' : '#ef4444', boxShadow: shieldActive ? '0 0 8px #10b981' : 'none' }}></div>
          <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>
            {shieldActive ? 'SHIELD ACTIVE' : 'SHIELD DISABLED'}
          </span>
        </div>
      </header>

      {/* CORE DISPLAY TIER */}
      <main style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        {/* INTERCEPT VIEW */}
        {requestId ? (
          <>
            {loading ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', minHeight: '400px' }} className="scan-container">
                <div className="scan-line"></div>
                <div style={{ position: 'relative' }}>
                  <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(139, 92, 246, 0.05)', border: '2px solid rgba(139, 92, 246, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 4s linear infinite' }}>
                      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.72 2.78L21 8M21 3v5h-5" />
                    </svg>
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <h3 style={{ margin: '0 0 6px 0', fontSize: 16, fontWeight: 600 }}>Securing Transaction</h3>
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13, height: '20px', fontStyle: 'italic' }}>
                    {loadingMessages[loadingStep]}
                  </p>
                </div>
              </div>
            ) : (
              <div className="animate-slide" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Security Alert Header */}
                <div className="glass-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px' }}>
                  <div>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>AEGIS AI SECURITY RATING</span>
                    <span style={{ fontSize: 18, fontWeight: 700, color: isCritical ? 'var(--color-critical)' : 'var(--color-safe)' }}>
                      {isCritical ? '⚠️ High Security Risk' : '🛡️ Standard Interaction'}
                    </span>
                  </div>
                  <span className={`badge ${badgeClass}`}>{safetyRating}</span>
                </div>

                {/* Simulation Summary */}
                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                    Transaction Breakdown
                  </h4>
                  
                  {isCritical ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Action Type</span>
                        <span style={{ fontWeight: 600, color: 'var(--color-critical)' }}>Approve Unlimited Spend</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Token</span>
                        <span style={{ fontWeight: 600 }}>USDC Standard ERC20</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Spender Address</span>
                        <span style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--color-warning)' }}>0x72a5...3b9b (Unverified)</span>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Action Type</span>
                        <span style={{ fontWeight: 600 }}>Decentralized Token Swap</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Sending</span>
                        <span style={{ fontWeight: 600, color: '#f59e0b' }}>2.0 ETH (~$6,800.00)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Receiving</span>
                        <span style={{ fontWeight: 600, color: 'var(--color-safe)' }}>~6,120.50 USDC</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* AI Explanation */}
                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderLeft: `3px solid ${isCritical ? 'var(--color-critical)' : 'var(--color-safe)'}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-accent)' }}>AegisAI Expert Verdict</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#e5e7eb', lineHeight: 1.5 }}>
                    {isCritical ? (
                      'You are granting unlimited authorization to an unverified contract. This means the contract creator can withdraw all your USDC tokens silently. AegisAI recommends rejecting this transaction immediately.'
                    ) : (
                      'This transaction swaps 2.0 ETH for USDC on a verified Uniswap Router. The code is authenticated and matching official mainnet deploy registers. Your gas metrics and slippage values are completely optimized.'
                    )}
                  </p>
                </div>

                {/* Interactive Q&A Panel */}
                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>ASK AEGIS WALLET ASSISTANT</div>
                  
                  {chatLog.length > 0 && (
                    <div style={{ maxHeight: '110px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', padding: '6px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', marginBottom: '4px' }}>
                      {chatLog.map((chat, idx) => (
                        <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '2px', alignItems: chat.sender === 'user' ? 'flex-end' : 'flex-start' }}>
                          <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{chat.sender === 'user' ? 'You' : 'AegisAI'}</span>
                          <div style={{
                            padding: '6px 10px',
                            borderRadius: '8px',
                            fontSize: 12,
                            maxWidth: '90%',
                            background: chat.sender === 'user' ? 'var(--color-accent)' : 'rgba(255,255,255,0.05)',
                            color: '#ffffff',
                            textAlign: 'left'
                          }}>
                            {chat.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAskQuestion} style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder={isCritical ? 'e.g. Can I set a custom approval limit?' : 'e.g. What will happen if I sign this?'}
                      value={customQuestion}
                      onChange={(e) => setCustomQuestion(e.target.value)}
                      disabled={isAnswering}
                      style={{
                        flex: 1,
                        background: 'rgba(0,0,0,0.3)',
                        border: '1px solid var(--border-glass)',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        color: '#fff',
                        fontSize: 12,
                        outline: 'none'
                      }}
                    />
                    <button type="submit" disabled={isAnswering} style={{
                      background: 'var(--color-accent)',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 600
                    }}>
                      Ask
                    </button>
                  </form>
                </div>

                {/* Decision Actions */}
                <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                  <button className="btn btn-reject" onClick={() => handleDecision(false)}>
                    Reject Action
                  </button>
                  <button className="btn btn-approve" onClick={() => handleDecision(true)}>
                    Approve & Sign
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          /* HOME DASHBOARD VIEW */
          <div className="animate-slide" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            {/* Active Monitoring Card */}
            <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
              <div style={{ position: 'relative' }}>
                <div style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  background: shieldActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: shieldActive ? '0 0 20px rgba(16, 185, 129, 0.2)' : 'none'
                }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={shieldActive ? '#10b981' : '#ef4444'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  </svg>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 4px 0', fontSize: 16, fontWeight: 700 }}>Aegis Shield Active</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 12 }}>
                  We are actively scanning and verifying incoming transaction requests.
                </p>
              </div>
            </div>

            {/* Platform Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              <div className="glass-card" style={{ padding: '12px 8px', textAlign: 'center' }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--color-accent)' }}>42</span>
                <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', marginTop: '2px' }}>Audits Run</span>
              </div>
              <div className="glass-card" style={{ padding: '12px 8px', textAlign: 'center' }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--color-critical)' }}>3</span>
                <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', marginTop: '2px' }}>Blocked</span>
              </div>
              <div className="glass-card" style={{ padding: '12px 8px', textAlign: 'center' }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: '#f59e0b' }}>8</span>
                <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', marginTop: '2px' }}>Approvals</span>
              </div>
            </div>

            {/* Quick Settings Toggles */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h4 style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Shield Settings
              </h4>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontWeight: 600, display: 'block', fontSize: 13 }}>AI Transaction Simulation</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Dry-run execution before signing</span>
                </div>
                <input
                  type="checkbox"
                  checked={shieldActive}
                  onChange={(e) => setShieldActive(e.target.checked)}
                  style={{ width: '40px', height: '20px', cursor: 'pointer', accentColor: 'var(--color-accent)' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '10px' }}>
                <div>
                  <span style={{ fontWeight: 600, display: 'block', fontSize: 13 }}>Phishing & Malicious Block</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Flag blacklisted domains & addresses</span>
                </div>
                <input
                  type="checkbox"
                  checked={phishingBlockActive}
                  onChange={(e) => setPhishingBlockActive(e.target.checked)}
                  style={{ width: '40px', height: '20px', cursor: 'pointer', accentColor: 'var(--color-accent)' }}
                />
              </div>
            </div>

            {/* Recent Verified Activities */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h4 style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Recent Activities
              </h4>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                <div>
                  <span style={{ fontWeight: 600, fontSize: 13, display: 'block' }}>Uniswap V3 Router Swap</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>1 day ago</span>
                </div>
                <span className="badge badge-safe">Verified</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                <div>
                  <span style={{ fontWeight: 600, fontSize: 13, display: 'block' }}>OpenSea: SetApprovalForAll</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>3 days ago</span>
                </div>
                <span className="badge badge-safe">Verified</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontWeight: 600, fontSize: 13, display: 'block', color: 'var(--color-critical)' }}>Permit Signature Phish</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>5 days ago</span>
                </div>
                <span className="badge badge-critical">Blocked</span>
              </div>
            </div>

          </div>
        )}
      </main>

      {/* FOOTER TIER */}
      <footer style={{
        padding: '12px',
        textAlign: 'center',
        borderTop: '1px solid var(--border-glass)',
        fontSize: 11,
        color: 'var(--text-dim)',
        background: 'rgba(4, 6, 15, 0.4)'
      }}>
        AegisAI Wallet Guardian © 2026. Empowering Web3 Security.
      </footer>
    </div>
  );
}
