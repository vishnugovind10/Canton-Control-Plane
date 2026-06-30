/**
 * Project Synch-Control | Universal Ventures
 * LedgerApiAdapter - Canton gRPC Ledger API Stream Adapter.
 */

import { PartitionStateVector } from '../models/PartitionStateVector';
import { synchControlLogger } from '../utils/logger';

type Scenario = 'normal' | 'fx-stress' | 'repo-settlement-crunch' | 'full-divergence-halt';

interface PartitionSimulationProfile {
  partyIdentifier: string;
  divisionName: string;
  dtiAssetCode: string;
  baseOffset: number;
  velocity: number;
}

export class LedgerApiAdapter {
  private readonly productionEndpoint: string | undefined;
  private readonly scenario: Scenario;
  private timer: NodeJS.Timeout | null;
  private cycle: number;

  public constructor(scenario: Scenario = resolveScenario(process.env.SCENARIO)) {
    this.productionEndpoint = process.env.CANTON_LEDGER_API_ENDPOINT;
    this.scenario = scenario;
    this.timer = null;
    this.cycle = 0;
  }

  public startStream(callback: (vector: PartitionStateVector) => void): void {
    if (this.productionEndpoint) {
      synchControlLogger.info('production Canton Ledger API stream initialization requested', {
        component: 'LedgerApiAdapter',
        correlationId: 'ledger-api-production',
        context: {
          endpoint: this.productionEndpoint,
          streamShape: 'gRPC GetTransactions + GetActiveContracts mapped to PartitionStateVector',
        },
      });
      return;
    }

    synchControlLogger.info('simulation ledger stream started', {
      component: 'LedgerApiAdapter',
      correlationId: 'ledger-api-simulation',
      context: { scenario: this.scenario },
    });

    this.emitSimulationCycle(callback);
    this.timer = setInterval((): void => this.emitSimulationCycle(callback), 2_000);
  }

  public stopStream(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    synchControlLogger.info('ledger stream stopped', {
      component: 'LedgerApiAdapter',
      correlationId: 'ledger-api-shutdown',
    });
  }

  private emitSimulationCycle(callback: (vector: PartitionStateVector) => void): void {
    this.cycle += 1;
    for (const vector of this.generateVectors()) {
      callback(vector);
    }
  }

  private generateVectors(): PartitionStateVector[] {
    return SIMULATION_PROFILES.map((profile: PartitionSimulationProfile): PartitionStateVector => ({
      partyIdentifier: profile.partyIdentifier,
      divisionName: profile.divisionName,
      dtiAssetCode: profile.dtiAssetCode,
      currentMaterializedOffset: profile.baseOffset + this.offsetIncrement(profile.divisionName),
      unreconciledEventVelocity: profile.velocity,
      capturedAt: new Date().toISOString(),
    }));
  }

  private offsetIncrement(divisionName: string): number {
    const variance: number = Math.floor(Math.random() * 11) - 5;
    if (this.scenario === 'repo-settlement-crunch' || this.scenario === 'full-divergence-halt') {
      if (divisionName === 'Repo_Desk') {
        return this.cycle * 2 + variance;
      }
      if (divisionName === 'FX_Desk') {
        return this.cycle * 8 + variance;
      }
      return this.cycle * 6 + variance;
    }

    if (this.scenario === 'fx-stress') {
      if (divisionName === 'FX_Desk') {
        return this.cycle * 7 + variance;
      }
      if (divisionName === 'Repo_Desk') {
        return this.cycle * 4 + variance;
      }
      return this.cycle * 5 + variance;
    }

    if (divisionName === 'FX_Desk') {
      return this.cycle * 5 + Math.max(-1, Math.min(1, variance));
    }
    if (divisionName === 'Repo_Desk') {
      return this.cycle * 5 + Math.max(-1, Math.min(1, variance));
    }
    return this.cycle * 5;
  }
}

function resolveScenario(value: string | undefined): Scenario {
  if (
    value === 'normal' ||
    value === 'fx-stress' ||
    value === 'repo-settlement-crunch' ||
    value === 'full-divergence-halt'
  ) {
    return value;
  }
  return 'normal';
}

const SIMULATION_PROFILES: PartitionSimulationProfile[] = [
  {
    partyIdentifier: 'OU=FX_Desk::Bank_Core',
    divisionName: 'FX_Desk',
    dtiAssetCode: 'DTI-USDC-WHOLESALE-001',
    baseOffset: 2000,
    velocity: 145,
  },
  {
    partyIdentifier: 'OU=Repo_Desk::Bank_Core',
    divisionName: 'Repo_Desk',
    dtiAssetCode: 'DTI-RCB-USD-005',
    baseOffset: 2000,
    velocity: 410,
  },
  {
    partyIdentifier: 'OU=Custody::Bank_Core',
    divisionName: 'Custody',
    dtiAssetCode: 'DTI-USTB-3M-002',
    baseOffset: 2000,
    velocity: 85,
  },
];
