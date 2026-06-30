/**
 * Project Synch-Control | Universal Ventures
 *
 * SynchronizationMetrics is the structured output of each Delta S evaluation cycle.
 */

export type SystemicRiskVerdict =
  | 'OPTIMAL_FLUID_CAPITAL'
  | 'DEGRADED_VELOCITY_PRE_FUNDING_WARNING'
  | 'HALT_LIQUIDITY_MOVEMENT';

export interface SynchronizationMetrics {
  /** Correlation key for ALM, risk, and audit systems. */
  evaluationId: string;

  /** The computed Delta S value: O_max - O_min across all active partitions. */
  synchronizationDebtDelta: number;

  /** Partition with highest materialized offset. */
  leadingPartition: string;

  /** Partition with lowest materialized offset. */
  laggingPartition: string;

  /** Operational directive issued to ALM and risk systems. */
  systemicRiskVerdict: SystemicRiskVerdict;

  /** 1.0 full velocity, 0.80 haircut, 0.0 halt. */
  capitalEfficiencyCoefficient: number;

  /** Estimated capital exposed to stale-state routing decisions. */
  estimatedCapitalAtRisk: number;

  /** Snapshot of all partition states at time of computation. */
  partitionSnapshot: Record<string, { offset: number; velocity: number }>;

  /** ISO 8601 timestamp of this evaluation cycle. */
  evaluatedAt: string;
}
