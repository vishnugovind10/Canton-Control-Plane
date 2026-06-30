/**
 * Project Synch-Control | Universal Ventures
 *
 * RiskThresholds defines configurable parameters that govern when Synch-Control
 * escalates from monitoring to active intervention.
 */

export interface RiskThresholds {
  /** Maximum tolerable Delta S before degraded velocity warning. */
  degradedVelocityThreshold: number;

  /** Delta S at which liquidity movement is halted. */
  haltThreshold: number;

  /** Capital efficiency haircut applied in the degraded range. */
  degradedCapitalEfficiencyCoefficient: number;

  /** Base capital exposure used to compute estimated capital at risk. */
  baseCapitalExposureUSD: number;

  /** Minimum active partitions required before Delta S is valid. */
  minimumActivePartitions: number;
}

export const DEFAULT_THRESHOLDS: RiskThresholds = {
  degradedVelocityThreshold: 3,
  haltThreshold: 6,
  degradedCapitalEfficiencyCoefficient: 0.8,
  baseCapitalExposureUSD: 500_000_000,
  minimumActivePartitions: 2,
};
