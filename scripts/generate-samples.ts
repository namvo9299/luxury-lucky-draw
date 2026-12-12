// Generates the downloadable sample/template files in public/samples/.
// Run with `npm run samples` (tsx, using tsconfig.app.json for the `@/` alias).
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as XLSX from 'xlsx'
import { buildSampleWorkbook, buildTemplateWorkbook } from '../src/services/excel'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'samples')
// Fixed timestamp so regenerated files are stable (createdAt is not written to the sheets).
const NOW = '2026-01-01T00:00:00.000Z'

function writeXlsx(wb: XLSX.WorkBook, fileName: string): void {
  const data = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', compression: true }) as Buffer
  writeFileSync(join(outDir, fileName), data)
  console.log(`wrote public/samples/${fileName}`)
}

mkdirSync(outDir, { recursive: true })
writeXlsx(buildTemplateWorkbook(), 'participants_template.xlsx')
const sample = buildSampleWorkbook(NOW, 60)
writeXlsx(sample, 'sample_participants.xlsx')

const firstSheet = sample.Sheets[sample.SheetNames[0] ?? '']
if (!firstSheet) throw new Error('sample workbook has no sheet')
const csv = XLSX.utils.sheet_to_csv(firstSheet, { blankrows: false })
writeFileSync(join(outDir, 'sample_participants.csv'), '\uFEFF' + csv + '\n', 'utf8')
console.log('wrote public/samples/sample_participants.csv')
