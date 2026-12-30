import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { trial } from './trial.js'
import { scenarios, scenarioPath } from '../src/scenarios.js'
import { serialize } from '../src/saves.js'

const check = process.argv.includes('--check')
if (!check) mkdirSync('public/scenarios', { recursive: true })
for (const mission of scenarios) {
  const { region, point, fog } = mission
  const day = Number(point.match(/\d+/)[0])
  const path = 'public' + scenarioPath(mission)
  let data
  await trial({
    region,
    seed: 42,
    difficulty: 1,
    mode: mission.mode ?? 1,
    fog,
    days: point.startsWith('dawn') ? day - 1 : day,
    onSnapshot: (tag, g) => {
      if (tag === point) data = serialize(g)
    },
  })
  if (!data) throw Error('Missing campaign snapshot ' + mission.name)
  if (check) {
    if (readFileSync(path, 'utf8') !== data)
      throw Error('Regenerate ' + mission.name + ' with npm run scenarios')
  } else writeFileSync(path, data)
  const { s } = JSON.parse(data)
  console.log(mission.name, '· day', s[8], '·', s[16], 'infected ·', s[62], 'projects ·', s[18], 'troops')
}
