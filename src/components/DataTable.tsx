

interface Column<T> {
  key: keyof T
  label: string
}

interface DataTableProps<T extends { id: string }> {
  columns: Column<T>[]
  rows: T[]
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  loading?: boolean
  /** Key kolom yang sedang di-sort */
  sortKey?: keyof T
  /** Arah sort */
  sortDir?: 'asc' | 'desc'
  /** Dipanggil saat header kolom diklik */
  onSort?: (key: keyof T) => void
}

export default function DataTable<T extends { id: string }>({
  columns,
  rows,
  onEdit,
  onDelete,
  loading,
  sortKey,
  sortDir,
  onSort,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-800 rounded-lg border border-line dark:border-zinc-700 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900 text-left text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            <tr>
              {columns.map((col) => (
                <th key={String(col.key)} className="px-4 py-3">{col.label}</th>
              ))}
              {(onEdit || onDelete) && <th className="px-4 py-3 w-16">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="animate-pulse">
                {columns.map((col) => (
                  <td key={String(col.key)} className="px-4 py-3">
                    <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-3/4" />
                  </td>
                ))}
                {(onEdit || onDelete) && (
                  <td className="px-4 py-3">
                    <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-8" />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-800 rounded-lg border border-line dark:border-zinc-700 p-8 text-center">
        <p className="text-sm text-slate-400">Belum ada data.</p>
      </div>
    )
  }

  function SortIndicator({ colKey }: { colKey: keyof T }) {
    if (sortKey !== colKey) return null
    return <span className="ml-1 text-brand-600">{sortDir === 'asc' ? '▲' : '▼'}</span>
  }

  return (
    <div className="bg-white dark:bg-zinc-800 rounded-lg border border-line dark:border-zinc-700 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900 text-left text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            <tr>
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={`px-4 py-3 select-none ${onSort ? 'cursor-pointer hover:text-brand-600' : ''}`}
                  onClick={() => onSort?.(col.key)}
                >
                  {col.label}
                  <SortIndicator colKey={col.key} />
                </th>
              ))}
              {(onEdit || onDelete) && <th className="px-4 py-3 w-16 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line dark:divide-zinc-700">
            {rows.map((row, i) => (
              <tr
                key={row.id}
                className="animate-table-row transition-all duration-150 hover:bg-zinc-50 dark:hover:bg-zinc-700/50"
                style={{ animationDelay: `${i * 25}ms` }}
              >
                {columns.map((col) => (
                  <td key={String(col.key)} className="px-4 py-2.5 font-medium">
                    {String(row[col.key])}
                  </td>
                ))}
                {(onEdit || onDelete) && (
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    {onEdit && (
                      <button
                        onClick={() => onEdit?.(row)}
                        className="text-xs border border-line dark:border-zinc-600 px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-700 mr-1"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      onClick={() => onDelete?.(row)}
                      className="text-xs text-danger-500 border border-danger-300 dark:border-danger-500/40 px-2 py-1 rounded hover:bg-danger-500/5"
                    >
                      Hapus
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
