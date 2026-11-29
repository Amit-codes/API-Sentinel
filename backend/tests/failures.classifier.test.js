import { classifyFailureSteps } from '../src/modules/execution/failureClassifier.js';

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
});
