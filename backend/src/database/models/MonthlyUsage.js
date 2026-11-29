import mongoose from 'mongoose';

const monthlyUsageSchema = new mongoose.Schema({
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  monthKey: { type: String, required: true },
  testRunRequests: { type: Number, required: true, default: 0, min: 0 },
}, { versionKey: false });

monthlyUsageSchema.index({ ownerUserId: 1, monthKey: 1 }, { unique: true });

export const MonthlyUsage = mongoose.models.MonthlyUsage || mongoose.model('MonthlyUsage', monthlyUsageSchema);
