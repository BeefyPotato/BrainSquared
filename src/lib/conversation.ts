import { ASSET_TYPES, type KGEdge, type KGNode } from './types';

export interface TaskResult {
  answer: string;
  nodeIds: string[];
}

export interface ConversationEntry {
  id: string;
  role: 'user' | 'assistant';
  state: 'thinking' | 'ready' | 'error';
  text: string;
  nodeIds: string[];
  question?: string;
}

type KnowledgeGraph = { nodes: KGNode[]; edges: KGEdge[] };

export function buildLocalTaskResult(question: string, graph: KnowledgeGraph): TaskResult {
  const terms = question.toLocaleLowerCase().split(/\W+/).filter((term) => term.length > 3);
  const assets = graph.nodes.filter(
    (node) => ASSET_TYPES.includes(node.type) && node.status === 'approved',
  );
  const ranked = assets
    .map((node) => ({
      node,
      score: terms.reduce((score, term) => {
        const haystack = `${node.label} ${node.content} ${node.context} ${node.team ?? ''}`.toLocaleLowerCase();
        return score + (haystack.includes(term) ? 1 : 0);
      }, 0),
    }))
    .sort((a, b) => b.score - a.score || a.node.label.localeCompare(b.node.label));
  const selected = ranked.slice(0, 3).map(({ node }) => node.id);

  return {
    answer: selected.length
      ? 'I found a few trusted pieces of company knowledge that can give you a strong starting point. Open their connections to see who created them, why they worked, and what standards they follow.'
      : 'Your company memory is ready to explore. Add more conversations and notes to make future answers richer.',
    nodeIds: selected,
  };
}

export function beginConversationTurn(
  entries: ConversationEntry[],
  turnId: string,
  question: string,
): ConversationEntry[] {
  const clean = question.trim();
  return [
    ...entries,
    {
      id: `${turnId}:user`,
      role: 'user',
      state: 'ready',
      text: clean,
      nodeIds: [],
    },
    {
      id: `${turnId}:assistant`,
      role: 'assistant',
      state: 'thinking',
      text: 'Looking through company memory.',
      nodeIds: [],
      question: clean,
    },
  ];
}

export function resolveConversationTurn(
  entries: ConversationEntry[],
  turnId: string,
  result: TaskResult,
): ConversationEntry[] {
  const targetId = `${turnId}:assistant`;
  return entries.map((entry) => entry.id === targetId
    ? { ...entry, state: 'ready', text: result.answer, nodeIds: result.nodeIds }
    : entry);
}

export function failConversationTurn(
  entries: ConversationEntry[],
  turnId: string,
): ConversationEntry[] {
  const targetId = `${turnId}:assistant`;
  return entries.map((entry) => entry.id === targetId
    ? {
      ...entry,
      state: 'error',
      text: "I couldn't finish that answer. Your company memory is still here.",
      nodeIds: [],
    }
    : entry);
}

export function getRevealWordCount(
  totalWords: number,
  elapsedMs: number,
  reducedMotion: boolean,
): number {
  const safeTotal = Math.max(0, totalWords);
  if (reducedMotion) return safeTotal;
  if (elapsedMs <= 0 || safeTotal === 0) return 0;
  const progress = Math.min(1, Math.max(0, elapsedMs / 900));
  return Math.ceil(safeTotal * progress);
}
