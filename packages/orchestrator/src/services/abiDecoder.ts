import { decodeFunctionData, getAddress } from 'viem';

// Pre-loaded verified ABIs for standard high-frequency ERC methods
const COMMON_ABIS = [
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' }
    ]
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' }
    ]
  },
  {
    name: 'setApprovalForAll',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'operator', type: 'address' },
      { name: 'approved', type: 'bool' }
    ]
  },
  {
    name: 'swapExactETHForTokens',
    type: 'function',
    stateMutability: 'payable',
    inputs: [
      { name: 'amountOutMin', type: 'uint256' },
      { name: 'path', type: 'address[]' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' }
    ]
  }
];

export async function decodeTransaction(targetContract: string, calldata: string) {
  if (!calldata || calldata === '0x') {
    return {
      verified: true,
      name: 'ETH Transfer',
      args: []
    };
  }

  const selector = calldata.slice(0, 10).toLowerCase();
  console.log(`[AegisAI-Decoder] Decoding calldata. Contract: ${targetContract}, Selector: ${selector}`);

  // 1. Check local standard ABIs first
  for (const abi of COMMON_ABIS) {
    // Generate signature hash to match selector
    // e.g. transfer(address,uint256) -> 0xa9059cbb
    const matched = matchSelector(abi.name, selector);
    if (matched) {
      try {
        const decoded = decodeFunctionData({
          abi: [abi],
          data: calldata as `0x${string}`
        });

        return {
          verified: true,
          name: abi.name,
          args: decoded.args
        };
      } catch (err) {
        console.warn(`[AegisAI-Decoder] Failed local decode attempt for ${abi.name}:`, err);
      }
    }
  }

  // 2. Fetch ABI from public API or Etherscan if key is available
  const etherscanKey = process.env.ETHERSCAN_API_KEY;
  if (etherscanKey) {
    try {
      console.log(`[AegisAI-Decoder] Fetching contract ABI for ${targetContract} from Etherscan...`);
      const response = await fetch(
        `https://api.etherscan.io/api?module=contract&action=getabi&address=${targetContract}&apikey=${etherscanKey}`
      );
      const json = await response.json();
      
      if (json.status === '1' && json.result) {
        const abi = JSON.parse(json.result);
        const decoded = decodeFunctionData({
          abi,
          data: calldata as `0x${string}`
        });

        return {
          verified: true,
          name: decoded.functionName,
          args: decoded.args
        };
      }
    } catch (etherscanErr: any) {
      console.error('[AegisAI-Decoder] Etherscan ABI fetch failed:', etherscanErr.message);
    }
  }

  // 3. Fallback: Identify method by selector hex name alone
  return {
    verified: false,
    name: getSelectorFallbackName(selector),
    args: [calldata.slice(10)],
    warning: 'Contract ABI unverified. Unable to decode arguments safely.'
  };
}

// Map common selectors directly
function matchSelector(name: string, selector: string): boolean {
  const map: Record<string, string> = {
    transfer: '0xa9059cbb',
    approve: '0x095ea7b3',
    setApprovalForAll: '0xa22cb465',
    swapExactETHForTokens: '0x7ff36ab5'
  };
  return map[name] === selector;
}

function getSelectorFallbackName(selector: string): string {
  const map: Record<string, string> = {
    '0xa9059cbb': 'transfer',
    '0x095ea7b3': 'approve',
    '0xa22cb465': 'setApprovalForAll',
    '0x7ff36ab5': 'swapExactETHForTokens',
    '0x23b872dd': 'transferFrom'
  };
  return map[selector] || `UnknownFunction_${selector}`;
}
