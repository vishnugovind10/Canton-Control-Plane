<!-- # Project Synch-Control | Universal Ventures -->
# Project Synch-Control
## Enterprise Multi-Tenant Synchronization State Engine for Canton Network Deployments

> "The question is not which blockchain wins. The question is which operating model
> minimizes the cost of coordinating financial state across modern capital markets."
> - Vishnu, Universal Ventures

### The Problem This Solves

When a global bank deploys Canton Network to solve counterparty privacy, it solves external fragmentation but creates internal fragmentation. Canton's need-to-know model correctly prevents unrelated parties from seeing each other's contracts, yet the same privacy boundary can split the institution's own operating picture across isolated PartyIDs, ledger streams, and database materialization paths.

The Group Treasurer's problem is not theoretical. An FX desk operating as `PartyID_1` may see wholesale stablecoin inventory update immediately while a repo desk operating as `PartyID_2` is still materializing repo collateral events from the sequencer. The balance sheet is economically unified, but the operational view is asymmetric: one desk sees funds as available, another sees the same liquidity as pending, and treasury is forced to apply manual buffers rather than move capital at full velocity.

Project Synch-Control operationalizes the Synchronization Debt thesis inside the institution. The synchronization delta, `Delta S`, between internal Canton partitions is the internal form of the same hidden tax described in the companion framework: capital becomes expensive when financial state cannot be trusted at the same time by every system that must act on it.

### What This Repository Contains

- Production Canton topology configurations for participant, domain manager, and high-availability sequencer deployment.
- A DTI/ISO 24165 schema registry and internal partition topology map for institutional asset telemetry.
- A TypeScript orchestration engine that ingests partition state vectors, computes `Delta S`, and emits ALM-ready routing directives.
- A single-file interactive dashboard for real-time synchronization debt monitoring and scenario simulation.

### Architecture Overview

```mermaid
graph TB
    classDef canton fill:#0a2a0a,stroke:#2ecc71,stroke-width:2px,color:#fff
    classDef engine fill:#0a0a2a,stroke:#4a90d9,stroke-width:2px,color:#fff
    classDef alm fill:#2a1a0a,stroke:#f39c12,stroke-width:2px,color:#fff
    classDef risk fill:#2a0a0a,stroke:#e74c3c,stroke-width:2px,color:#fff

    SEQ["Canton Domain Sequencer\n(Asynchronous Event Stream)"]:::canton
    SEQ -->|"Async gRPC stream\nPartition A events"| PA["FX Desk Partition\nPartyID: OU=FX_Desk::Bank_Core\nOffset: materializing..."]:::canton
    SEQ -->|"Async gRPC stream\nPartition B events"| PB["Repo Desk Partition\nPartyID: OU=Repo_Desk::Bank_Core\nOffset: materializing..."]:::canton
    SEQ -->|"Async gRPC stream\nPartition C events"| PC["Custody Partition\nPartyID: OU=Custody::Bank_Core\nOffset: materializing..."]:::canton
    PA & PB & PC -->|"State vectors\ningested"| SC["SYNCH-CONTROL ENGINE\nDelta S = O_max - O_min\nCapital Efficiency Coefficient\nSystemic Risk Verdict"]:::engine
    SC -->|"OPTIMAL: full velocity"| ALM["ALM System\nCapital Routing\nTreasury Allocation"]:::alm
    SC -->|"DEGRADED: 20% haircut"| ALM
    SC -->|"HALT: block movement"| RISK["Risk Management\nAlert: State Divergence\nManual Review Required"]:::risk
```

### Quick Start

```bash
cd canton-synch-control/orchestration-engine
npm install
npm run build
npm run simulate
```

Run scenario-specific simulations:

```bash
npm run simulate:fx-stress
npm run simulate:repo-crunch
```

Open `dashboard/index.html` directly in a browser to operate the interactive control plane.

### The Synchronization Debt Index (SDI)

The SDI implementation combines reconciliation delay, trapped capital, settlement latency, settlement failure rate, and manual intervention cost into a normalized 0-100 institutional risk score. In this repository, SDI is paired with the real-time `Delta S = O_max - O_min` computation so treasury teams can see both strategic synchronization debt and immediate partition divergence. See [docs/sdi-formula-reference.md](docs/sdi-formula-reference.md).

### Companion Framework

This repository accompanies "The Hidden Tax on Capital" by Vishnu | Universal Ventures. The framework argues that the next frontier in market infrastructure is not only faster settlement, but lower synchronization debt: fewer buffers, fewer manual reconciliations, less trapped liquidity, and stronger capital velocity across fragmented financial systems.

### About

Universal Ventures builds infrastructure theses, reference systems, and operator-grade prototypes for institutional digital asset markets.
