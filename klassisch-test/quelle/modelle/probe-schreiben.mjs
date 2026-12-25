import { probe } from '../probe.ts'
import fs from 'node:fs'
const p = probe(), z = process.argv[2]
fs.writeFileSync(z + '/kachel.bin', p.kachel.subarray(0, 320 * 320)); fs.writeFileSync(z + '/system.bin', p.system)
