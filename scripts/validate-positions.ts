// Checks public/positions.json. Node runs this TypeScript file directly (type stripping).
import { readFileSync } from 'node:fs'
import { findDuplicatePositions, findIdGaps, parsePositions } from '../src/lib/positions.ts'

const file = process.argv[2] ?? new URL('../public/positions.json', import.meta.url)

let errors: string[]
let count = 0
try {
  const data: unknown = JSON.parse(readFileSync(file, 'utf8'))
  const result = parsePositions(data)
  count = result.positions.length
  errors = [...result.errors, ...findIdGaps(data), ...findDuplicatePositions(data)]
} catch (error) {
  errors = [`Cannot read file: ${error instanceof Error ? error.message : String(error)}`]
}

if (errors.length > 0) {
  console.error(`positions.json is invalid:\n${errors.map((e) => `  - ${e}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log(`positions.json is valid (${count} positions).`)
}
