/**
 * Project Synch-Control | Universal Ventures
 * AlmSystemAdapter - Asset-Liability Management System Integration Interface.
 */

import { v4 as uuidv4 } from 'uuid';
import { CapitalVelocityRouter, RoutingDirective } from '../controller/CapitalVelocityRouter';
import { synchControlLogger } from '../utils/logger';

export interface ALMInstruction {
  instructionId: string;
  correlationId: string;
  timestamp: string;
  action: string;
  capitalVelocityPct: number;
  synchronizationDebtContext: {
    delta: number;
    leadingPartition: string;
    laggingPartition: string;
  };
  complianceRef: 'BCBS-239';
  isoMessageRef: 'ISO-20022-CAMT';
}

export class AlmSystemAdapter {
  private readonly instructionAuditLog: ALMInstruction[];
  private readonly endpoint: string | undefined;

  public constructor(router: CapitalVelocityRouter) {
    this.instructionAuditLog = [];
    this.endpoint = process.env.ALM_ENDPOINT;
    router.on('routing_directive', (directive: RoutingDirective): void => {
      this.handleDirective(directive);
    });
  }

  public getInstructionAuditLog(): ALMInstruction[] {
    return [...this.instructionAuditLog];
  }

  private handleDirective(directive: RoutingDirective): void {
    const instruction: ALMInstruction = {
      instructionId: uuidv4(),
      correlationId: directive.correlationId,
      timestamp: new Date().toISOString(),
      action: directive.action,
      capitalVelocityPct: directive.capitalVelocityPct,
      synchronizationDebtContext: {
        delta: directive.metrics.synchronizationDebtDelta,
        leadingPartition: directive.metrics.leadingPartition,
        laggingPartition: directive.metrics.laggingPartition,
      },
      complianceRef: 'BCBS-239',
      isoMessageRef: 'ISO-20022-CAMT',
    };

    this.instructionAuditLog.push(instruction);
    if (this.instructionAuditLog.length > 200) {
      this.instructionAuditLog.shift();
    }

    if (this.endpoint) {
      synchControlLogger.info('ALM instruction prepared for production dispatch', {
        component: 'AlmSystemAdapter',
        correlationId: instruction.correlationId,
        context: {
          endpoint: this.endpoint,
          instruction,
        },
      });
      return;
    }

    synchControlLogger.info('ALM instruction emitted in simulation mode', {
      component: 'AlmSystemAdapter',
      correlationId: instruction.correlationId,
      context: instruction,
    });
  }
}
