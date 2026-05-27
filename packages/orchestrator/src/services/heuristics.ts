import { getAddress } from 'viem';

// Standard verified marketplace contract addresses (Mainnet)
const VERIFIED_MARKETPLACES = new Set([
  '0x000000000000ad05ccc4f10045630fb8124b8c45', // OpenSea Seaport 1.5
  '0x00000000000000adc04c56bf30ac9d3c0aaf143a', // OpenSea Seaport 1.6
  '0x0000000000000000ad0c044f770313069116ab47', // OpenSea Conduit
  '0x39da41747a83aee658334415666f3ef92dd0d541', // Blur Marketplace
  '0x59728b54862d6312547b2241414434b29cce7d8c'  // LooksRare Exchange
]);

// Simulated blacklist of identified drainers / phishing destinations
const SUSPICIOUS_ADDRS = new Set([
  '0x72a567c9c0b1a03975a5b28d618d35ebecae3b9b', // Exploiter mock address
  '0xdac17f958d2ee523a2206206994597c13d831ec7'  // Flashed high-risk target
]);

interface HeuristicResult {
  hasThreat: boolean;
  threatLevel: 'None' | 'Low' | 'Medium' | 'High' | 'Critical';
  flags: string[];
  description: string;
}

export function analyzeHeuristics(
  method: string,
  toAddress: string,
  simulation: any,
  decoded: any
): HeuristicResult {
  const flags: string[] = [];
  let threatLevel: 'None' | 'Low' | 'Medium' | 'High' | 'Critical' = 'None';
  let descriptions: string[] = [];

  // Normalize inputs
  const normTo = toAddress ? toAddress.toLowerCase() : '';
  const isUSDCApprove = method === 'eth_approve' || decoded?.name === 'approve';

  // 1. Check Blacklist Matches
  if (SUSPICIOUS_ADDRS.has(normTo) || (decoded?.args?.[0] && SUSPICIOUS_ADDRS.has(decoded.args[0].toLowerCase()))) {
    flags.push('BLACKLISTED_ADDRESS');
    threatLevel = 'Critical';
    descriptions.push('Direct interaction with an address flagged on our active Threat Intelligence blacklist.');
  }

  // 2. Check Unlimited Spend Authorizations
  if (isUSDCApprove) {
    const spender = decoded?.args?.[0];
    const amount = decoded?.args?.[1]?.toString() || '';

    // Check if approval amount is high/unlimited
    const isUnlimited = amount.startsWith('115792089') || amount.length > 20;

    if (isUnlimited) {
      flags.push('UNLIMITED_ERC20_ALLOWANCE');
      if (threatLevel !== 'Critical') threatLevel = 'High';
      descriptions.push('USDC/Token authorization grants unlimited token withdraw access. Spender can drain all associated tokens.');
    }

    // Check Spender Verification
    if (spender && !VERIFIED_MARKETPLACES.has(spender.toLowerCase())) {
      flags.push('UNVERIFIED_SPENDER_ADDRESS');
      if (threatLevel !== 'Critical') threatLevel = 'High';
      descriptions.push('The authorized spender is not an audited Web3 dex/marketplace (such as Uniswap or OpenSea).');
    }
  }

  // 3. NFT setApprovalForAll safety check
  if (method === 'setApprovalForAll' || decoded?.name === 'setApprovalForAll') {
    const operator = decoded?.args?.[0];
    const approved = decoded?.args?.[1];

    if (approved && operator && !VERIFIED_MARKETPLACES.has(operator.toLowerCase())) {
      flags.push('NFT_HIGH_RISK_APPROVAL');
      threatLevel = 'Critical';
      descriptions.push('setApprovalForAll grants this contract complete power to seize and transfer ALL your NFTs. Spender address is UNVERIFIED.');
    }
  }

  // 4. Abnormal simulated asset drain check
  if (simulation && simulation.changes) {
    let sentEthValue = 0n;
    let receivedValue = false;

    for (const change of simulation.changes) {
      if (change.changeType === 'SEND' && change.asset === 'ETH') {
        sentEthValue = parseEtherSafe(change.amount);
      }
      if (change.changeType === 'RECEIVE') {
        receivedValue = true;
      }
    }

    // Exploit signature: sending substantial ETH but receiving 0 tokens/ETH back in swap
    if (sentEthValue > parseEtherSafe('0.5') && !receivedValue && decoded?.name?.includes('swap')) {
      flags.push('POTENTIAL_ASSET_DRAIN');
      threatLevel = 'Critical';
      descriptions.push('Abnormal simulation outcome: substantial ETH is sent but zero tokens are calculated to return. Potential sandwich attack or sandwich scam.');
    }
  }

  // 5. Unverified Smart Contract ABI Check
  if (decoded && !decoded.verified) {
    flags.push('UNVERIFIED_CONTRACT_ABI');
    if (threatLevel === 'None') threatLevel = 'Low';
    descriptions.push('Contract code is unverified on block explorers, making internal call logic invisible.');
  }

  return {
    hasThreat: flags.length > 0,
    threatLevel,
    flags,
    description: descriptions.join(' | ') || 'Transaction patterns conform to standard EVM Web3 interactions.'
  };
}

function parseEtherSafe(amount: string): bigint {
  try {
    if (!amount) return 0n;
    const parts = amount.split('.');
    // Limit decimals
    const dec = parts[1] ? parts[1].slice(0, 18).padEnd(18, '0') : ''.padEnd(18, '0');
    return BigInt(parts[0] + dec);
  } catch {
    return 0n;
  }
}
