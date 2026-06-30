<!-- # Project Synch-Control | Universal Ventures -->
# SDI Formula Reference

## Formula

```text
SDI = w1(R) + w2(C) + w3(L) + w4(F) + w5(M)
```

Each component is normalized to a 0-100 score before weighting. The final SDI score is also expressed on a 0-100 scale.

## Components

| Component | Meaning | Unit | Normalization Cap |
| --- | --- | --- | --- |
| `R` | Reconciliation delay multiplied by operational volume pressure | Hours | 24 hours |
| `C` | Trapped intraday liquidity buffer as a percentage of eligible assets | Decimal percentage | 25% |
| `L` | Average time from trade execution to finality | Hours | 48 hours |
| `F` | Failed settlement instructions as a percentage of volume | Decimal percentage | 5% |
| `M` | Manual operations cost required to resolve breaks | USD | 1,000,000 |

## Weight Calibration

| Institution Type | R | C | L | F | M | Calibration Rationale |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Custodian Bank | 0.15 | 0.35 | 0.20 | 0.20 | 0.10 | Collateral availability and settlement reliability dominate. |
| Dealer Market Maker | 0.25 | 0.20 | 0.25 | 0.15 | 0.15 | Latency and reconciliation affect market risk and inventory velocity. |
| Asset Manager | 0.30 | 0.15 | 0.15 | 0.10 | 0.30 | Manual exceptions and client reporting carry high operational cost. |
| Central Counterparty | 0.10 | 0.40 | 0.30 | 0.15 | 0.05 | Liquidity buffers and finality timing are systemic concerns. |

## Normalization Methodology

```text
normalized_component = min(100, max(0, ((observed_value - floor) / (cap - floor)) * 100))
```

All floors are zero. Caps should be calibrated to the institution's business line, but the reference implementation uses conservative cross-market defaults. The purpose is not to turn SDI into an accounting measure; it is to create a comparable operational signal for capital-market infrastructure risk.

## Interpretation Guide

| Score Band | Verdict | Operating Action |
| --- | --- | --- |
| 0-25 | LOW | Continue normal liquidity movement. |
| 26-50 | MODERATE | Increase monitoring and review buffers. |
| 51-75 | HIGH | Apply capital velocity haircut and escalate to treasury operations. |
| 76-100 | CRITICAL | Halt automated movement until state is reconciled. |

## Example: Tier-2 Dealer Bank

Assume a dealer market maker reports:

- Reconciliation delay: 6 hours.
- Trapped capital: 8% of eligible assets.
- Settlement latency: 12 hours.
- Settlement failure rate: 1%.
- Manual intervention cost: USD 250,000.

Normalized components:

- `R = 25`
- `C = 32`
- `L = 25`
- `F = 20`
- `M = 25`

Dealer weights are `R=0.25`, `C=0.20`, `L=0.25`, `F=0.15`, `M=0.15`.

```text
SDI = (0.25 * 25) + (0.20 * 32) + (0.25 * 25) + (0.15 * 20) + (0.15 * 25)
SDI = 25.65
```

The resulting score is `MODERATE`. The institution should continue operating but tighten monitoring around the largest contributor, trapped capital. If real-time `Delta S` simultaneously enters the degraded range, Synch-Control should apply a capital velocity haircut even while the strategic SDI remains moderate.
