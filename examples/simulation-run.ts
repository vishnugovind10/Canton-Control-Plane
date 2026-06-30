/**
 * Project Synch-Control | Universal Ventures
 * Simulation Runner.
 */

import { AlmSystemAdapter } from '../orchestration-engine/src/adapters/AlmSystemAdapter';
import { CapitalVelocityRouter, RoutingDirective } from '../orchestration-engine/src/controller/CapitalVelocityRouter';
import { SynchDebtController } from '../orchestration-engine/src/controller/SynchDebtController';
import { PartitionStateVector } from '../orchestration-engine/src/models/PartitionStateVector';
import { DEFAULT_THRESHOLDS } from '../orchestration-engine/src/models/RiskThresholds';
import { SynchronizationMetrics } from '../orchestration-engine/src/models/SynchronizationMetrics';

type ScenarioName = 'normal' | 'fx-stress' | 'repo-settlement-crunch' | 'full-divergence-halt';

interface ScenarioCycle {
  fxOffset: number;
  repoOffset: number;
  custodyOffset: number;
}

const SCENARIOS: Record<ScenarioName, ScenarioCycle[]> = {
  normal: [
    { fxOffset: 2001, repoOffset: 2001, custodyOffset: 2001 },
    { fxOffset: 2002, repoOffset: 2001, custodyOffset: 2002 },
    { fxOffset: 2003, repoOffset: 2002, custodyOffset: 2003 },
    { fxOffset: 2004, repoOffset: 2004, custodyOffset: 2004 },
    { fxOffset: 2005, repoOffset: 2004, custodyOffset: 2005 },
    { fxOffset: 2006, repoOffset: 2005, custodyOffset: 2006 },
    { fxOffset: 2007, repoOffset: 2007, custodyOffset: 2007 },
    { fxOffset: 2008, repoOffset: 2007, custodyOffset: 2008 },
    { fxOffset: 2009, repoOffset: 2008, custodyOffset: 2009 },
    { fxOffset: 2010, repoOffset: 2010, custodyOffset: 2010 },
  ],
  'fx-stress': [
    { fxOffset: 2004, repoOffset: 2002, custodyOffset: 2003 },
    { fxOffset: 2008, repoOffset: 2005, custodyOffset: 2006 },
    { fxOffset: 2012, repoOffset: 2008, custodyOffset: 2010 },
    { fxOffset: 2016, repoOffset: 2012, custodyOffset: 2014 },
    { fxOffset: 2020, repoOffset: 2017, custodyOffset: 2018 },
    { fxOffset: 2023, repoOffset: 2020, custodyOffset: 2022 },
    { fxOffset: 2025, repoOffset: 2023, custodyOffset: 2024 },
    { fxOffset: 2027, repoOffset: 2026, custodyOffset: 2027 },
    { fxOffset: 2029, repoOffset: 2028, custodyOffset: 2029 },
    { fxOffset: 2030, repoOffset: 2030, custodyOffset: 2030 },
  ],
  'repo-settlement-crunch': [
    { fxOffset: 2008, repoOffset: 2002, custodyOffset: 2006 },
    { fxOffset: 2016, repoOffset: 2006, custodyOffset: 2012 },
    { fxOffset: 2024, repoOffset: 2011, custodyOffset: 2018 },
    { fxOffset: 2032, repoOffset: 2018, custodyOffset: 2025 },
    { fxOffset: 2040, repoOffset: 2028, custodyOffset: 2034 },
    { fxOffset: 2048, repoOffset: 2040, custodyOffset: 2044 },
    { fxOffset: 2053, repoOffset: 2048, custodyOffset: 2050 },
    { fxOffset: 2056, repoOffset: 2054, custodyOffset: 2055 },
    { fxOffset: 2058, repoOffset: 2057, custodyOffset: 2058 },
    { fxOffset: 2060, repoOffset: 2060, custodyOffset: 2060 },
  ],
  'full-divergence-halt': [
    { fxOffset: 2010, repoOffset: 2001, custodyOffset: 2005 },
    { fxOffset: 2020, repoOffset: 2003, custodyOffset: 2010 },
    { fxOffset: 2030, repoOffset: 2006, custodyOffset: 2015 },
    { fxOffset: 2040, repoOffset: 2010, custodyOffset: 2020 },
    { fxOffset: 2050, repoOffset: 2020, custodyOffset: 2030 },
    { fxOffset: 2060, repoOffset: 2040, custodyOffset: 2050 },
    { fxOffset: 2065, repoOffset: 2055, custodyOffset: 2060 },
    { fxOffset: 2068, repoOffset: 2064, custodyOffset: 2066 },
    { fxOffset: 2070, repoOffset: 2069, custodyOffset: 2070 },
    { fxOffset: 2072, repoOffset: 2072, custodyOffset: 2072 },
  ],
};

async function run(): Promise<void> {
  const requestedScenario: ScenarioName | null = parseScenarioArg(process.argv.slice(2));
  const scenarios: ScenarioName[] = requestedScenario
    ? [requestedScenario]
    : ['normal', 'fx-stress', 'repo-settlement-crunch'];

  for (const scenario of scenarios) {
    await runScenario(scenario);
  }
}

async function runScenario(scenario: ScenarioName): Promise<void> {
  const controller: SynchDebtController = new SynchDebtController({
    ...DEFAULT_THRESHOLDS,
    minimumActivePartitions: 3,
  });
  const router: CapitalVelocityRouter = new CapitalVelocityRouter(controller);
  const almAdapter: AlmSystemAdapter = new AlmSystemAdapter(router);

  console.log(`\n=== PROJECT SYNCH-CONTROL SCENARIO: ${scenario.toUpperCase()} ===`);
  console.log('cycle | delta | verdict | leading -> lagging | directive');

  for (let index = 0; index < SCENARIOS[scenario].length; index += 1) {
    const cycle: ScenarioCycle = SCENARIOS[scenario][index];
    resetCycleState(controller);
    for (const vector of buildVectors(cycle)) {
      controller.ingestPartitionTelemetry(vector);
    }

    const metrics: SynchronizationMetrics | null = controller.getLatestMetrics();
    const directive: RoutingDirective | undefined = router.getDirectiveHistory().at(-1);
    if (metrics && directive) {
      console.log(
        `${String(index + 1).padStart(5)} | ${String(metrics.synchronizationDebtDelta).padStart(5)} | ${metrics.systemicRiskVerdict} | ${metrics.leadingPartition} -> ${metrics.laggingPartition} | ${directive.action}`,
      );
    }

    await delay(500);
  }

  console.log(`ALM instructions audited: ${almAdapter.getInstructionAuditLog().length}`);
}

function resetCycleState(controller: SynchDebtController): void {
  controller.resetPartitionState('OU=FX_Desk::Bank_Core');
  controller.resetPartitionState('OU=Repo_Desk::Bank_Core');
  controller.resetPartitionState('OU=Custody::Bank_Core');
}

function buildVectors(cycle: ScenarioCycle): PartitionStateVector[] {
  const timestamp: string = new Date().toISOString();
  return [
    {
      partyIdentifier: 'OU=FX_Desk::Bank_Core',
      divisionName: 'FX_Desk',
      dtiAssetCode: 'DTI-USDC-WHOLESALE-001',
      currentMaterializedOffset: cycle.fxOffset,
      unreconciledEventVelocity: 145,
      capturedAt: timestamp,
    },
    {
      partyIdentifier: 'OU=Repo_Desk::Bank_Core',
      divisionName: 'Repo_Desk',
      dtiAssetCode: 'DTI-RCB-USD-005',
      currentMaterializedOffset: cycle.repoOffset,
      unreconciledEventVelocity: 410,
      capturedAt: timestamp,
    },
    {
      partyIdentifier: 'OU=Custody::Bank_Core',
      divisionName: 'Custody',
      dtiAssetCode: 'DTI-USTB-3M-002',
      currentMaterializedOffset: cycle.custodyOffset,
      unreconciledEventVelocity: 85,
      capturedAt: timestamp,
    },
  ];
}

function parseScenarioArg(args: string[]): ScenarioName | null {
  const scenarioArg: string | undefined = args.find((arg: string): boolean => arg.startsWith('--scenario='));
  if (!scenarioArg) {
    return null;
  }
  const value: string = scenarioArg.split('=')[1];
  if (value === 'normal' || value === 'fx-stress' || value === 'repo-settlement-crunch' || value === 'full-divergence-halt') {
    return value;
  }
  throw new Error(`Unsupported scenario: ${value}`);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve: () => void): void => {
    setTimeout(resolve, ms);
  });
}

void run().catch((error: Error): void => {
  console.error(error.message);
  process.exitCode = 1;
});
