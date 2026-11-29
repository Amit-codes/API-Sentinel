import { ExecutionRun } from '../../database/models/ExecutionRun.js';
import { MonthlyUsage } from '../../database/models/MonthlyUsage.js';
import { UserNotification } from '../../database/models/UserNotification.js';
import { WorkspaceSettings } from '../../database/models/WorkspaceSettings.js';
import { logger } from '../../config/logger.js';
import { HttpError } from '../../shared/HttpError.js';

export async function getOrCreateWorkspaceSettings(ownerUserId) {
  try {
    return await WorkspaceSettings.findOneAndUpdate(
      { ownerUserId },
      { $setOnInsert: { ownerUserId } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return WorkspaceSettings.findOne({ ownerUserId }).lean();
  }
}

function currentUtcMonth(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { monthKey: start.toISOString().slice(0, 7), start, next };
}

export async function getMonthlyUsage(ownerUserId, now = new Date()) {
  const { monthKey, start, next } = currentUtcMonth(now);
  let usage = await MonthlyUsage.findOne({ ownerUserId, monthKey }).lean();
  if (!usage) {
    const existingRunRequests = await ExecutionRun.countDocuments({ ownerUserId, createdAt: { $gte: start, $lt: next } });
    try {
      await MonthlyUsage.updateOne(
        { ownerUserId, monthKey },
        { $setOnInsert: { ownerUserId, monthKey, testRunRequests: existingRunRequests } },
        { upsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    usage = await MonthlyUsage.findOne({ ownerUserId, monthKey }).lean();
  }
  return { monthKey, resetAt: next, testRunRequests: usage?.testRunRequests || 0 };
}

export async function reserveMonthlyTestRun(ownerUserId, limit) {
  const usage = await getMonthlyUsage(ownerUserId);
  const reserved = await MonthlyUsage.findOneAndUpdate(
    { ownerUserId, monthKey: usage.monthKey, testRunRequests: { $lt: limit } },
    { $inc: { testRunRequests: 1 } },
    { new: true },
  ).lean();
  if (!reserved) throw new HttpError(429, 'MONTHLY_TEST_RUN_LIMIT_REACHED', `The monthly test-run limit of ${limit} has been reached. You can change the limit in Settings or try again next month.`);
  return { ...usage, testRunRequests: reserved.testRunRequests };
}

export async function releaseMonthlyTestRun(ownerUserId, monthKey) {
  await MonthlyUsage.updateOne(
    { ownerUserId, monthKey, testRunRequests: { $gt: 0 } },
    { $inc: { testRunRequests: -1 } },
  );
}

export async function listUserNotifications(ownerUserId, limit = 20) {
  return UserNotification.find({ ownerUserId }).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function createRunNotification(run, repository, finalStatus) {
  const type = finalStatus === 'completed' ? 'run_succeeded' : ['failed', 'dispatch_failed'].includes(finalStatus) ? 'run_failed' : null;
  if (!type) return;
  try {
    const settings = await getOrCreateWorkspaceSettings(run.ownerUserId);
    const enabled = type === 'run_succeeded' ? settings.notifications?.runSucceeded : settings.notifications?.runFailed;
    if (!enabled) return;
    const dispatched = finalStatus !== 'dispatch_failed';
    await UserNotification.updateOne(
      { ownerUserId: run.ownerUserId, runId: run._id, type },
      { $setOnInsert: {
        ownerUserId: run.ownerUserId,
        runId: run._id,
        repositoryId: repository._id,
        repositoryName: repository.fullName,
        type,
        title: type === 'run_succeeded' ? 'Test run completed successfully' : dispatched ? 'Test run failed' : 'Test run could not be started',
        message: `${repository.fullName} · ${run.commitSha.slice(0, 8)} · ${run.testFramework || 'test'} full suite`,
        commitSha: run.commitSha,
        workflowUrl: run.workflowUrl || null,
        readAt: null,
      } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) logger.warn({ errorCode: error.code || 'NOTIFICATION_WRITE_FAILED' }, 'Unable to save an execution notification');
  }
}
