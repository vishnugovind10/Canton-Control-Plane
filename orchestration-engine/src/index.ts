/**
 * Project Synch-Control | Universal Ventures
 * Engine entry point.
 */

import { AlmSystemAdapter } from './adapters/AlmSystemAdapter';
import { LedgerApiAdapter } from './adapters/LedgerApiAdapter';
import { CapitalVelocityRouter, RoutingDirective } from './controller/CapitalVelocityRouter';
import { SynchDebtController } from './controller/SynchDebtController';
import { DEFAULT_THRESHOLDS } from './models/RiskThresholds';
import { SynchronizationMetrics } from './models/SynchronizationMetrics';
import { synchControlLogger } from './utils/logger';

const controller: SynchDebtController = new SynchDebtController(DEFAULT_THRESHOLDS);
const router: CapitalVelocityRouter = new CapitalVelocityRouter(controller);
const almAdapter: AlmSystemAdapter = new AlmSystemAdapter(router);
const ledgerAdapter: LedgerApiAdapter = new LedgerApiAdapter();
const directivesWindow: RoutingDirective[] = [];
const riskEventsWindow: SynchronizationMetrics[] = [];

router.on('routing_directive', (directive: RoutingDirective): void => {
  directivesWindow.push(directive);
});

controller.on('synchronization_metrics_calculated', (metrics: SynchronizationMetrics): void => {
  if (metrics.systemicRiskVerdict !== 'OPTIMAL_FLUID_CAPITAL') {
    riskEventsWindow.push(metrics);
  }
});

printStartupBanner();
ledgerAdapter.startStream((vector): void => controller.ingestPartitionTelemetry(vector));

const summaryTimer: NodeJS.Timeout = setInterval((): void => {
  const metrics: SynchronizationMetrics | null = controller.getLatestMetrics();
  const directiveCount: number = directivesWindow.length;
  const riskEventCount: number = riskEventsWindow.length;
  directivesWindow.length = 0;
  riskEventsWindow.length = 0;

  synchControlLogger.info('30-second operational summary', {
    component: 'EngineRuntime',
    correlationId: metrics?.evaluationId ?? 'summary-no-metrics',
    context: {
      currentDelta: metrics?.synchronizationDebtDelta ?? null,
      systemicRiskVerdict: metrics?.systemicRiskVerdict ?? 'NO_VALID_METRICS',
      directivesIssuedInWindow: directiveCount,
      degradedOrHaltEventsInWindow: riskEventCount,
      almInstructionsAudited: almAdapter.getInstructionAuditLog().length,
    },
  });
}, 30_000);

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

function printStartupBanner(): void {
  const mode: string = process.env.CANTON_LEDGER_API_ENDPOINT ? 'production' : 'simulation';
  const banner: string = [
    'Project Synch-Control | Universal Ventures',
    'Enterprise Synchronization State Engine',
    `Version: 1.0.0`,
    `Mode: ${mode}`,
    `Active partitions: FX_Desk, Repo_Desk, Custody`,
    `Thresholds: degraded=${DEFAULT_THRESHOLDS.degradedVelocityThreshold}, halt=${DEFAULT_THRESHOLDS.haltThreshold}, haircut=${DEFAULT_THRESHOLDS.degradedCapitalEfficiencyCoefficient}`,
  ].join('\n');
  console.log(banner);
}

function shutdown(): void {
  synchControlLogger.info('shutdown signal received', {
    component: 'EngineRuntime',
    correlationId: 'runtime-shutdown',
  });
  clearInterval(summaryTimer);
  ledgerAdapter.stopStream();
  process.exit(0);
}
