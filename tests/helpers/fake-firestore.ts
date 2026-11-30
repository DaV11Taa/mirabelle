/* A small in-memory stand-in for the parts of the Firestore Admin API the app uses.
   Documents live in `store` keyed by path ("products/babka"). Writes are recorded in `writes`. */

type Data = Record<string, unknown>
type Where = [field: string, op: '==', value: unknown]

/** Copies plain objects and arrays; anything else (timestamps, sentinels) is kept as is. */
function clone<T>(v: T): T {
  if (Array.isArray(v)) return v.map(clone) as T
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) as T
  }
  return v
}

export interface FakeFirestore {
  store: Map<string, Data>
  writes: { op: 'set' | 'update' | 'delete' | 'add'; path: string; data?: Data }[]
  db: ReturnType<typeof makeDb>
  seed: (path: string, data: Data) => void
  get: (path: string) => Data | undefined
}

const snapshot = (path: string, data: Data | undefined) => ({
  id: path.split('/').pop()!,
  exists: data !== undefined,
  data: () => (data === undefined ? undefined : clone(data)),
  ref: { path },
})

function makeDb(store: Map<string, Data>, writes: FakeFirestore['writes']) {
  let autoId = 0
  const set = (path: string, data: Data) => {
    store.set(path, clone(data))
    writes.push({ op: 'set', path, data })
  }
  const update = (path: string, data: Data) => {
    if (!store.has(path)) throw Object.assign(new Error(`No document to update: ${path}`), { code: 5 })
    store.set(path, { ...store.get(path), ...clone(data) })
    writes.push({ op: 'update', path, data })
  }
  const remove = (path: string) => {
    store.delete(path)
    writes.push({ op: 'delete', path })
  }
  const doc = (path: string) => ({
    path,
    id: path.split('/').pop()!,
    get: async () => snapshot(path, store.get(path)),
    set: async (data: Data) => set(path, data),
    update: async (data: Data) => update(path, data),
    delete: async () => remove(path),
  })
  const query = (name: string, filters: Where[] = [], max = Infinity) => {
    const run = () =>
      [...store.entries()]
        .filter(([p]) => p.startsWith(`${name}/`) && p.split('/').length === name.split('/').length + 1)
        .filter(([, d]) => filters.every(([f, , v]) => d[f] === v))
        .slice(0, max)
        .map(([p, d]) => snapshot(p, d))
    return {
      where: (field: string, op: '==', value: unknown) => query(name, [...filters, [field, op, value]], max),
      limit: (n: number) => query(name, filters, n),
      get: async () => {
        const docs = run()
        return { docs, empty: docs.length === 0, size: docs.length }
      },
      count: () => ({ get: async () => ({ data: () => ({ count: run().length }) }) }),
      doc: (id: string) => doc(`${name}/${id}`),
      add: async (data: Data) => {
        const path = `${name}/auto${++autoId}`
        store.set(path, clone(data))
        writes.push({ op: 'add', path, data })
        return doc(path)
      },
    }
  }
  return {
    doc,
    collection: (name: string) => query(name),
    batch: () => {
      const ops: (() => void)[] = []
      return {
        set: (ref: { path: string }, data: Data) => void ops.push(() => set(ref.path, data)),
        update: (ref: { path: string }, data: Data) => void ops.push(() => update(ref.path, data)),
        delete: (ref: { path: string }) => void ops.push(() => remove(ref.path)),
        commit: async () => ops.forEach((op) => op()),
      }
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) =>
      fn({
        get: async (ref: { path: string }) => snapshot(ref.path, store.get(ref.path)),
        set: (ref: { path: string }, data: Data) => set(ref.path, data),
      }),
  }
}

export function fakeFirestore(): FakeFirestore {
  const store = new Map<string, Data>()
  const writes: FakeFirestore['writes'] = []
  return {
    store,
    writes,
    db: makeDb(store, writes),
    seed: (path, data) => void store.set(path, clone(data)),
    get: (path) => store.get(path),
  }
}

/** Something that looks like a Firestore Timestamp (has toDate). */
export const ts = (iso: string) => ({ toDate: () => new Date(iso) })
