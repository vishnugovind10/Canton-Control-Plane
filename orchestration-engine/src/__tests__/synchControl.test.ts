/**
 * Project Synch-Control | Universal Ventures
 * Core orchestration tests.
 */

import { SynchDebtController } from '../controller/SynchDebtController';
import { SynchronizationMetrics } from '../models/SynchronizationMetrics';
import { PartitionStateVector } from '../models/PartitionStateVector';
import {
  calculateSDI,
  INSTITUTION_TYPE_WEIGHTS,
  mapInstitutionWeights,
  SDIResult,
} from '../utils/sdiCalculator';

describe('SynchDebtController', (): void => {
  it('emits a halt verdict when partition offset divergence reaches halt threshold', (): void => {
    const controller: SynchDebtController = new SynchDebtController();
    const emittedMetrics: SynchronizationMetrics[] = [];
    controller.on('synchronization_metrics_calculated', (metrics: SynchronizationMetrics): void => {
      emittedMetrics.push(metrics);
    });

    for (const vector of buildVectors(2008, 2002, 2006)) {
      controller.ingestPartitionTelemetry(vector);
    }

    const latest: SynchronizationMetrics | null = controller.getLatestMetrics();
    expect(latest).not.toBeNull();
    expect(latest?.synchronizationDebtDelta).toBe(6);
    expect(latest?.systemicRiskVerdict).toBe('HALT_LIQUIDITY_MOVEMENT');
    expect(latest?.capitalEfficiencyCoefficient).toBe(0);
    expect(latest?.estimatedCapitalAtRisk).toBe(500_000_000);
    expect(emittedMetrics.length).toBeGreaterThan(0);
  });
});

describe('calculateSDI', (): void => {
  it('normalizes weighted synchronization debt inputs into a moderate score', (): void => {
    const result: SDIResult = calculateSDI(
      {
        reconciliationDelayHours: 6,
        trappedCapitalPct: 0.08,
        settlementLatencyHours: 12,
        settlementFailureRatePct: 0.01,
        manualInterventionCostUSD: 250_000,
      },
      mapInstitutionWeights(INSTITUTION_TYPE_WEIGHTS.DEALER_MARKET_MAKER),
    );

    expect(result.score).toBe(25.65);
    expect(result.verdict).toBe('MODERATE');
    expect(result.componentScores.trappedCapital).toBe(32);
  });
});

function buildVectors(fxOffset: number, repoOffset: number, custodyOffset: number): PartitionStateVector[] {
  const capturedAt: string = new Date().toISOString();
  return [
    {
      partyIdentifier: 'OU=FX_Desk::Bank_Core',
      divisionName: 'FX_Desk',
      dtiAssetCode: 'DTI-USDC-WHOLESALE-001',
      currentMaterializedOffset: fxOffset,
      unreconciledEventVelocity: 145,
      capturedAt,
    },
    {
      partyIdentifier: 'OU=Repo_Desk::Bank_Core',
      divisionName: 'Repo_Desk',
      dtiAssetCode: 'DTI-RCB-USD-005',
      currentMaterializedOffset: repoOffset,
      unreconciledEventVelocity: 410,
      capturedAt,
    },
    {
      partyIdentifier: 'OU=Custody::Bank_Core',
      divisionName: 'Custody',
      dtiAssetCode: 'DTI-USTB-3M-002',
      currentMaterializedOffset: custodyOffset,
      unreconciledEventVelocity: 85,
      capturedAt,
    },
  ];
}
