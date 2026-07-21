import { useState } from 'react'
import type { Soal } from '../types'
import { soalToV2 } from '../types'

interface Props {
  soalList: Soal[]
  activeIndex: number
  onSelect: (index: number) => void
  onAdd: () => void
  onDelete: (soal: Soal) => void
  onMoveUp: (index: number) => void
  onMoveDown: (index: number) => void
}

function getStatusIcon(s: Soal): { icon: string; color: string } {
  const { opsi } = soalToV2(s)
  if (!s.pertanyaan?.trim()) return { icon: '⚠', color: 'text-red-500' }

  if (s.tipe === 'pg' || s.tipe === 'pg-kompleks' || s.tipe === 'benar-salah') {
    const jawab = s.jawaban ?? s.jawabanBenar ?? ''
    if (!jawab.toString().trim()) return { icon: '⚠', color: 'text-amber-500' }
    if (s.tipe === 'pg' && opsi.filter((o) => o.trim()).length < 2) return { icon: '⚠', color: 'text-amber-500' }
  }

  if (s.bobot <= 0) return { icon: '⚠', color: 'text-amber-500' }

  return { icon: '✓', color: 'text-green-500' }
}

const TIPE_LABEL: Record<string, string> = {
  pg: 'PG',
  'pg-kompleks': 'PG-K',
  'benar-salah': 'B/S',
  essay: 'Essay',
}

export default function SoalSidebar({ soalList, activeIndex, onSelect, onAdd, onDelete, onMoveUp, onMoveDown }: Props) {
  const [search, setSearch] = useState('')

  const filtered = search
    ? soalList.filter((s, i) => {
        const q = search.toLowerCase()
        return (
          String(i + 1).includes(q) ||
          s.pertanyaan.toLowerCase().includes(q) ||
          TIPE_LABEL[s.tipe]?.toLowerCase().includes(q)
        )
      })
    : soalList

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-zinc-700">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold">📋 Soal</h3>
          <span className="text-xs text-slate-400">{soalList.length}</span>
        </div>
        <input
          type="text"
          placeholder="Cari soal..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent outline-none focus:border-brand-500"
        />
      </div>

      {/* Daftar soal */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-700/50">
        {filtered.length === 0 && (
          <p className="text-xs text-slate-400 p-3 text-center">
            {search ? 'Tidak ditemukan' : 'Belum ada soal'}
          </p>
        )}
        {filtered.map((soal, fi) => {
          const realIndex = soalList.indexOf(soal) // index asli
          const isActive = realIndex === activeIndex
          const { icon, color } = getStatusIcon(soal)
          return (
            <div
              key={soal.id ?? fi}
              onClick={() => onSelect(realIndex)}
              className={`group flex items-start gap-2 px-3 py-2.5 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-brand-50 dark:bg-brand-900/20 border-l-2 border-brand-500'
                  : 'hover:bg-slate-50 dark:hover:bg-zinc-700/30 border-l-2 border-transparent'
              }`}
            >
              <div className="flex flex-col items-center gap-0.5 mt-0.5">
                <button
                  onClick={(e) => { e.stopPropagation(); onMoveUp(realIndex) }}
                  className="opacity-0 group-hover:opacity-100 text-[9px] text-slate-400 hover:text-slate-600 leading-none"
                  title="Naik"
                >▲</button>
                <span className={`text-[11px] font-mono font-bold ${isActive ? 'text-brand-600' : 'text-slate-400'} w-4 text-center`}>
                  {realIndex + 1}
                </span>
                <button
                  onClick={(e) => { e.stopPropagation(); onMoveDown(realIndex) }}
                  className="opacity-0 group-hover:opacity-100 text-[9px] text-slate-400 hover:text-slate-600 leading-none"
                  title="Turun"
                >▼</button>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className={`text-[10px] font-medium px-1 py-0.5 rounded ${
                    soal.tipe === 'essay'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      : soal.tipe === 'benar-salah'
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                      : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                  }`}>
                    {TIPE_LABEL[soal.tipe] ?? soal.tipe}
                  </span>
                  {soal.materi && (
                    <span className="text-[9px] text-slate-400 truncate max-w-[80px]">{soal.materi}</span>
                  )}
                </div>
                <p className={`text-xs truncate ${isActive ? 'font-medium' : ''}`}>
                  {soal.pertanyaan || <span className="text-slate-300 italic">(kosong)</span>}
                </p>
              </div>
              <div className={`${color} text-sm shrink-0`}>{icon}</div>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(soal) }}
                className="opacity-0 group-hover:opacity-100 text-[10px] text-red-400 hover:text-red-600 shrink-0 mt-0.5"
                title="Hapus"
              >✕</button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
