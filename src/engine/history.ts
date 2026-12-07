export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  maxEntries: number;
}

export function createHistory<T>(initial: T, maxEntries = 50): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
    maxEntries,
  };
}

export function pushHistory<T>(
  history: HistoryState<T>,
  next: T,
  serialize: (item: T) => string = JSON.stringify,
): HistoryState<T> {
  if (serialize(history.present) === serialize(next)) {
    return history;
  }
  const nextPast = [...history.past, history.present];
  if (nextPast.length > history.maxEntries) {
    nextPast.shift();
  }
  return {
    ...history,
    past: nextPast,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  const nextPast = history.past.slice(0, -1);
  return {
    ...history,
    past: nextPast,
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  const nextFuture = history.future.slice(1);
  return {
    ...history,
    past: [...history.past, history.present],
    present: next,
    future: nextFuture,
  };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}
