<!-- # Project Synch-Control | Universal Ventures -->
# Contributing

Project Synch-Control accepts contributions that preserve institutional reliability, strict typing, and operational auditability.

## Code Style

- TypeScript strict mode is mandatory.
- Do not use `any` types.
- Keep public interfaces stable unless the change is explicitly versioned.
- Prefer small modules with clear ownership.
- All new features must include JSDoc comments explaining operational context.

## Commit Format

Use:

```text
[component] verb: description
```

Example:

```text
[controller] feat: add multi-asset Delta S weighting
```

## Pull Request Requirements

Every PR must include:

- Change description.
- SDI impact assessment.
- BCBS 239 compliance consideration.
- Verification commands and observed results.

## Dependency Policy

No external runtime dependencies beyond those already declared in `orchestration-engine/package.json`. New dependencies must be justified by a production reliability need, not developer convenience.
