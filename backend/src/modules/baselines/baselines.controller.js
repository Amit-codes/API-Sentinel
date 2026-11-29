import mongoose from 'mongoose';
import { z } from 'zod';
import { Analysis } from '../../database/models/Analysis.js';
import { BehaviorBaseline } from '../../database/models/BehaviorBaseline.js';
import { Endpoint } from '../../database/models/Endpoint.js';
import { GitHubInstallation } from '../../database/models/GitHubInstallation.js';
import { Regression } from '../../database/models/Regression.js';
import { Repository } from '../../database/models/Repository.js';
import { HttpError } from '../../shared/HttpError.js';
import { compareResponses, schemaOf } from './behavior.js';

const snapshotSchema = z.object({ commitSha: z.string().regex(/^[a-f\d]{40}$/i), statusCode: z.number().int().min(100).max(599), body: z.unknown().optional() });
const createSchema = z.object({ endpointId: z.string().regex(/^[a-f\d]{24}$/i), ...snapshotSchema.shape });
const compareSchema = snapshotSchema;
const MAX_BODY_BYTES = 64 * 1024;

function bodyBytes(value) { return Buffer.byteLength(JSON.stringify(value ?? null), 'utf8'); }
function shapeBaseline(item) {
  return { id: String(item._id), endpointId: String(item.endpointId), method: item.method, path: item.path, status: item.status, activeVersion: item.activeVersion, versions: item.versions.map((v) => ({ version: v.version, commitSha: v.commitSha, statusCode: v.statusCode, body: v.responseBody, approvedAt: v.approvedAt })) };
}
function shapeRegression(item) {
  return { id: String(item._id), baselineId: String(item.baselineId), baselineVersion: item.baselineVersion, endpointId: String(item.endpointId), method: item.method, path: item.path, commitSha: item.commitSha, classification: item.classification, differences: item.differences, observedStatusCode: item.observedStatusCode, createdAt: item.createdAt };
}

async function ownedRepository(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'REPOSITORY_NOT_FOUND', 'The connected repository was not found.');
  const repository = await Repository.findOne({ _id: req.params.id, ownerUserId: req.session.userId, status: 'connected' }).lean();
  if (!repository) throw new HttpError(404, 'REPOSITORY_NOT_FOUND', 'The connected repository was not found.');
  const installation = await GitHubInstallation.findOne({ installationId: repository.installationId, ownerUserId: req.session.userId, status: 'active' }).lean();
  if (!installation) throw new HttpError(404, 'INSTALLATION_NOT_FOUND', 'The GitHub App installation is no longer active.');
  return repository;
}
function checkSnapshotSize(snapshot) {
  if (bodyBytes(snapshot.body) > MAX_BODY_BYTES) throw new HttpError(413, 'RESPONSE_SNAPSHOT_TOO_LARGE', 'Response snapshots must be 64 KB or smaller.');
}
function requireBaselineId(value) {
  if (!mongoose.isValidObjectId(value)) throw new HttpError(404, 'BASELINE_NOT_FOUND', 'The response baseline was not found.');
  return value;
}
export async function listBaselines(req, res) {
  const repository = await ownedRepository(req);
  const latestAnalysis = await Analysis.findOne({ repositoryId: repository._id, ownerUserId: req.session.userId, status: { $in: ['completed', 'partial'] } }).sort({ createdAt: -1 }).lean();
  const [baselines, regressions, endpoints] = await Promise.all([
    BehaviorBaseline.find({ repositoryId: repository._id, ownerUserId: req.session.userId }).sort({ method: 1, path: 1 }).lean(),
    Regression.find({ repositoryId: repository._id, ownerUserId: req.session.userId }).sort({ createdAt: -1 }).limit(100).lean(),
    latestAnalysis ? Endpoint.find({ analysisId: latestAnalysis._id, ownerUserId: req.session.userId }).sort({ method: 1, path: 1 }).lean() : [],
  ]);
  return res.json({ data: { baselines: baselines.map(shapeBaseline), regressions: regressions.map(shapeRegression), endpoints: endpoints.map((e) => ({ id: String(e._id), method: e.method, path: e.path, confidence: e.confidence })), analysisCommitSha: latestAnalysis?.commitSha || null } });
}

export async function createBaseline(req, res) {
  const repository = await ownedRepository(req);
  const input = createSchema.parse(req.body); checkSnapshotSize(input);
  const endpoint = await Endpoint.findOne({ _id: input.endpointId, repositoryId: repository._id, ownerUserId: req.session.userId }).lean();
  if (!endpoint || endpoint.confidence === 'low' || endpoint.path === '(dynamic)') throw new HttpError(400, 'ENDPOINT_NOT_BASELINEABLE', 'Choose a statically identified endpoint with at least medium confidence.');
  const analysis = await Analysis.findOne({ _id: endpoint.analysisId, repositoryId: repository._id, ownerUserId: req.session.userId, commitSha: input.commitSha, status: { $in: ['completed', 'partial'] } }).lean();
  if (!analysis) throw new HttpError(400, 'BASELINE_COMMIT_MISMATCH', 'The snapshot commit must match the endpoint analysis commit.');
  const snapshot = { version: 1, commitSha: input.commitSha, statusCode: input.statusCode, responseBody: input.body ?? null, schema: schemaOf(input.body ?? null) };
  try {
    const baseline = await BehaviorBaseline.create({ repositoryId: repository._id, ownerUserId: req.session.userId, endpointId: endpoint._id, method: endpoint.method, path: endpoint.path, status: 'draft', versions: [snapshot] });
    return res.status(201).json({ data: { baseline: shapeBaseline(baseline.toObject()) } });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'BASELINE_EXISTS', 'A baseline already exists for this endpoint. Add a new version to it.');
    throw error;
  }
}

export async function addBaselineVersion(req, res) {
  const repository = await ownedRepository(req);
  const input = snapshotSchema.parse(req.body); checkSnapshotSize(input);
  const baseline = await BehaviorBaseline.findOne({ _id: requireBaselineId(req.params.baselineId), repositoryId: repository._id, ownerUserId: req.session.userId });
  if (!baseline) throw new HttpError(404, 'BASELINE_NOT_FOUND', 'The response baseline was not found.');
  const analysis = await Analysis.findOne({ repositoryId: repository._id, ownerUserId: req.session.userId, commitSha: input.commitSha, status: { $in: ['completed', 'partial'] } }).lean();
  if (!analysis) throw new HttpError(400, 'BASELINE_COMMIT_MISMATCH', 'The snapshot commit must have a saved repository analysis.');
  const endpoint = await Endpoint.findOne({ analysisId: analysis._id, repositoryId: repository._id, ownerUserId: req.session.userId, method: baseline.method, path: baseline.path, confidence: { $in: ['high', 'medium'] } }).lean();
  if (!endpoint) throw new HttpError(400, 'ENDPOINT_NOT_FOUND', 'This endpoint was not identified in the selected commit analysis.');
  const version = { version: (baseline.versions.at(-1)?.version || 0) + 1, commitSha: input.commitSha, statusCode: input.statusCode, responseBody: input.body ?? null, schema: schemaOf(input.body ?? null) };
  baseline.versions.push(version); baseline.status = 'draft'; await baseline.save();
  return res.status(201).json({ data: { baseline: shapeBaseline(baseline.toObject()) } });
}

export async function approveBaseline(req, res) {
  const repository = await ownedRepository(req);
  const baseline = await BehaviorBaseline.findOne({ _id: requireBaselineId(req.params.baselineId), repositoryId: repository._id, ownerUserId: req.session.userId });
  if (!baseline) throw new HttpError(404, 'BASELINE_NOT_FOUND', 'The response baseline was not found.');
  const version = baseline.versions.at(-1);
  if (!version) throw new HttpError(409, 'BASELINE_VERSION_MISSING', 'Add an observed response before approving a baseline.');
  version.approvedAt = new Date(); version.approvedBy = req.session.userId;
  baseline.activeVersion = version.version; baseline.status = 'approved'; await baseline.save();
  return res.json({ data: { baseline: shapeBaseline(baseline.toObject()) } });
}

export async function compareBaseline(req, res) {
  const repository = await ownedRepository(req);
  const input = compareSchema.parse(req.body); checkSnapshotSize(input);
  const baseline = await BehaviorBaseline.findOne({ _id: requireBaselineId(req.params.baselineId), repositoryId: repository._id, ownerUserId: req.session.userId, activeVersion: { $ne: null } });
  if (!baseline) throw new HttpError(404, 'APPROVED_BASELINE_NOT_FOUND', 'An approved response baseline was not found.');
  const version = baseline.versions.find((candidate) => candidate.version === baseline.activeVersion);
  if (!version) throw new HttpError(409, 'BASELINE_VERSION_MISSING', 'The approved baseline version is unavailable.');
  const analysis = await Analysis.findOne({ repositoryId: repository._id, ownerUserId: req.session.userId, commitSha: input.commitSha, status: { $in: ['completed', 'partial'] } }).lean();
  if (!analysis) throw new HttpError(400, 'ANALYSIS_COMMIT_REQUIRED', 'Analyze the observed commit before comparing behavior.');
  const endpoint = await Endpoint.findOne({ analysisId: analysis._id, repositoryId: repository._id, ownerUserId: req.session.userId, method: baseline.method, path: baseline.path, confidence: { $in: ['high', 'medium'] } }).lean();
  if (!endpoint) throw new HttpError(400, 'ENDPOINT_NOT_FOUND', 'This endpoint was not identified in the observed commit analysis.');
  const differences = compareResponses(version, { statusCode: input.statusCode, body: input.body ?? null });
  const report = await Regression.create({ repositoryId: repository._id, ownerUserId: req.session.userId, baselineId: baseline._id, baselineVersion: version.version, endpointId: endpoint._id, method: baseline.method, path: baseline.path, commitSha: input.commitSha, classification: differences.length ? 'behavior_changed' : 'unchanged', differences, observedStatusCode: input.statusCode, observedBody: input.body ?? null });
  return res.status(201).json({ data: { regression: shapeRegression(report.toObject()) } });
}
