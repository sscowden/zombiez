// Produce a portable guide directly from the release WASM and the same
// presentation records that the in-game catalog displays.
import fs from 'node:fs'
import { createGame } from '../src/sim.js'
import {
  entries,
  records,
  prices,
  supportProfile,
  projectSite,
  prerequisites,
  infected,
} from '../src/records.js'
import { resourceCost, names, research } from '../src/catalog.js'
const g = await createGame(fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url)))
const lines = [
  '# Lastlight field catalog',
  '',
  'Press **K** in the game to search all ' +
    entries.length +
    ' entries. Select a structure first to see its current level. Click an unavailable item to follow its requirements, build the missing facility or queue the next project.',
  '',
  'These values describe a clear first day in Blackpine. The in-game catalog updates for your upgrades, completed research, weather and supply shortages. A full production cycle takes five game seconds. Movement and combat advance at 20 ticks per second.',
  '',
]
const fmt = (list) => list.map(([id, n]) => resourceCost(id, n)).join(', ') || '—'
const requires = (id, site) =>
  [id ? research[id][0] : '', site ? names[site] : ''].filter(Boolean).join(' + ') || '—'
const group = (name, heads, rows) => {
  lines.push(
    '## ' + name,
    '',
    '| ' + heads.join(' | ') + ' |',
    '| ' + heads.map(() => '---').join(' | ') + ' |',
    ...rows.map((row) => '| ' + row.join(' | ') + ' |'),
    '',
  )
}
for (const category of ['Colony', 'Defenses', 'Troops']) {
  const rows = entries
    .filter((e) => e.group === category)
    .map(({ name, k, detail }) => {
      const s = g.spec[k]
      return [name, s[5], s[6] + '×' + s[6], fmt(prices(g, k)), requires(s[9], s[10]), detail]
    })
  group(category, ['Name', 'HP', 'Size', 'Cost and demand', 'Requires', 'Field use'], rows)
}
group(
  'Weapons at level one',
  [
    'Weapon',
    'Reach',
    'Damage',
    'Seconds per volley',
    'Flight time',
    'Splash radius',
    'Noise reach',
    'Supply per volley',
  ],
  g.spec.flatMap((_, k) => {
    const w = g.weapon(k)
    if (!w) return []
    return [
      [
        names[k],
        w.range,
        w.damage,
        w.delay / 20,
        w.flight ? w.flight / 20 + ' s' : '—',
        k === 41 ? 'Line of six' : w.splash || 'Single',
        w.noise || 'Silent',
        w.ammo ? w.ammo + ' ammo' : k === 25 || k === 32 ? '1/12 fuel' : k === 21 ? 'Grid power' : '—',
      ],
    ]
  }),
)
lines.push(
  'Range and splash are in tiles. Without enough rounds a gun takes twice as long to reload. A power deficit shuts off arc weapons and tracking floods, then halves the firing rate of rotary guns and siege mortars. Both reload penalties can apply together.',
  '',
)
group(
  'Support',
  ['Order', 'Key', 'Radius', 'Hits', 'First hit (s)', 'Reload (s)', 'Cost per use', 'Requires', 'Effect'],
  entries
    .filter((e) => e.group === 'Support')
    .map(({ name, k, detail }) => {
      const p = supportProfile(g, k)
      return [
        name,
        p.key,
        p.radius,
        p.hits,
        p.delay / 20,
        p.reload / 20,
        fmt(p.cost),
        requires(p.tech, p.site),
        detail,
      ]
    }),
)
group(
  'Research',
  ['Project', 'Facility', 'Seconds at 1×', 'Gold', 'Steel', 'Earlier projects', 'Unlocks'],
  entries
    .filter((e) => e.group === 'Research')
    .map(({ name, k, detail }) => {
      const [seconds, gold, steel, prev] = g.projects[k]
      return [
        name,
        names[projectSite(k)],
        seconds,
        gold,
        steel,
        prerequisites(g, prev)
          .map((i) => research[i][0])
          .join(' → ') || '—',
        detail,
      ]
    }),
)
group(
  'Supplies',
  ['Name', 'Type', 'Source and use'],
  entries.filter((e) => e.group === 'Supplies').map(({ name, label, detail }) => [name, label, detail]),
)
group(
  'Infected',
  ['Name', 'Earliest appearance', 'Structure damage per hit', 'Suggested counter', 'Behavior'],
  infected.map(([name, , detail, , counter, day, damage]) => [
    name,
    day,
    damage,
    records['b' + counter].name,
    detail,
  ]),
)
lines.push('Regenerate this reference with `npm run catalog` after updating the Blood module.', '')
const file = new URL('../CATALOG.md', import.meta.url)
const result = lines.join('\n')
if (process.argv.includes('--check')) {
  if (result !== fs.readFileSync(file, 'utf8'))
    throw Error('Catalog changed. Regenerate with npm run catalog.')
} else fs.writeFileSync(file, result)
