import AuditLog from '../models/AuditLog.js';

export const audit = (actor, action, ticket, changes) =>
  AuditLog.create({ actor, action, ticket, changes });
