/**
 * Project Synch-Control | Universal Ventures
 * SynchDebtController - Core Telemetry and Delta Computation Engine.
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { PartitionStateVector } from '../models/PartitionStateVector';
import { DEFAULT_THRESHOLDS, RiskThresholds } from '../models/RiskThresholds';
import { SynchronizationMetrics, SystemicRiskVerdict } from '../models/SynchronizationMetrics';
import { synchControlLogger } from '../utils/logger';

export class SynchDebtController extends EventEmitter {
  private readonly partitionMatrix: Map<string, PartitionStateVector>;
  private readonly thresholds: RiskThresholds;
  private latestMetrics: SynchronizationMetrics | null;

  public constructor(thresholds: RiskThresholds = DEFAULT_THRESHOLDS) {
    super();
    this.partitionMatrix = new Map<string, PartitionStateVector>();
    this.thresholds = thresholds;
    this.latestMetrics = null;
  }

  public ingestPartitionTelemetry(vector: PartitionStateVector): void {
    this.partitionMatrix.set(vector.partyIdentifier, vector);
    synchControlLogger.info('partition telemetry ingested', {
      component: 'SynchDebtController',
      correlationId: vector.partyIdentifier,
      partitionId: vector.partyIdentifier,
      offset: vector.currentMaterializedOffset,
    });
    this.evaluateSynchronizationDebt();
  }

  public getPartitionMatrix(): Map<string, PartitionStateVector> {
    return new Map<string, PartitionStateVector>(this.partitionMatrix);
  }

  public resetPartitionState(partyId: string): void {
    this.partitionMatrix.delete(partyId);
    synchControlLogger.info('partition state reset', {
      component: 'SynchDebtController',
      correlationId: partyId,
      partitionId: partyId,
    });
    this.evaluateSynchronizationDebt();
  }

  public getLatestMetrics(): SynchronizationMetrics | null {
    return this.latestMetrics;
  }

  private evaluateSynchronizationDebt(): void {
    const vectors: PartitionStateVector[] = Array.from(this.partitionMatrix.values());
    if (vectors.length < this.thresholds.minimumActivePartitions) {
      synchControlLogger.warn('minimum active partition threshold not met', {
        component: 'SynchDebtController',
        correlationId: 'partition-readiness',
        context: {
          activePartitions: vectors.length,
          minimumActivePartitions: this.thresholds.minimumActivePartitions,
        },
      });
      return;
    }

    const sortedByOffset: PartitionStateVector[] = [...vectors].sort(
      (left: PartitionStateVector, right: PartitionStateVector): number =>
        left.currentMaterializedOffset - right.currentMaterializedOffset,
    );
    const laggingVector: PartitionStateVector = sortedByOffset[0];
    const leadingVector: PartitionStateVector = sortedByOffset[sortedByOffset.length - 1];
    const delta: number = leadingVector.currentMaterializedOffset - laggingVector.currentMaterializedOffset;

    const systemicRiskVerdict: SystemicRiskVerdict = this.determineVerdict(delta);
    const capitalEfficiencyCoefficient: number = this.determineCapitalEfficiencyCoefficient(systemicRiskVerdict);
    const estimatedCapitalAtRisk: number = Math.round(
      Math.min(
        this.thresholds.baseCapitalExposureUSD,
        (delta / this.thresholds.haltThreshold) * this.thresholds.baseCapitalExposureUSD,
      ),
    );

    const metrics: SynchronizationMetrics = {
      evaluationId: uuidv4(),
      synchronizationDebtDelta: delta,
      leadingPartition: leadingVector.partyIdentifier,
      laggingPartition: laggingVector.partyIdentifier,
      systemicRiskVerdict,
      capitalEfficiencyCoefficient,
      estimatedCapitalAtRisk,
      partitionSnapshot: this.buildPartitionSnapshot(vectors),
      evaluatedAt: new Date().toISOString(),
    };

    this.latestMetrics = metrics;
    this.emit('synchronization_metrics_calculated', metrics);
    this.logVerdict(metrics);
  }

  private determineVerdict(delta: number): SystemicRiskVerdict {
    if (delta >= this.thresholds.haltThreshold) {
      return 'HALT_LIQUIDITY_MOVEMENT';
    }
    if (delta > 0 && delta <= this.thresholds.degradedVelocityThreshold) {
      return 'DEGRADED_VELOCITY_PRE_FUNDING_WARNING';
    }
    if (delta > this.thresholds.degradedVelocityThreshold) {
      return 'DEGRADED_VELOCITY_PRE_FUNDING_WARNING';
    }
    return 'OPTIMAL_FLUID_CAPITAL';
  }

  private determineCapitalEfficiencyCoefficient(verdict: SystemicRiskVerdict): number {
    if (verdict === 'HALT_LIQUIDITY_MOVEMENT') {
      return 0;
    }
    if (verdict === 'DEGRADED_VELOCITY_PRE_FUNDING_WARNING') {
      return this.thresholds.degradedCapitalEfficiencyCoefficient;
    }
    return 1;
  }

  private buildPartitionSnapshot(
    vectors: PartitionStateVector[],
  ): Record<string, { offset: number; velocity: number }> {
    return vectors.reduce<Record<string, { offset: number; velocity: number }>>(
      (snapshot: Record<string, { offset: number; velocity: number }>, vector: PartitionStateVector) => {
        snapshot[vector.divisionName] = {
          offset: vector.currentMaterializedOffset,
          velocity: vector.unreconciledEventVelocity,
        };
        return snapshot;
      },
      {},
    );
  }

  private logVerdict(metrics: SynchronizationMetrics): void {
    const context: Record<string, string | number> = {
      delta: metrics.synchronizationDebtDelta,
      leadingPartition: metrics.leadingPartition,
      laggingPartition: metrics.laggingPartition,
      capitalEfficiencyCoefficient: metrics.capitalEfficiencyCoefficient,
      estimatedCapitalAtRisk: metrics.estimatedCapitalAtRisk,
    };

    if (metrics.systemicRiskVerdict === 'HALT_LIQUIDITY_MOVEMENT') {
      synchControlLogger.error('synchronization debt halt threshold reached', {
        component: 'SynchDebtController',
        correlationId: metrics.evaluationId,
        context,
      });
      return;
    }

    if (metrics.systemicRiskVerdict === 'DEGRADED_VELOCITY_PRE_FUNDING_WARNING') {
      synchControlLogger.warn('synchronization debt degraded velocity warning', {
        component: 'SynchDebtController',
        correlationId: metrics.evaluationId,
        context,
      });
      return;
    }

    synchControlLogger.info('synchronization debt optimal', {
      component: 'SynchDebtController',
      correlationId: metrics.evaluationId,
      context,
    });
  }
}
