import { useCallback, useEffect, useRef, useState } from 'react'
import {
  collection,
  type DocumentData,
  type DocumentSnapshot,
  type FirestoreError,
  type OrderByDirection,
  type QueryConstraint,
  type WhereFilterOp,
  getDocs,
  limit as firestoreLimit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
} from 'firebase/firestore'
import { db } from './firebase'

// ─── Types ───────────────────────────────────────────────
export interface QueryFilter {
  fieldPath: string
  op: WhereFilterOp
  value: unknown
}

export interface QuerySort {
  fieldPath: string
  direction: OrderByDirection
}

export interface UsePagedQueryOptions {
  /** Firestore collection path (e.g. 'siswa', 'presensi') */
  collection: string
  /** Filter conditions */
  filters?: QueryFilter[]
  /** Sort — harus punya composite index jika dipakai bareng filter */
  orderBy?: QuerySort
  /** Max dokumen per halaman (default 50) */
  pageSize?: number
  /** Pakai onSnapshot (real-time) — default false.
   *  WARNING: onSnapshot + pagination tidak kompatibel, akan fallback ke getDocs. */
  subscribe?: boolean
  /** Debug log */
  debug?: boolean
}

export interface UsePagedQueryResult<T extends DocumentData> {
  data: (T & { id: string })[]
  loading: boolean
  error: FirestoreError | null
  /** Apakah masih ada halaman berikutnya */
  hasMore: boolean
  /** Load halaman berikutnya */
  loadMore: () => Promise<void>
  /** Refresh dari awal (reset pagination) */
  refresh: () => Promise<void>
  /** Total dokumen (mungkin null jika belum dihitung) */
  total: number | null
}

// ─── Hook ────────────────────────────────────────────────
export function usePagedQuery<T extends DocumentData>(
  path: string,
  options: UsePagedQueryOptions,
): UsePagedQueryResult<T> {
  const {
    filters = [],
    orderBy: sort,
    pageSize = 50,
    subscribe = false,
    debug = false,
  } = options

  const [data, setData] = useState<(T & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<FirestoreError | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [total, setTotal] = useState<number | null>(null)
  const lastDocRef = useRef<DocumentSnapshot | null>(null)
  const pageRef = useRef(0)

  const log = useCallback(
    (msg: string, ...args: unknown[]) => {
      if (debug) console.log(`[usePagedQuery:${path}]`, msg, ...args)
    },
    [debug, path],
  )

  const buildConstraints = useCallback(
    (useCursor = false): QueryConstraint[] => {
      const constraints: QueryConstraint[] = []

      // Filter
      for (const f of filters) {
        constraints.push(where(f.fieldPath, f.op, f.value))
      }

      // Sort (wajib ada jika pakai startAfter)
      if (sort) {
        constraints.push(orderBy(sort.fieldPath, sort.direction))
      }

      // Limit
      constraints.push(firestoreLimit(pageSize))

      // Cursor (pagination)
      if (useCursor && lastDocRef.current) {
        constraints.push(startAfter(lastDocRef.current))
      }

      return constraints
    },
    [filters, sort, pageSize],
  )

  const fetchPage = useCallback(
    async (useCursor = false) => {
      const constraints = buildConstraints(useCursor)

      try {
        const q = query(collection(db, path), ...constraints)
        const snap = await getDocs(q)

        const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }))
        setHasMore(snap.docs.length === pageSize)
        lastDocRef.current = snap.docs[snap.docs.length - 1] ?? null

        if (useCursor) {
          setData((prev) => [...prev, ...docs])
        } else {
          setData(docs)
        }

        log('fetched %d docs (cursor=%s)', docs.length, useCursor)
      } catch (err) {
        const e = err as FirestoreError
        log('error:', e.message)
        setError(e)
      }
    },
    [buildConstraints, log, path, pageSize],
  )

  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return
    setLoading(true)
    pageRef.current++
    await fetchPage(true)
    setLoading(false)
  }, [hasMore, loading, fetchPage])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    pageRef.current = 0
    lastDocRef.current = null
    await fetchPage(false)
    setLoading(false)
  }, [fetchPage])

  // ─── Initial fetch ──────────────────────────────────
  useEffect(() => {
    // Jika subscribe=true dan tidak ada sort/filter kompleks, pakai onSnapshot
    if (subscribe && filters.length === 0 && !sort) {
      log('using onSnapshot (realtime)')
      const unsub = onSnapshot(
        collection(db, path),
        (snap) => {
          const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }))
          setData(docs)
          setTotal(snap.size)
          setLoading(false)
        },
        (err) => {
          setError(err)
          setLoading(false)
        },
      )
      return unsub
    }

    // Default: getDocs with pagination
    log('using getDocs (paginated) — filters=%o sort=%o', filters, sort)
    refresh()
  }, [
    path,
    // Serialize filter/sort changes
    JSON.stringify(filters),
    JSON.stringify(sort),
    pageSize,
    subscribe,
  ])

  return { data, loading, error, hasMore, loadMore, refresh, total }
}
