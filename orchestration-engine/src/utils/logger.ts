/**
 * Project Synch-Control | Universal Ventures
 *
 * Structured institutional logger for telemetry, ALM directives, and audit trails.
 */

import winston from 'winston';

const isProduction: boolean = process.env.NODE_ENV === 'production';

const uppercaseLevels: winston.Logform.Format = winston.format((info: winston.Logform.TransformableInfo) => {
  info.level = info.level.toUpperCase();
  if (typeof info.correlationId !== 'string') {
    info.correlationId = 'unassigned';
  }
  if (typeof info.component !== 'string') {
    info.component = 'synch-control';
  }
  if ((info.level === 'ERROR' || info.level === 'WARN') && typeof info.context === 'undefined') {
    info.context = {};
  }
  return info;
})();

const productionFormat: winston.Logform.Format = winston.format.combine(
  winston.format.timestamp(),
  uppercaseLevels,
  winston.format.json(),
);

const developmentFormat: winston.Logform.Format = winston.format.combine(
  winston.format.timestamp(),
  uppercaseLevels,
  winston.format.printf((info: winston.Logform.TransformableInfo): string => {
    const context: string = typeof info.context === 'undefined' ? '' : ` ${JSON.stringify(info.context)}`;
    return `${info.timestamp} ${info.level} [${info.component}] (${info.correlationId}) ${info.message}${context}`;
  }),
);

export const synchControlLogger: winston.Logger = winston.createLogger({
  level: process.env.LOG_LEVEL ?? 'info',
  levels: winston.config.npm.levels,
  format: isProduction ? productionFormat : developmentFormat,
  transports: [new winston.transports.Console()],
});
