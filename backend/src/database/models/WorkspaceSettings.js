import mongoose from 'mongoose';

const notificationPreferencesSchema = new mongoose.Schema({
  runSucceeded: { type: Boolean, default: false },
  runFailed: { type: Boolean, default: true },
}, { _id: false });

const workspaceSettingsSchema = new mongoose.Schema({
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  executionEnabled: { type: Boolean, default: true },
  monthlyTestRunLimit: { type: Number, default: 50, min: 1, max: 1000 },
  notifications: { type: notificationPreferencesSchema, default: () => ({}) },
}, { timestamps: true, versionKey: false });

export const WorkspaceSettings = mongoose.models.WorkspaceSettings || mongoose.model('WorkspaceSettings', workspaceSettingsSchema);
