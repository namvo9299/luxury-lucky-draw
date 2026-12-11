// Column header synonyms for Excel import auto-mapping (SPEC §8).
// Compared after normalizeText (case-, diacritic- and whitespace-insensitive),
// so diacritics here are only for readability.

export type FieldKey = 'employeeId' | 'fullName' | 'department' | 'email'

export const FIELD_KEYS: readonly FieldKey[] = ['employeeId', 'fullName', 'department', 'email']

export const HEADER_SYNONYMS: Readonly<Record<FieldKey, readonly string[]>> = {
  employeeId: [
    'employee id',
    'employee code',
    'emp id',
    'emp no',
    'staff id',
    'staff code',
    'id',
    'code',
    'mã nv',
    'mã nhân viên',
    'msnv',
    'mã số nhân viên',
    'mã',
  ],
  fullName: ['full name', 'name', 'employee name', 'họ tên', 'họ và tên', 'tên', 'tên nhân viên'],
  department: ['department', 'dept', 'division', 'team', 'phòng ban', 'bộ phận', 'phòng', 'đơn vị'],
  email: ['email', 'e-mail', 'mail', 'email address', 'thư điện tử'],
}
