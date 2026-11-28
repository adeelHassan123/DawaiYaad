import { useEffect, useRef, useState } from 'react';

import {
  addItem,
  deleteItem,
  updateItem,
  type ItemPatch,
} from '@/services/prescriptions';
import type { PrescriptionItem } from '@/types/models';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const SAVE_DELAY_MS = 700;

// Keeps an editable copy of the items and writes each card's changes after a short pause.
export function useItemsEditor(prescriptionId: string, initialItems: PrescriptionItem[]) {
  const [items, setItems] = useState(initialItems);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const pending = useRef(new Map<string, ItemPatch>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inFlight = useRef(0);
  const failed = useRef(false);

  const begin = () => {
    inFlight.current += 1;
    setSaveState('saving');
  };
  const end = (ok: boolean) => {
    inFlight.current -= 1;
    if (!ok) failed.current = true;
    if (inFlight.current === 0) setSaveState(failed.current ? 'error' : 'saved');
  };

  const flushItem = async (id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    const patch = pending.current.get(id);
    if (!patch) return;
    pending.current.delete(id);
    begin();
    try {
      await updateItem(id, patch);
      end(true);
    } catch {
      // Restore the unsaved patch (preserving any newer edits) so the next flush retries it.
      pending.current.set(id, { ...patch, ...pending.current.get(id) });
      end(false);
    }
  };

  const flushAll = async () => {
    failed.current = false;
    await Promise.all([...pending.current.keys()].map((id) => flushItem(id)));
    return !failed.current;
  };

  const change = (id: string, patch: ItemPatch) => {
    failed.current = false;
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    pending.current.set(id, { ...pending.current.get(id), ...patch });
    const existing = timers.current.get(id);
    if (existing) clearTimeout(existing);
    timers.current.set(
      id,
      setTimeout(() => void flushItem(id), SAVE_DELAY_MS),
    );
  };

  const add = async (fields?: ItemPatch) => {
    begin();
    try {
      const row = await addItem(prescriptionId, fields);
      setItems((current) => [...current, row]);
      end(true);
      return row;
    } catch (error) {
      end(false);
      throw error;
    }
  };

  const remove = async (id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    pending.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
    begin();
    try {
      await deleteItem(id);
      end(true);
    } catch (error) {
      end(false);
      throw error;
    }
  };

  // Don't lose edits typed just before leaving the screen.
  useEffect(() => {
    const pendingMap = pending.current;
    const timerMap = timers.current;
    return () => {
      for (const timer of timerMap.values()) clearTimeout(timer);
      for (const [id, patch] of pendingMap) void updateItem(id, patch).catch(() => undefined);
    };
  }, []);

  return { items, saveState, change, add, remove, flushAll };
}
