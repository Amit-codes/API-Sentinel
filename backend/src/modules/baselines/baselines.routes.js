import { Router } from 'express';
import { requireAuthentication } from '../../middleware/authenticate.js';
import { requireCsrf } from '../../middleware/csrf.js';
import { requireGitHubApp } from '../../middleware/requireGitHubApp.js';
import { addBaselineVersion, approveBaseline, compareBaseline, createBaseline, listBaselines } from './baselines.controller.js';

export const baselineRouter = Router({ mergeParams: true });
baselineRouter.use(requireAuthentication, requireGitHubApp);
baselineRouter.get('/', listBaselines);
baselineRouter.post('/', requireCsrf, createBaseline);
baselineRouter.post('/:baselineId/versions', requireCsrf, addBaselineVersion);
baselineRouter.post('/:baselineId/approve', requireCsrf, approveBaseline);
baselineRouter.post('/:baselineId/compare', requireCsrf, compareBaseline);
