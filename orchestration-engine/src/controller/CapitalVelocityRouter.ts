/**
 * Project Synch-Control | Universal Ventures
 * CapitalVelocityRouter - Capital Allocation Routing Logic.
 */

import { EventEmitter } from 'events';
import { SynchDebtController } from './SynchDebtController';
import { SynchronizationMetrics } from '../models/SynchronizationMetrics';
import { synchControlLogger } from '../utils/logger';

export type RoutingAction =
  | 'PERMIT_FULL_VELOCITY'
  | 'APPLY_PRE_FUNDING_HAIRCUT'
  | 'BLOCK_CAPITAL_MOVEMENT';

export interface RoutingDirective {
  action: RoutingAction;
  availableCapitalPct: number;
  capitalVelocityPct: number;
  correlationId: string;
  timestamp: string;
  metrics: SynchronizationMetrics;
  warningMessage?: string;
  haltReason?: string;
  requiredAction?: 'AWAIT_PARTITION_SYNC';
}

export class CapitalVelocityRouter extends EventEmitter {
  private readonly directiveHistory: RoutingDirective[];

  public constructor(controller: SynchDebtController) {
    super();
    this.directiveHistory = [];
    controller.on('synchronization_metrics_calculated', (metrics: SynchronizationMetrics): void => {
      this.handleMetrics(metrics);
    });
  }

  public getDirectiveHistory(): RoutingDirective[] {
    return [...this.directiveHistory];
  }

  private handleMetrics(metrics: SynchronizationMetrics): void {
    const directive: RoutingDirective = this.buildDirective(metrics);
    this.directiveHistory.push(directive);
    if (this.directiveHistory.length > 100) {
      this.directiveHistory.shift();
    }

    synchControlLogger.info('capital routing directive issued', {
      component: 'CapitalVelocityRouter',
      correlationId: directive.correlationId,
      context: {
        action: directive.action,
        delta: metrics.synchronizationDebtDelta,
        leadingPartition: metrics.leadingPartition,
        laggingPartition: metrics.laggingPartition,
        timestamp: directive.timestamp,
      },
    });

    this.emit('routing_directive', directive);
  }

  private buildDirective(metrics: SynchronizationMetrics): RoutingDirective {
    const baseDirective = {
      correlationId: metrics.evaluationId,
      timestamp: new Date().toISOString(),
      metrics,
    };

    if (metrics.systemicRiskVerdict === 'OPTIMAL_FLUID_CAPITAL') {
      return {
        ...baseDirective,
        action: 'PERMIT_FULL_VELOCITY',
        availableCapitalPct: 100,
        capitalVelocityPct: 100,
      };
    }

    if (metrics.systemicRiskVerdict === 'HALT_LIQUIDITY_MOVEMENT') {
      return {
        ...baseDirective,
        action: 'BLOCK_CAPITAL_MOVEMENT',
        availableCapitalPct: 0,
        capitalVelocityPct: 0,
        haltReason: `Delta S=${metrics.synchronizationDebtDelta}; ${metrics.laggingPartition} materially lags ${metrics.leadingPartition}`,
        requiredAction: 'AWAIT_PARTITION_SYNC',
      };
    }

    return {
      ...baseDirective,
      action: 'APPLY_PRE_FUNDING_HAIRCUT',
      availableCapitalPct: 80,
      capitalVelocityPct: 80,
      warningMessage: `Delta S=${metrics.synchronizationDebtDelta}; ${metrics.laggingPartition} lags ${metrics.leadingPartition}. Apply treasury pre-funding haircut.`,
    };
  }
}
