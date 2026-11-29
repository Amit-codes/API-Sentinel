import mongoose from 'mongoose';

const userNotificationSchema = new mongoose.Schema({
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  runId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExecutionRun', required: true },
  repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', required: true },
  repositoryName: { type: String, required: true },
  type: { type: String, enum: ['run_succeeded', 'run_failed'], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  commitSha: { type: String, required: true },
  workflowUrl: { type: String, default: null },
  readAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

userNotificationSchema.index({ ownerUserId: 1, runId: 1, type: 1 }, { unique: true });
userNotificationSchema.index({ ownerUserId: 1, createdAt: -1 });

export const UserNotification = mongoose.models.UserNotification || mongoose.model('UserNotification', userNotificationSchema);
