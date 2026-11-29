import { Router } from 'express';
import { requireAuthentication } from '../../middleware/authenticate.js';
import { requireCsrf } from '../../middleware/csrf.js';
import { getWorkspaceSettings, markAllNotificationsRead, markNotificationRead, updateWorkspaceSettings } from './settings.controller.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuthentication);
settingsRouter.get('/', getWorkspaceSettings);
settingsRouter.patch('/', requireCsrf, updateWorkspaceSettings);
settingsRouter.patch('/notifications/:notificationId/read', requireCsrf, markNotificationRead);
settingsRouter.post('/notifications/read-all', requireCsrf, markAllNotificationsRead);
