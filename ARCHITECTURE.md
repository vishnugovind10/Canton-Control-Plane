<!-- # Project Synch-Control | Universal Ventures -->
# Architecture

## 1. System Context

Project Synch-Control runs between a bank's Canton Participant Node and its centralized ALM and treasury systems. It is not a blockchain application, not a DAML workflow, and not a ledger writer. It is an infrastructure telemetry controller that reads partition state, measures internal synchronization debt, and converts that measurement into operational capital-routing directives.

The engine exists because a permissioned ledger can deliver privacy and atomicity while still leaving the institution with an internal coordination problem. A treasury platform needs a consolidated view of deployable liquidity. Canton intentionally gives each party only the events it is entitled to know. Synch-Control is the institutional layer that measures whether those internal views are aligned enough for capital to move safely.

## 2. The Canton Internal Fragmentation Problem

Each business line, such as FX, Repo, and Custody, runs under a separate PartyID. That design is useful for privacy, regulatory segregation, and operational accountability, but it also means each partition receives and materializes a different event stream.

The Canton Sequencer delivers events asynchronously to each partition. Under normal load, the offset difference between partitions may be negligible. Under production load, however, different partitions materialize events at different rates because their local databases, validators, and downstream integrations experience different pressure.

The Group Treasurer's view is therefore always at risk of fracture. One partition may show tokenized cash as available, while another has not yet materialized the collateral movement that should restrict that cash. The result is inventory that is partially reconciled, partially pending, and operationally expensive to trust. This is synchronization debt at the intra-institutional layer.

## 3. The Delta S Computation Model

```text
Delta S = O_max - O_min

Where:
  O_max = highest materialized ledger offset across all active partitions
  O_min = lowest materialized ledger offset across all active partitions
  Delta S = 0 -> All partitions are fully aligned (OPTIMAL_FLUID_CAPITAL)
  Delta S <= 3 -> Tolerable divergence, apply pre-funding haircut (DEGRADED_VELOCITY)
  Delta S > 3 -> State divergence too high, halt liquidity movement (HALT)
```

The computation deliberately uses materialized local offsets, not sequencer offsets. Sequencer progress proves ordering; materialized offset proves what a partition can actually query and act on. Treasury decisions depend on the latter.

## 4. Capital Efficiency Coefficient

Synch-Control converts offset divergence into a dynamic capital efficiency coefficient:

- When `Delta S = 0`, `capitalEfficiencyCoefficient = 1.0`. Full capital velocity is permitted.
- When `Delta S <= 3`, `capitalEfficiencyCoefficient = 0.80`. A 20% haircut is applied to avoid trading on partially stale inventory.
- When `Delta S > 3`, `capitalEfficiencyCoefficient = 0.0`. Liquidity movement is halted until lagging partitions catch up.

This coefficient allows ALM systems to degrade gracefully rather than relying on binary operational stops. It also creates an auditable link between telemetry evidence and treasury action.

## 5. Integration Points

- Canton gRPC Ledger API for event stream ingestion.
- ALM system interface for capital routing decisions.
- ISO 20022-compatible message mapping for treasury instruction payloads.
- DTI/ISO 24165 asset metadata for instrument-level sensitivity and collateral treatment.

## 6. Deployment Model

The engine runs as a sidecar process alongside the bank's Canton Participant Node. It is a stateless computation layer and does not require persistent storage. Auditability comes from structured log output and downstream ALM instruction correlation IDs. For institutions monitoring multiple participant nodes, the engine can be deployed horizontally with one process per node or one process per partition group.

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
