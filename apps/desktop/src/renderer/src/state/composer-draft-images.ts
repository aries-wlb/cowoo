const DB_NAME = 'cowoo.draft-images'
const STORE_NAME = 'drafts'
const DB_VERSION = 1

export interface StoredDraftImage {
  readonly localId: string
  readonly name: string
  readonly mimeType: string
  readonly size: number
  readonly file: Blob
}

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDraftImagesDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.addEventListener('upgradeneeded', () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      })
      request.addEventListener('success', () => resolve(request.result), { once: true })
      request.addEventListener('error', () => resolve(null), { once: true })
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

export async function readStoredDraftImages(draftKey: string): Promise<StoredDraftImage[]> {
  const db = await openDraftImagesDb()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(draftKey)
      req.addEventListener(
        'success',
        () => {
          const value = req.result
          resolve(Array.isArray(value) ? (value as StoredDraftImage[]) : [])
        },
        { once: true }
      )
      req.addEventListener('error', () => resolve([]), { once: true })
    } catch {
      resolve([])
    }
  })
}

export async function writeStoredDraftImages(
  draftKey: string,
  items: readonly StoredDraftImage[]
): Promise<void> {
  const db = await openDraftImagesDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      if (items.length === 0) {
        store.delete(draftKey)
      } else {
        store.put([...items], draftKey)
      }
      tx.addEventListener('complete', () => resolve(), { once: true })
      tx.addEventListener('error', () => resolve(), { once: true })
      tx.addEventListener('abort', () => resolve(), { once: true })
    } catch {
      resolve()
    }
  })
}
