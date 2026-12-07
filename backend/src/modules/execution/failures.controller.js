import mongoose from 'mongoose';
import { ExecutionRun } from '../../database/models/ExecutionRun.js';
import { GitHubInstallation } from '../../database/models/GitHubInstallation.js';
import { Repository } from '../../database/models/Repository.js';
import { HttpError } from '../../shared/HttpError.js';
import { getSentinelWorkflowFailures } from '../github/githubApp.service.js';
import { classifyExecutionFailure } from './failureClassifier.js';

async function withConcurrency(items, limit, operation) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await operation(items[index]);
    }
  }));
  return results;
}

export async function listFailureGroups(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'REPOSITORY_NOT_FOUND', 'The connected repository was not found.');
  const repository = await Repository.findOne({ _id: req.params.id, ownerUserId: req.session.userId, status: 'connected' }).lean();
  if (!repository) throw new HttpError(404, 'REPOSITORY_NOT_FOUND', 'The connected repository was not found.');
  const installation = await GitHubInstallation.findOne({ installationId: repository.installationId, ownerUserId: req.session.userId, status: 'active' }).lean();
  if (!installation) throw new HttpError(404, 'INSTALLATION_NOT_FOUND', 'The GitHub App installation is no longer active.');
  const runs = await ExecutionRun.find({ repositoryId: repository._id, ownerUserId: req.session.userId, status: { $in: ['failed', 'dispatch_failed'] } }).sort({ completedAt: -1, createdAt: -1 }).limit(50).lean();
  const resolved = await withConcurrency(runs, 5, async (run) => {
    if (!run.workflowRunId) return { run, jobs: [], group: classifyExecutionFailure({ workflowRunId: run.workflowRunId, conclusion: run.conclusion }) };
    try {
      const jobs = await getSentinelWorkflowFailures(repository.installationId, repository.ownerLogin, repository.name, run.workflowRunId);
      const failedSteps = jobs.flatMap((job) => job.steps);
      return { run, jobs, failedSteps, group: classifyExecutionFailure({ workflowRunId: run.workflowRunId, failedSteps, conclusion: run.conclusion }) };
    } catch {
      return { run, jobs: [], group: { type: 'unavailable', label: 'Workflow details unavailable' } };
    }
  });
  const groups = new Map();
  for (const item of resolved) {
    const key = item.group.type;
    const group = groups.get(key) || { id: key, ...item.group, count: 0, runs: [] };
    group.count += 1;
    group.runs.push({ id: String(item.run._id), commitSha: item.run.commitSha, commitRef: item.run.commitRef, testFramework: item.run.testFramework, createdAt: item.run.createdAt, workflowUrl: item.run.workflowUrl, failedSteps: item.failedSteps || [] });
    groups.set(key, group);
  }
  return res.json({ data: { groups: [...groups.values()].sort((a, b) => b.count - a.count), analyzedRunCount: runs.length, evidence: 'GitHub Actions job and step conclusions; no test output or repository artifacts are stored.' } });
}
