import { MAX_QUEUE } from "./eligibility";

/** The call queue is one ordered list of applicant ids. Checking adds to the end; unchecking removes. */
export const toggle = (queue: number[], id: number, cap = MAX_QUEUE) =>
  queue.includes(id) ? queue.filter((q) => q !== id) : queue.length >= cap ? queue : [...queue, id];

/** Adds the given ids in order, skipping ones already queued, up to the cap. */
export const addAll = (queue: number[], ids: number[], cap = MAX_QUEUE) => {
  const next = [...queue];
  for (const id of ids) if (!next.includes(id) && next.length < cap) next.push(id);
  return next;
};

export const remove = (queue: number[], id: number) => queue.filter((q) => q !== id);

export function move(queue: number[], id: number, direction: -1 | 1) {
  const from = queue.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= queue.length) return queue;
  const next = [...queue];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
