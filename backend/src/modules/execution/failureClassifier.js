export function classifyFailureSteps(stepNames, conclusion) {
  const text = stepNames.join(' ').toLowerCase();
  if (/install dependencies|npm ci|npm install/.test(text)) return { type: 'dependency_setup', label: 'Dependency installation failed' };
  if (/checkout|set up node|setup node/.test(text)) return { type: 'runner_setup', label: 'Runner setup failed' };
  if (/run full (jest|vitest) suite|report assertion failures/.test(text)) return { type: 'test_suite', label: 'Test suite failed' };
  if (conclusion === 'failure') return { type: 'workflow', label: 'Workflow failed; inspect Actions logs' };
  return { type: 'unknown', label: 'Failure cause unavailable' };
}

export function classifyExecutionFailure({ workflowRunId, failedSteps = [], conclusion }) {
  if (!workflowRunId) return { type: 'workflow', label: 'Workflow failed; inspect Actions logs' };
  return classifyFailureSteps(failedSteps, conclusion);
}
