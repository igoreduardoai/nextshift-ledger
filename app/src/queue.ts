import { polishAllowListedText } from "@spike/route-handover";
import type { HandoverFields, HandoverResult, HybridCaller, RoutingPolicy } from "@spike/types";

const STORE = "handovers";

export interface QueuedHandover {
  id: string;
  createdAt: string;
  fields: HandoverFields;
  imageStayed: string;
  photoHeadline: string;
  status: "pending_text_polish" | "synced";
  polishedSentence: string;
  syncHeadline: string;
}

export interface HandoverQueue {
  save(record: QueuedHandover): Promise<void>;
  list(): Promise<QueuedHandover[]>;
}

export function buildQueuedHandover(result: HandoverResult, now = new Date()): QueuedHandover {
  const photo = result.ledger.find((row) => row.step === "photo");
  return sanitizeQueuedHandover({
    id: crypto.randomUUID(),
    createdAt: now.toISOString(),
    fields: result.fields,
    imageStayed: result.imageStayed,
    photoHeadline: photo?.headline ?? "",
    status: "pending_text_polish",
    polishedSentence: "",
    syncHeadline: "",
  });
}

/** Copies the text record field by field so an image property cannot be stored. */
export function sanitizeQueuedHandover(input: QueuedHandover): QueuedHandover {
  return {
    id: input.id,
    createdAt: input.createdAt,
    fields: {
      equipment_id: input.fields.equipment_id,
      reading: input.fields.reading,
      action: input.fields.action,
      raw_observation: input.fields.raw_observation,
    },
    imageStayed: input.imageStayed,
    photoHeadline: input.photoHeadline,
    status: input.status,
    polishedSentence: input.polishedSentence,
    syncHeadline: input.syncHeadline,
  };
}

function openDb(factory: IDBFactory, dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(dbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

function putRecord(db: IDBDatabase, record: QueuedHandover): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
    tx.objectStore(STORE).put(record);
  });
}

function getAll(db: IDBDatabase): Promise<QueuedHandover[]> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as QueuedHandover[]);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"));
  });
}

export function createIdbQueue(factory: IDBFactory, dbName: string): HandoverQueue {
  let opening: Promise<IDBDatabase> | null = null;
  const db = () => {
    opening ??= openDb(factory, dbName);
    return opening;
  };
  return {
    async save(record) {
      await putRecord(await db(), sanitizeQueuedHandover(record));
    },
    async list() {
      const rows = await getAll(await db());
      return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
  };
}

export async function syncQueuedText(
  queue: HandoverQueue,
  input: { online: boolean; appCheckAllowsCloud: boolean; policy: RoutingPolicy },
  inCloud: HybridCaller,
): Promise<QueuedHandover[]> {
  const rows = await queue.list();
  for (const row of rows) {
    if (row.status !== "pending_text_polish") continue;
    const polished = await polishAllowListedText(row.fields, input, inCloud);
    const next: QueuedHandover = {
      ...sanitizeQueuedHandover(row),
      syncHeadline: polished.row.headline,
      polishedSentence: polished.polishedSentence,
      status: polished.row.cloudModelCalled && polished.polishedSentence ? "synced" : "pending_text_polish",
    };
    await queue.save(next);
  }
  return queue.list();
}

export function pendingCount(rows: QueuedHandover[]): number {
  return rows.filter((row) => row.status === "pending_text_polish").length;
}
