import mongoose from 'mongoose';

const regressionSchema = new mongoose.Schema({
  repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', required: true, index: true },
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  baselineId: { type: mongoose.Schema.Types.ObjectId, ref: 'BehaviorBaseline', required: true, index: true },
  baselineVersion: { type: Number, required: true },
  endpointId: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', required: true },
  method: { type: String, required: true },
  path: { type: String, required: true },
  commitSha: { type: String, required: true },
  classification: { type: String, enum: ['unchanged', 'behavior_changed'], required: true, index: true },
  differences: { type: [String], default: [] },
  observedStatusCode: { type: Number, required: true },
  observedBody: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true, versionKey: false });
regressionSchema.index({ ownerUserId: 1, repositoryId: 1, createdAt: -1 });

export const Regression = mongoose.models.Regression || mongoose.model('Regression', regressionSchema);
