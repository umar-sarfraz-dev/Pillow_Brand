import mongoose, { Schema, type InferSchemaType } from "mongoose";

const auditLogSchema = new Schema(
  {
    actorId: { type: String, required: true, trim: true },
    actorEmail: { type: String, required: true, trim: true, lowercase: true },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    targetType: { type: String, required: true, trim: true, maxlength: 40 },
    targetId: { type: String, required: true, trim: true, maxlength: 140 },
    details: { type: Schema.Types.Mixed, default: undefined },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    strict: "throw",
  },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema>;

export const AuditLogModel =
  (mongoose.models.AuditLog as mongoose.Model<AuditLogDocument> | undefined) ??
  mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);

export async function recordAdminAudit(entry: {
  actor?: { id: string; email: string };
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}) {
  if (!entry.actor || mongoose.connection.readyState !== 1) return;
  try {
    await AuditLogModel.create({
      actorId: entry.actor.id,
      actorEmail: entry.actor.email,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      ...(entry.details ? { details: entry.details } : {}),
    });
  } catch {
    // Audit logging must not break primary admin operations
  }
}
