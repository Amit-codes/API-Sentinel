import mongoose from 'mongoose';

const snapshotSchema = new mongoose.Schema({
  version: { type: Number, required: true },
  commitSha: { type: String, required: true },
  statusCode: { type: Number, required: true },
  responseBody: { type: mongoose.Schema.Types.Mixed, default: null },
  schema: { type: mongoose.Schema.Types.Mixed, default: null },
  approvedAt: { type: Date, default: null },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { _id: false });

const baselineSchema = new mongoose.Schema({
  repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', required: true, index: true },
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  endpointId: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', required: true },
  method: { type: String, required: true },
  path: { type: String, required: true },
  status: { type: String, enum: ['draft', 'approved'], default: 'draft', index: true },
  activeVersion: { type: Number, default: null },
  versions: { type: [snapshotSchema], default: [] },
}, { timestamps: true, versionKey: false });
baselineSchema.index({ ownerUserId: 1, repositoryId: 1, method: 1, path: 1 }, { unique: true });

export const BehaviorBaseline = mongoose.models.BehaviorBaseline || mongoose.model('BehaviorBaseline', baselineSchema);
