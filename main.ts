import { buildDossier, DossierError } from './vendor/makefun-game.ts'
import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const output = resolve(process.argv[2] || process.env.MAKEFUN_OUTPUT_DIR || '/output')
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
}
mkdirSync(output, { recursive: true })
for (const folder of ['game', 'screenshots']) {
  cpSync(join(import.meta.dirname, folder), join(output, folder), { recursive: true })
}
try {
  const dossier = await buildDossier(output, caps)
  writeFileSync(join(output, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n')
} catch (error) {
  if (!(error instanceof DossierError)) throw error
  console.error(error.message)
  if ('reasons' in error) console.error(error.reasons)
  process.exitCode = 1
}
