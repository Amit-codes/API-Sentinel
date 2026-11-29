import mongoose from 'mongoose';
import { z } from 'zod';
import { UserNotification } from '../../database/models/UserNotification.js';
import { WorkspaceSettings } from '../../database/models/WorkspaceSettings.js';
import { HttpError } from '../../shared/HttpError.js';
import { getMonthlyUsage, getOrCreateWorkspaceSettings, listUserNotifications } from './settings.service.js';

const patchSchema = z.object({
  executionEnabled: z.boolean().optional(),
  monthlyTestRunLimit: z.number().int().min(1).max(1000).optional(),
  notifications: z.object({
    runSucceeded: z.boolean().optional(),
    runFailed: z.boolean().optional(),
  }).strict().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one setting to update.');

function shapeSettings(settings) {
  return {
    executionEnabled: settings.executionEnabled,
    monthlyTestRunLimit: settings.monthlyTestRunLimit,
    notifications: {
      runSucceeded: settings.notifications?.runSucceeded ?? false,
      runFailed: settings.notifications?.runFailed ?? true,
    },
  };
}

function shapeNotification(item) {
  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    message: item.message,
    repositoryId: String(item.repositoryId),
    repositoryName: item.repositoryName,
    runId: String(item.runId),
    commitSha: item.commitSha,
    workflowUrl: item.workflowUrl,
    readAt: item.readAt,
    createdAt: item.createdAt,
  };
}

export async function getWorkspaceSettings(req, res) {
  const ownerUserId = req.session.userId;
  const [settings, usage, notifications] = await Promise.all([
    getOrCreateWorkspaceSettings(ownerUserId),
    getMonthlyUsage(ownerUserId),
    listUserNotifications(ownerUserId),
  ]);
  const unreadCount = await UserNotification.countDocuments({ ownerUserId, readAt: null });
  const limit = settings.monthlyTestRunLimit;
  return res.json({ data: {
    settings: shapeSettings(settings),
    usage: { month: usage.monthKey, testRunRequests: usage.testRunRequests, limit, remaining: Math.max(0, limit - usage.testRunRequests), resetAt: usage.resetAt },
    notifications: notifications.map(shapeNotification),
    unreadCount,
  } });
}

export async function updateWorkspaceSettings(req, res) {
  const input = patchSchema.parse(req.body);
  const update = {};
  if (input.executionEnabled !== undefined) update.executionEnabled = input.executionEnabled;
  if (input.monthlyTestRunLimit !== undefined) update.monthlyTestRunLimit = input.monthlyTestRunLimit;
  if (input.notifications?.runSucceeded !== undefined) update['notifications.runSucceeded'] = input.notifications.runSucceeded;
  if (input.notifications?.runFailed !== undefined) update['notifications.runFailed'] = input.notifications.runFailed;
  const settings = await WorkspaceSettings.findOneAndUpdate(
    { ownerUserId: req.session.userId },
    { $set: update, $setOnInsert: { ownerUserId: req.session.userId } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  return res.json({ data: { settings: shapeSettings(settings) } });
}

export async function markNotificationRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.notificationId)) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'The notification was not found.');
  const notification = await UserNotification.findOneAndUpdate(
    { _id: req.params.notificationId, ownerUserId: req.session.userId },
    { $set: { readAt: new Date() } },
    { new: true },
  ).lean();
  if (!notification) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'The notification was not found.');
  return res.json({ data: { notification: shapeNotification(notification) } });
}

export async function markAllNotificationsRead(req, res) {
  await UserNotification.updateMany({ ownerUserId: req.session.userId, readAt: null }, { $set: { readAt: new Date() } });
  return res.status(204).end();
}
