/**
 * Project Synch-Control | Universal Ventures
 *
 * PartitionStateVector represents the real-time telemetry state
 * of a single internal banking partition within a Canton Participant Node.
 *
 * Each partition corresponds to an isolated business division (FX, Repo, Custody)
 * operating under a distinct PartyID. The offset and velocity metrics are the
 * primary inputs to the Delta S synchronization computation.
 */

export interface PartitionStateVector {
  /**
   * Canton PartyID for this business division.
   * Format: OU=<DivisionCode>::<NodeIdentifier>
   */
  partyIdentifier: string;

  /** Human-readable name of the banking division. */
  divisionName: string;

  /** DTI asset code of the primary asset tracked through this partition. */
  dtiAssetCode: string;

  /**
   * Highest ledger event offset fully materialized in the local partition DB.
   */
  currentMaterializedOffset: number;

  /**
   * Rate of ledger API events queued but not yet materialized, in events/sec.
   */
  unreconciledEventVelocity: number;

  /** ISO 8601 timestamp of when this telemetry vector was captured. */
  capturedAt: string;
}
