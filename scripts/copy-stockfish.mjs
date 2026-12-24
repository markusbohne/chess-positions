// Copies the lite single-threaded engine and its license text from node_modules to public/.
import { copyFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const source = new URL('../node_modules/stockfish/', import.meta.url)
const target = new URL('../public/stockfish/', import.meta.url)

mkdirSync(target, { recursive: true })
for (const [from, to] of [
  ['bin/stockfish-19-lite-single.js', 'stockfish-19-lite-single.js'],
  ['bin/stockfish-19-lite-single.wasm', 'stockfish-19-lite-single.wasm'],
  ['Copying.txt', 'Copying.txt'],
]) {
  copyFileSync(fileURLToPath(new URL(from, source)), fileURLToPath(new URL(to, target)))
}
console.log('Copied Stockfish to public/stockfish/.')
