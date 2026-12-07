import { classifyExecutionFailure, classifyFailureSteps } from '../src/modules/execution/failureClassifier.js';

describe('failure step classification', () => {
  it('classifies dependency and runner setup failures from matching failed steps', () => {
    expect(classifyFailureSteps(['Install dependencies'], 'failure').type).toBe('dependency_setup');
    expect(classifyFailureSteps(['Set up Node.js'], 'failure').type).toBe('runner_setup');
  });

  it('labels a failed test step as a suite failure without claiming regression or root cause', () => {
    expect(classifyFailureSteps(['Run full Jest suite'], 'failure')).toEqual({ type: 'test_suite', label: 'Test suite failed' });
  });

  it('falls back to generic workflow failure when step evidence is missing', () => {
    expect(classifyFailureSteps([], 'failure').type).toBe('workflow');
    expect(classifyFailureSteps([], null).type).toBe('unknown');
  });

  it('reports dispatch failures without a workflow run ID as generic workflow failures', () => {
    expect(classifyExecutionFailure({ workflowRunId: null, conclusion: null })).toEqual({
      type: 'workflow',
      label: 'Workflow failed; inspect Actions logs',
    });
  });

  it('uses failed step metadata when a workflow run ID is available', () => {
    expect(classifyExecutionFailure({ workflowRunId: '123', failedSteps: ['Run full Vitest suite'], conclusion: 'failure' })).toEqual({
      type: 'test_suite',
      label: 'Test suite failed',
    });
  });
});
