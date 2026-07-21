# CBT/Ujian System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full Computer-Based Test system as an upgrade to the existing Kuis feature — timer countdown, student direct answering, auto-grading, question navigation, and exam scheduling.

**Architecture:** Extend existing `kuis` Firestore collection with exam-mode settings. Build a student-facing exam-taking page with timer and navigation. Auto-grade PG questions on submit and integrate scores into the `nilai` collection. Wire sidebar menu "CBT / Ujian" to the enhanced Kuis page.

**Tech Stack:** React 18 / TypeScript / Vite / Tailwind CSS / Firebase Firestore / Recharts / Zustand

---

## Global Constraints

- All new exam fields on `kuis` documents are optional — backward compatible with existing 'latihan' mode quizzes
- Student exam access uses NIS-based identity (no Firebase Auth for students)
- Timer is client-side enforced with Firestore timestamp server-side confirmation
- PG auto-grade on submit; essay questions stored for manual grading
- Export CSV works for all attempt data
- Sidebar "CBT / Ujian" → remove `comingSoon`, point to `/kuis`

---

### Task 1: Enrich Types & Interfaces

**Files:**
- Modify: `src/pages/kuis/types.ts`

**Interfaces:**
- Produces: exported types used by all subsequent tasks

- [ ] **Add new type definitions to `types.ts`**

```ts
export type Mode = 'latihan' | 'ujian'
export type TipeSoal = 'pg' | 'essay'

// Expanded Kuis
export interface Kuis {
  id: string
  judul: string
  kelasId: string
  kelasNama: string
  deskripsi: string
  tahunAjaran?: string
  mode: Mode
  durasiMenit?: number          // only for ujian mode
  passingSkor?: number          // percentage (e.g., 75)
  acakSoal?: boolean
  tampilkanHasil?: boolean
  jumlahSoal?: number
  mapel?: string
  createdAt?: Timestamp
  createdByUid?: string
}

// Expanded Soal
export interface Soal {
  id: string
  pertanyaan: string
  opsiA: string
  opsiB: string
  opsiC: string
  opsiD?: string
  jawabanBenar: 'A' | 'B' | 'C' | 'D'
  tipe: TipeSoal
  bobot: number
}

// Expanded Attempt
export interface Attempt {
  id: string
  siswaId: string
  siswaNama: string
  nis?: string
  jawaban: Record<string, { jawaban: string; status: 'dijawab' | 'ragu' | 'kosong' }>
  skor: number
  totalSoal: number
  terjawab: number
  waktuMulai?: string
  waktuSelesai: string
  status: 'sedang' | 'selesai'
}
```

- [ ] **Also update SoalForm state type in KuisDetailPage** (to match new Soal type with `tipe` and `bobot`)

---

### Task 2: Upgrade KuisPage — Mode Filter & Better Cards

**Files:**
- Modify: `src/pages/kuis/KuisPage.tsx`

**Interfaces:**
- Consumes: `Kuis.mode` field
- Produces: Enhanced list page with mode tabs

- [ ] **Add mode filter tabs** (Semua / Latihan / Ujian) above the quiz list

```tsx
const MODE_TABS = [
  { key: '', label: 'Semua' },
  { key: 'latihan', label: '📝 Latihan' },
  { key: 'ujian', label: '📋 Ujian' },
]
const [modeFilter, setModeFilter] = useState('')
const filteredKuis = kuisList.filter((k) => !modeFilter || k.mode === modeFilter)
```

- [ ] **Update card display** — show mode badge, duration, passing score for ujian mode:

```tsx
<div className="flex gap-1.5 flex-wrap">
  {k.mode === 'ujian' && (
    <>
      <span className="badge-red">⏱ {k.durasiMenit} menit</span>
      {k.passingSkor && <span className="badge-amber">✓ Lulus {k.passingSkor}%</span>}
    </>
  )}
  <span className={`badge-${k.mode === 'ujian' ? 'purple' : 'gray'}`}>
    {k.mode === 'ujian' ? 'Ujian' : 'Latihan'}
  </span>
  <span className="text-xs text-slate-400">{soalCount.get(k.id) ?? 0} soal</span>
</div>
```

- [ ] **Update link target** — ujian mode links to `/kuis/:id` (detail page), latihan mode same

---

### Task 3: Upgrade KuisDetailPage — Exam Settings Panel

**Files:**
- Modify: `src/pages/kuis/KuisDetailPage.tsx`

**Interfaces:**
- Consumes: `Kuis.mode`, `Kuis.durasiMenit`, `Kuis.passingSkor`, `Kuis.acakSoal`, `Kuis.tampilkanHasil`
- Produces: Settings form that saves to Firestore `kuis/{id}`

- [ ] **Add settings section between header and Soal section**

```tsx
{/* Settings Panel */}
<div className="card mb-6 p-4">
  <h3 className="font-semibold mb-3">Pengaturan Ujian</h3>
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    <div>
      <label className="text-xs text-slate-500">Mode</label>
      <select value={kuis.mode || 'latihan'} onChange={e => patchKuis({ mode: e.target.value })} className="w-full mt-1 border rounded-lg px-3 py-2 text-sm bg-white">
        <option value="latihan">Latihan</option>
        <option value="ujian">Ujian (CBT)</option>
      </select>
    </div>
    {kuis.mode === 'ujian' && (
      <>
        <div>
          <label className="text-xs text-slate-500">Durasi (menit)</label>
          <input type="number" min={1} max={300} value={kuis.durasiMenit || ''}
            onChange={e => patchKuis({ durasiMenit: Number(e.target.value) })}
            className="w-full mt-1 border rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">Passing Skor (%)</label>
          <input type="number" min={0} max={100} value={kuis.passingSkor || ''}
            onChange={e => patchKuis({ passingSkor: Number(e.target.value) })}
            className="w-full mt-1 border rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={kuis.acakSoal || false}
              onChange={e => patchKuis({ acakSoal: e.target.checked })} />
            Acak Soal
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={kuis.tampilkanHasil ?? true}
              onChange={e => patchKuis({ tampilkanHasil: e.target.checked })} />
            Tampilkan Hasil
          </label>
        </div>
      </>
    )}
  </div>
  {kuis.mode === 'ujian' && (
    <Link to={`/kuis/${kuisId}/kerjakan`} className="inline-block mt-4 bg-amber-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-amber-600">
      🖥 Preview Mode Siswa
    </Link>
  )}
</div>
```

- [ ] **Add `patchKuis` helper** that calls `updateDoc` on the kuis document

```ts
function patchKuis(update: Partial<Kuis>) {
  if (!kuisId || !kuis) return
  const ref = doc(db, 'kuis', kuisId)
  updateDoc(ref, update)
  setKuis((prev) => prev ? { ...prev, ...update } : prev)
}
```

- [ ] **Replace "Kerjakan Kuis" button** — change to link to `/kuis/:id/kerjakan` when mode='ujian', keep modal when mode='latihan'

---

### Task 4: Upgrade KuisDetailPage — Soal Enhancement (Tipe & Bobot)

**Files:**
- Modify: `src/pages/kuis/KuisDetailPage.tsx`

- [ ] **Update `emptySoalForm`** to include `tipe` and `bobot`

```ts
const emptySoalForm = {
  pertanyaan: '',
  opsiA: '', opsiB: '', opsiC: '', opsiD: '',
  jawabanBenar: 'A' as const,
  tipe: 'pg' as TipeSoal,
  bobot: 1,
}
```

- [ ] **Add tipe and bobot fields to Soal modal form**

```tsx
<div className="flex gap-4">
  <div className="flex-1">
    <label className="text-sm text-slate-600 dark:text-zinc-300">Tipe</label>
    <select value={soalForm.tipe} onChange={e => setSoalForm({...soalForm, tipe: e.target.value as TipeSoal})}
      className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent">
      <option value="pg">Pilihan Ganda</option>
      <option value="essay">Essay</option>
    </select>
  </div>
  <div className="w-24">
    <label className="text-sm text-slate-600 dark:text-zinc-300">Bobot</label>
    <input type="number" min={1} max={100} value={soalForm.bobot}
      onChange={e => setSoalForm({...soalForm, bobot: Number(e.target.value)})}
      className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent" />
  </div>
</div>
```

- [ ] **Hide opsi for essay type** — show opsi inputs only when `tipe === 'pg'`
- [ ] **Show bobot per soal** in soal list display

---

### Task 5: Create ExamTakingPage — Student CBT Experience

**Files:**
- Create: `src/pages/kuis/ExamTakingPage.tsx`

**Interfaces:**
- Route: `/kuis/:kuisId/kerjakan`
- Access: No Firebase Auth required (NIS-based gate)
- Consumes: `kuis/{id}`, `kuis/{id}/soal`, creates `kuis/{id}/attempt`

- [ ] **Create the page with NIS entry gate**

```tsx
// Three states:
// 1. NIS entry screen (show if no student identity)
// 2. Exam in progress (timer, navigation, answer input)
// 3. Results screen (after submit or time up)
```

- [ ] **Build ExamTimer component** — countdown with auto-submit

```tsx
function ExamTimer({ endTime, onTimeUp }: { endTime: number; onTimeUp: () => void }) {
  const [remaining, setRemaining] = useState(Math.max(0, endTime - Date.now()))
  useEffect(() => {
    if (remaining <= 0) { onTimeUp(); return }
    const id = setInterval(() => {
      const r = Math.max(0, endTime - Date.now())
      setRemaining(r)
      if (r <= 0) onTimeUp()
    }, 1000)
    return () => clearInterval(id)
  }, [endTime])
  const mins = Math.floor(remaining / 60000)
  const secs = Math.floor((remaining % 60000) / 1000)
  return (
    <div className={`text-2xl font-mono font-bold ${mins < 5 ? 'text-red-500 animate-pulse' : 'text-slate-700'}`}>
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </div>
  )
}
```

- [ ] **Build QuestionPalette component** — grid of question numbers with status colors

```tsx
function QuestionPalette({ total, current, jawaban, onSelect }: {
  total: number; current: number; jawaban: Record<string, { status: string }>; onSelect: (i: number) => void
}) {
  // green = dijawab, yellow = ragu, white = belum, blue = current
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <button key={i} onClick={() => onSelect(i)}
          className={`w-8 h-8 rounded text-xs font-medium ${
            i === current ? 'ring-2 ring-brand-500 bg-brand-50' : ''
          } ${
            jawaban[soalList[i]?.id]?.status === 'dijawab' ? 'bg-green-500 text-white' :
            jawaban[soalList[i]?.id]?.status === 'ragu' ? 'bg-amber-400 text-white' :
            'bg-slate-100 text-slate-600'
          }`}>
          {i + 1}
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Build QuestionView component** — display question + options + ragu button

```tsx
function QuestionView({ soal, index, jawabanValue, onAnswer }: {
  soal: Soal; index: number;
  jawabanValue: { jawaban: string; status: string } | undefined;
  onAnswer: (j: string) => void;
}) {
  return (
    <div className="card p-6">
      <p className="text-sm text-slate-400 mb-1">Soal {index + 1} dari {total}</p>
      <h3 className="text-lg font-semibold mb-4">{soal.pertanyaan}</h3>
      {soal.tipe === 'pg' ? (
        <div className="space-y-2">
          {(['A','B','C','D'] as const).filter(o => soal[`opsi${o}` as 'opsiA']).map(opt => (
            <label key={opt} className={`block p-3 rounded-xl border cursor-pointer transition-colors ${
              jawabanValue?.jawaban === opt ? 'border-brand-500 bg-brand-50' : 'border-line hover:border-slate-300'
            }`}>
              <input type="radio" name="jawaban" value={opt} checked={jawabanValue?.jawaban === opt}
                onChange={() => onAnswer(opt)} className="sr-only" />
              <span className="text-sm">{opt}. {soal[`opsi${opt}` as 'opsiA']}</span>
            </label>
          ))}
        </div>
      ) : (
        <textarea className="w-full border rounded-xl p-3 text-sm" rows={5}
          value={jawabanValue?.jawaban || ''} onChange={e => onAnswer(e.target.value)}
          placeholder="Tulis jawaban..." />
      )}
    </div>
  )
}
```

- [ ] **Build the main exam flow** — shuffled questions (if acakSoal), timer, navigation, submit

```tsx
export default function ExamTakingPage() {
  const { kuisId } = useParams<{ kuisId: string }>()
  const [student, setStudent] = useState<{ nis: string; nama: string } | null>(null)
  const [examState, setExamState] = useState<'nis' | 'exam' | 'results'>('nis')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [jawaban, setJawaban] = useState<Record<string, { jawaban: string; status: string }>>({})
  // ... load kuis, soal, attempt tracking
}
```

- [ ] **Submit handler** — calculate PG score, save attempt, show results

```ts
async function handleSubmit() {
  let skor = 0
  let terjawab = 0
  for (const soal of soalList) {
    const j = jawaban[soal.id]
    if (j?.status === 'dijawab') terjawab++
    if (soal.tipe === 'pg' && j?.jawaban === soal.jawabanBenar) {
      skor += soal.bobot
    }
  }
  const totalBobot = soalList.reduce((s, q) => s + (q.bobot || 1), 0)
  const skorAkhir = Math.round((skor / totalBobot) * 100)
  await addDoc(collection(db, 'kuis', kuisId, 'attempt'), {
    siswaId: student.nis, siswaNama: student.nama, nis: student.nis,
    jawaban, skor: skorAkhir, totalSoal: soalList.length, terjawab,
    waktuMulai: startTime.toISOString(), waktuSelesai: new Date().toISOString(),
    status: 'selesai',
  })
  setExamState('results')
}
```

- [ ] **Results screen** — show score, passing status, correct answers

---

### Task 6: Create StudentExamList — NIS Entry + Exam Dashboard

**Files:**
- Create: `src/pages/siswa/SiswaExamListPage.tsx`

**Interfaces:**
- Route: `/siswa/kuis`
- Consumes: `kuis` collection filtered by mode='ujian', `siswa` collection for identity

- [ ] **Create page with NIS lookup and exam listing**

```tsx
export default function SiswaExamListPage() {
  const [step, setStep] = useState<'login' | 'list'>('login')
  const [nis, setNis] = useState('')
  const [nama, setNama] = useState('')
  const [error, setError] = useState('')

  async function handleLogin() {
    // lookup siswa by NIS from siswa collection
    const siswa = await getSiswaByNis(nis)
    if (siswa) {
      setNama(siswa.nama)
      setStep('list')
    } else {
      setError('NIS tidak ditemukan')
    }
  }

  // Show list of ujian for student's class
  // Show status badges: Belum, Sedang, Selesai
  // Link to kerjakan page
}
```

---

### Task 7: Auto-Grade Engine & Nilai Integration

**Files:**
- Create: `src/lib/autoGrade.ts`

- [ ] **Create autoGrade utility**

```ts
export function autoGrade(soalList: Soal[], jawaban: Record<string, { jawaban: string }>): {
  skor: number; totalBobot: number; skorAkhir: number; terjawab: number
} {
  let skor = 0
  let terjawab = 0
  for (const soal of soalList) {
    const j = jawaban[soal.id]
    if (!j || !j.jawaban) continue
    terjawab++
    if (soal.tipe === 'pg' && j.jawaban === soal.jawabanBenar) {
      skor += soal.bobot || 1
    }
  }
  const totalBobot = soalList.reduce((s, q) => s + (q.bobot || 1), 0)
  return { skor, totalBobot, skorAkhir: Math.round((skor / totalBobot) * 100), terjawab }
}
```

- [ ] **Integrate into ExamTakingPage submit** — after submit, if mode='ujian' and passing, auto-create nilai entry

```ts
// In ExamTakingPage submit handler
if (kuis?.mode === 'ujian' && skorAkhir >= (kuis.passingSkor || 0)) {
  await addDoc(collection(db, 'nilai'), {
    siswaId: student.nis,
    kelasId: kuis.kelasId,
    mapelId: kuis.mapel || '',
    semester: '1',
    tugas: skorAkhir, // uses tugas field as CBT score
    uts: 0, uas: 0,
    akhir: skorAkhir,
    grade: skorAkhir >= 85 ? 'A' : skorAkhir >= 70 ? 'B' : skorAkhir >= 55 ? 'C' : 'D',
    createdByUid: 'system-cbt',
  })
}
```

---

### Task 8: Update Routes & Sidebar

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/layouts/AppShell.tsx`

- [ ] **Update App.tsx** — add new routes

```tsx
import ExamTakingPage from './pages/kuis/ExamTakingPage'
import SiswaExamListPage from './pages/siswa/SiswaExamListPage'

// Inside the Routes, OUTSIDE RequireAuth (no Firebase Auth needed):
<Route path="/kuis/:kuisId/kerjakan" element={<ExamTakingPage />} />

// Inside RequireAuth:
<Route path="/siswa/kuis" element={<SiswaExamListPage />} />
```

- [ ] **Update AppShell sidebar** — remove `comingSoon` from CBT / Ujian

```ts
{ label: 'CBT / Ujian', to: '/kuis', icon: Laptop },  // ← points to upgraded KuisPage
```

---

### Task 9: Export & Reports for CBT

**Files:**
- Modify: `src/pages/kuis/KuisDetailPage.tsx`

- [ ] **Enhanced export function** — include detail jawaban per soal in CSV

```ts
function handleExportDetail() {
  const rows = attemptList.map((a) => {
    const row: Record<string, any> = { Siswa: a.siswaNama, Skor: a.skor, Terjawab: a.terjawab }
    soalList.forEach((s, i) => {
      const j = a.jawaban?.[s.id]
      row[`Soal ${i+1}`] = j?.jawaban || '-'
      row[`Benar ${i+1}`] = s.tipe === 'pg' && j?.jawaban === s.jawabanBenar ? '✓' : '✗'
    })
    return row
  })
  exportToCsv(`detail-ujian-${kuis?.judul}.csv`, rows)
}
```

- [ ] **Summary stats** — average score, passing rate, distribution chart

---

## Self-Review Checklist

- [ ] All tasks reference exact file paths
- [ ] All code snippets are complete (no `...` or `// similar code`)
- [ ] No placeholder text (TBD, TODO)
- [ ] Types, function signatures, and property names are consistent across tasks
- [ ] Each task has an independently testable deliverable
- [ ] Markdown code fence count is even (each ``` is paired)
