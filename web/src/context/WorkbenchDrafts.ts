import { useState, useSyncExternalStore } from "react";
import type { WorkAttachment } from "../api/workbench";
import type { ResultRef } from "../api/results";

export interface WorkbenchDraft {
  input: string;
  projectId?: number;
  assessmentRoundId?: number;
  attachments: WorkAttachment[];
  resultContext?: ResultRef;
  resultTitle?: string;
  resultTurn?: string;
  conversationId?: number;
  creating?: Promise<number>;
  pending?: { fingerprint: string; id: string };
  posting?: boolean;
  uploading?: boolean;
}
const drafts = new Map<string, WorkbenchDraft>();
const empty: WorkbenchDraft = { input: "", attachments: [] };
let generation = 0;
export const draftGeneration = () => generation;
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export function useWorkbenchDraft(key: string, initial: WorkbenchDraft) {
  useState(() => {
    if (!drafts.has(key)) drafts.set(key, initial);
    return key;
  });
  const value = useSyncExternalStore(subscribe, () => drafts.get(key) || empty);
  const patch = (
    next:
      | Partial<WorkbenchDraft>
      | ((draft: WorkbenchDraft) => Partial<WorkbenchDraft>),
  ) => {
    // A reset removes the entry so an in-flight request cannot restore private data.
    const current = drafts.get(key);
    if (!current) return;
    drafts.set(key, {
      ...current,
      ...(typeof next === "function" ? next(current) : next),
    });
    publish();
  };
  return [value, patch] as const;
}
export function clearWorkbenchDraft(key: string) {
  drafts.delete(key);
  publish();
}
export function resetWorkbenchDrafts() {
  generation++;
  drafts.clear();
  publish();
}
window.addEventListener("workbench:reset", resetWorkbenchDrafts);
window.addEventListener("workbench:authenticated", resetWorkbenchDrafts);
