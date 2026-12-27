import { SEMESTER_AWAL } from '../bersama/aturan.ts'
import { db } from './db.ts'
import { pengaturan } from './tabel.ts'

/** Semester yang sedang dijalani kelas ini; diganti super admin di halaman Jadwal. */
export const semesterKini = async () => (await db.select({ semester: pengaturan.semester }).from(pengaturan))[0]?.semester ?? SEMESTER_AWAL
