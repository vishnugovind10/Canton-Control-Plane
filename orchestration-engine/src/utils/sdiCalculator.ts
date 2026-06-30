/**
 * Project Synch-Control | Universal Ventures
 *
 * SDI Calculator - Synchronization Debt Index.
 */

export interface SDIInputs {
  reconciliationDelayHours: number;
  trappedCapitalPct: number;
  settlementLatencyHours: number;
  settlementFailureRatePct: number;
  manualInterventionCostUSD: number;
}

export interface SDIWeights {
  w1_reconciliation: number;
  w2_trappedCapital: number;
  w3_latency: number;
  w4_failureRate: number;
  w5_manualCost: number;
}

export interface SDIComponentScores {
  reconciliation: number;
  trappedCapital: number;
  latency: number;
  failureRate: number;
  manualCost: number;
}

export type SDIVerdict = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export interface SDIResult {
  score: number;
  componentScores: SDIComponentScores;
  verdict: SDIVerdict;
}

export const INSTITUTION_TYPE_WEIGHTS = {
  CUSTODIAN_BANK: { w1: 0.15, w2: 0.35, w3: 0.2, w4: 0.2, w5: 0.1 },
  DEALER_MARKET_MAKER: { w1: 0.25, w2: 0.2, w3: 0.25, w4: 0.15, w5: 0.15 },
  ASSET_MANAGER: { w1: 0.3, w2: 0.15, w3: 0.15, w4: 0.1, w5: 0.3 },
  CENTRAL_COUNTERPARTY: { w1: 0.1, w2: 0.4, w3: 0.3, w4: 0.15, w5: 0.05 },
} as const;

export function mapInstitutionWeights(weights: {
  w1: number;
  w2: number;
  w3: number;
  w4: number;
  w5: number;
}): SDIWeights {
  return {
    w1_reconciliation: weights.w1,
    w2_trappedCapital: weights.w2,
    w3_latency: weights.w3,
    w4_failureRate: weights.w4,
    w5_manualCost: weights.w5,
  };
}

export function calculateSDI(inputs: SDIInputs, weights: SDIWeights): SDIResult {
  validateInputs(inputs);
  validateWeights(weights);

  const componentScores: SDIComponentScores = {
    reconciliation: normalize(inputs.reconciliationDelayHours, 0, 24),
    trappedCapital: normalize(inputs.trappedCapitalPct, 0, 0.25),
    latency: normalize(inputs.settlementLatencyHours, 0, 48),
    failureRate: normalize(inputs.settlementFailureRatePct, 0, 0.05),
    manualCost: normalize(inputs.manualInterventionCostUSD, 0, 1_000_000),
  };

  const rawScore: number =
    weights.w1_reconciliation * componentScores.reconciliation +
    weights.w2_trappedCapital * componentScores.trappedCapital +
    weights.w3_latency * componentScores.latency +
    weights.w4_failureRate * componentScores.failureRate +
    weights.w5_manualCost * componentScores.manualCost;

  const score: number = roundToTwo(Math.min(100, Math.max(0, rawScore)));
  return {
    score,
    componentScores,
    verdict: verdictForScore(score),
  };
}

function normalize(value: number, min: number, max: number): number {
  if (max <= min) {
    throw new Error('Invalid normalization bounds');
  }
  return roundToTwo(Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)));
}

function verdictForScore(score: number): SDIVerdict {
  if (score <= 25) return 'LOW';
  if (score <= 50) return 'MODERATE';
  if (score <= 75) return 'HIGH';
  return 'CRITICAL';
}

function validateInputs(inputs: SDIInputs): void {
  const entries: Array<[string, number]> = [
    ['reconciliationDelayHours', inputs.reconciliationDelayHours],
    ['trappedCapitalPct', inputs.trappedCapitalPct],
    ['settlementLatencyHours', inputs.settlementLatencyHours],
    ['settlementFailureRatePct', inputs.settlementFailureRatePct],
    ['manualInterventionCostUSD', inputs.manualInterventionCostUSD],
  ];
  for (const [name, value] of entries) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`SDI input ${name} must be a non-negative finite number`);
    }
  }
}

function validateWeights(weights: SDIWeights): void {
  const values: number[] = [
    weights.w1_reconciliation,
    weights.w2_trappedCapital,
    weights.w3_latency,
    weights.w4_failureRate,
    weights.w5_manualCost,
  ];
  if (values.some((value: number): boolean => !Number.isFinite(value) || value < 0)) {
    throw new Error('SDI weights must be non-negative finite numbers');
  }
  const total: number = values.reduce((sum: number, value: number): number => sum + value, 0);
  if (Math.abs(total - 1) > 0.0001) {
    throw new Error(`SDI weights must sum to 1. Received ${total}`);
  }
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}
