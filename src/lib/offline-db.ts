// File d'attente hors-ligne du POS (IndexedDB, navigateur uniquement).
// Les ventes cash effectuées sans connexion y sont mises en file, puis
// synchronisées par la caisse dès le retour d'internet (action explicite
// dans l'interface, jamais de fausse synchronisation silencieuse).

export interface QueuedSale {
  id: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

const DB_NAME = "business-os-pos";
const STORE = "pos-queue";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB n'est pas disponible sur cet appareil."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ouverture IndexedDB impossible."));
  });
}

export async function queueOfflineSale(payload: Record<string, unknown>): Promise<QueuedSale> {
  const sale: QueuedSale = {
    id: `queued-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    createdAt: new Date().toISOString(),
    payload,
  };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(sale);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Mise en file impossible."));
  });
  db.close();
  return sale;
}

export async function getQueuedSales(): Promise<QueuedSale[]> {
  const db = await openDb();
  const sales = await new Promise<QueuedSale[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve((req.result as QueuedSale[]).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
    req.onerror = () => reject(req.error ?? new Error("Lecture de la file impossible."));
  });
  db.close();
  return sales;
}

export async function removeQueuedSale(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Suppression de la file impossible."));
  });
  db.close();
}

export async function countQueuedSales(): Promise<number> {
  try {
    return (await getQueuedSales()).length;
  } catch {
    return 0;
  }
}
