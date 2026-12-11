import { autoMap } from './mapping'

describe('autoMap', () => {
  it('maps English headers', () => {
    expect(autoMap(['Employee ID', 'Full Name', 'Department', 'Email'])).toEqual({
      employeeId: 0,
      fullName: 1,
      department: 2,
      email: 3,
    })
  })

  it('maps Vietnamese headers case- and diacritic-insensitively', () => {
    expect(autoMap(['STT', 'MÃ NHÂN VIÊN', 'Họ và tên', 'Phòng ban', 'Thư điện tử'])).toEqual({
      employeeId: 1,
      fullName: 2,
      department: 3,
      email: 4,
    })
    expect(autoMap(['msnv', 'ho ten', 'bo phan', 'E-mail'])).toEqual({ employeeId: 0, fullName: 1, department: 2, email: 3 })
  })

  it('prefers exact matches over contains, and longest synonym in contains', () => {
    // "Name" is exact for fullName; "Tên phòng ban" contains "phòng ban" (longer) and "tên".
    expect(autoMap(['Tên phòng ban', 'Name'])).toEqual({ employeeId: null, fullName: 1, department: 0, email: null })
    // Contains match with whole words: "Employee ID Number" → employeeId.
    expect(autoMap(['Employee ID Number', 'Employee Full Name'])).toMatchObject({ employeeId: 0, fullName: 1 })
  })

  it('uses each column once and leaves unknown headers unmapped', () => {
    const m = autoMap(['Name', 'Name (2)', 'Shirt size'])
    expect(m).toEqual({ employeeId: null, fullName: 0, department: null, email: null })
  })

  it('does not match synonyms inside other words', () => {
    // "id" must not match inside "Valid", "ten" not inside "Attendance".
    expect(autoMap(['Valid', 'Attendance'])).toEqual({ employeeId: null, fullName: null, department: null, email: null })
  })
})
