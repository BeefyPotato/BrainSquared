import test from 'node:test';
import assert from 'node:assert/strict';
import type { KGEdge, KGNode } from './types';
import {
  beginConversationTurn,
  buildLocalTaskResult,
  failConversationTurn,
  getRevealWordCount,
  resolveConversationTurn,
} from './conversation';

const nodes: KGNode[] = [
  {
    id: 'customer-handoff', type: 'workflow', label: 'Customer handoff workflow',
    content: 'Handoff a new customer from sales.', context: 'Keeps onboarding clear.',
    status: 'approved', author: null, source: null, team: 'Customer',
  },
  {
    id: 'customer-standard', type: 'standard', label: 'Customer response standard',
    content: 'Respond within one working day.', context: 'Protects client trust.',
    status: 'approved', author: null, source: null, team: 'Customer',
  },
  {
    id: 'marketing-brief', type: 'prompt', label: 'Marketing handoff brief',
    content: 'Prepare campaign details for the next owner.', context: 'A reusable brief.',
    status: 'approved', author: null, source: null, team: 'Marketing',
  },
  {
    id: 'sales-playbook', type: 'lesson', label: 'Sales discovery playbook',
    content: 'Qualify the opportunity.', context: 'Used by account teams.',
    status: 'approved', author: null, source: null, team: 'Sales',
  },
  {
    id: 'pending-note', type: 'workflow', label: 'Customer handoff draft',
    content: 'An unreviewed handoff experiment.', context: '',
    status: 'pending', author: null, source: null, team: 'Customer',
  },
  {
    id: 'customer-person', type: 'person', label: 'Customer handoff owner',
    content: '', context: '', status: 'approved', author: null, source: null, team: 'Customer',
  },
];

const graph: { nodes: KGNode[]; edges: KGEdge[] } = { nodes, edges: [] };

test('local answers rank matching approved knowledge and return at most three sources', () => {
  const result = buildLocalTaskResult('customer handoff', graph);
  assert.deepEqual(result.nodeIds, ['customer-handoff', 'customer-standard', 'marketing-brief']);
  assert.equal(result.nodeIds.includes('pending-note'), false);
  assert.equal(result.nodeIds.includes('customer-person'), false);
  assert.equal(result.nodeIds.length <= 3, true);
});

test('starting and resolving a turn preserves the transcript contract', () => {
  const started = beginConversationTurn([], 'turn-1', '  What should I reuse?  ');
  assert.deepEqual(started, [
    {
      id: 'turn-1:user', role: 'user', state: 'ready',
      text: 'What should I reuse?', nodeIds: [],
    },
    {
      id: 'turn-1:assistant', role: 'assistant', state: 'thinking',
      text: 'Looking through company memory.', nodeIds: [], question: 'What should I reuse?',
    },
  ]);

  const answered = resolveConversationTurn(started, 'turn-1', {
    answer: 'Reuse the approved workflow.', nodeIds: ['workflow-1'],
  });
  assert.equal(answered[1].state, 'ready');
  assert.equal(answered[1].text, 'Reuse the approved workflow.');
  assert.deepEqual(answered[1].nodeIds, ['workflow-1']);
  assert.equal(started[1].state, 'thinking');
});

test('a failed answer remains retryable and later turns preserve earlier entries', () => {
  const firstTurn = beginConversationTurn([], 'turn-1', 'What should I reuse?');
  const failed = failConversationTurn(firstTurn, 'turn-1');
  assert.equal(failed[1].state, 'error');
  assert.equal(failed[1].question, 'What should I reuse?');
  assert.equal(failed[1].text, "I couldn't finish that answer. Your company memory is still here.");

  const secondTurn = beginConversationTurn(failed, 'turn-2', 'What else is connected?');
  assert.deepEqual(secondTurn.slice(0, 2), failed);
  assert.deepEqual(secondTurn.at(-1), {
    id: 'turn-2:assistant', role: 'assistant', state: 'thinking',
    text: 'Looking through company memory.', nodeIds: [], question: 'What else is connected?',
  });
});

test('answer reveal timing is bounded and reduced-motion users receive all words', () => {
  assert.equal(getRevealWordCount(12, 0, false), 0);
  assert.equal(getRevealWordCount(12, 450, false), 6);
  assert.equal(getRevealWordCount(12, 900, false), 12);
  assert.equal(getRevealWordCount(12, 2_000, false), 12);
  assert.equal(getRevealWordCount(12, 20, true), 12);
  assert.equal(getRevealWordCount(0, 300, false), 0);
});
