// Tipe inti — role divalidasi ganda: custom claim Firebase Auth (server) + state ini (client, UI only)
export type Role = 'KEPSEK' | 'GURU' | 'WALIKELAS' | 'TU' | 'SISWA' | 'BK'

export interface AppUser {
  uid: string
  email: string
  nama: string
  role: Role
}
