export interface AuditLogDto {
  logId: number;
  userId: number | null;
  username: string | null;

  documentId: number | null;
  documentTitle: string | null;

  actionType: string;
  timestamp: string | null; // ISO string
  details: string | null;
}
