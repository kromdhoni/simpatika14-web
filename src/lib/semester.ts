// Semester global — ganjil (Jul–Des) atau genap (Jan–Jun)
// Disimpan di Firestore: pengaturan/semester → { value: 'ganjil' | 'genap' }
// Bersanding dengan pengaturan/tahunAjaran → { value: '2026/2027' }

export function getCurrentSemester(): 'ganjil' | 'genap' {
  const now = new Date()
  const month = now.getMonth() + 1 // 1-12
  return month >= 7 && month <= 12 ? 'ganjil' : 'genap'
}

export function getSemesterOptions(): ('ganjil' | 'genap')[] {
  return ['ganjil', 'genap']
}

export function getSemesterSelectOptions(): { value: string; label: string }[] {
  return [
    { value: 'ganjil', label: 'Ganjil' },
    { value: 'genap', label: 'Genap' },
  ]
}

export function getSemesterLabel(semester: string): string {
  return semester === 'ganjil' ? 'Ganjil' : 'Genap'
}
