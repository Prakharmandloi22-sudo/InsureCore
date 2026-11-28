import { db, AuditLogRecord } from '../database/db';

export class AuditService {
  public static async listLogs(filters?: {
    entityType?: string;
    entityId?: string;
    actorId?: string;
    limit?: number;
  }): Promise<AuditLogRecord[]> {
    let logs = [...db.auditLogs];

    if (filters?.entityType) {
      logs = logs.filter((l) => l.entity_type.toLowerCase() === filters.entityType!.toLowerCase());
    }
    if (filters?.entityId) {
      logs = logs.filter((l) => l.entity_id === filters.entityId);
    }
    if (filters?.actorId) {
      logs = logs.filter((l) => l.actor_id === filters.actorId);
    }

    if (filters?.limit) {
      logs = logs.slice(0, filters.limit);
    }

    return logs;
  }
}
