import { supportArt, supplyArt } from './art.js'
// The manual, construction hints and generated reference share these records.
// Live prices, ranges, project requirements and cooldowns come from Blood.
import { stat as R, troop } from './sim.js'
import { names, desc, tabs, faculties, tools, research, resourceIds, resources, loot } from './catalog.js'

export const supplyNotes = [
  ['Building supplies', '55 timber and 40 stone. Send a scout for twice as much.'],
  ['Weapons cache', '22 steel and 90 rounds. Save room in your depot before collecting.'],
  ['Fuel convoy', '24 fuel and 60 gold. Fuel powers generators, flame weapons and air support.'],
  ['Survivor camp', '80 gold now and 2 extra gold every five seconds. A scout doubles both rewards.'],
]
export const infected = [
  [
    'Walker',
    18,
    'Quiet groups sleep beyond the walls. A loud impact wakes nearby infected immediately. Sustained noise can also wake a whole group.',
    'Watchtower',
    6,
    'Day 1',
    7,
  ],
  [
    'Brute',
    63,
    'Heavy infected move slowly and soak up rounds. Sharpshooters prioritize the toughest targets. Use a mortar barrage to break a knot of them.',
    'Sharpshooter',
    30,
    'Day 3',
    19,
  ],
  [
    'Runner',
    66,
    'Fast infected reach gaps before the main horde. Slow the front ranks with razor wire, then cover the wire with guns.',
    'Razor wire',
    19,
    'Day 2',
    7,
  ],
  [
    'Acid carrier',
    69,
    'These infected spit over the front ranks at structures up to three more cells along their route. Keep a long-range defense behind the wall.',
    'Siege mortar',
    23,
    'Day 4',
    12,
  ],
]
export const stores = {
  0: [
    'Shelters and tenements pay taxes. Sell surplus goods at an exchange. Recovering survivors adds permanent income.',
    1,
  ],
  1: [
    'Sawmills cut timber each cycle. Work parties and abandoned construction sites give a one-time supply. Production is lower in Cinder Basin.',
    3,
  ],
  2: [
    'Quarries supply stone. Foundries refine one stone into four steel each cycle per level. Clear boulders and rubble for a quick supply.',
    4,
  ],
  3: [
    'Farms support housing and soldiers. Research Hydroponics to gain five food per farm level. A shortage cuts basic income in half.',
    2,
  ],
  4: [
    'Housing brings workers. Jobs, expeditions and recruits tie them up. A shortfall cuts basic income in half.',
    1,
  ],
  [R.steel]: [
    'Operate a powered foundry or trade for steel. Upgrades, specialist weapons and munitions compete for it.',
    9,
  ],
  [R.fuel]: [
    'Pumpjacks extract fuel. Generators burn it every five seconds. Air support and flame attacks draw from the same reserve.',
    13,
  ],
  [R.ammo]: [
    'Use an ammo mill to refine steel into rounds. Ballistic weapons take twice as long to reload when short of rounds.',
    10,
  ],
  [R.power]: [
    'Turbines stay online at night. Solar arrays need sunlight and diesel plants consume fuel. Outages halt research and heavy industry.',
    8,
  ],
  [R.shells]: [
    'Four steel makes one grenade at an ammo mill. Carry up to 20. A soldier within six tiles must be present to throw one.',
    10,
  ],
}
export const sections = ['All', 'Colony', 'Defenses', 'Troops', 'Support', 'Research', 'Supplies', 'Infected']
const fields = tabs
  .slice(1)
  .flatMap(([name, items], i) =>
    items.map((k) => [k, i < 3 ? 'Colony' : i < 5 ? 'Defenses' : 'Troops', name]),
  )
export const entries = [
  ...[[0, 'Colony', 'Headquarters'], ...fields].map(([k, group, label]) => ({
    id: 'b' + k,
    k,
    group,
    label,
    name: names[k],
    detail: desc[k],
    picture: k,
  })),
  ...tools.map(([, name, key, icon, , , , detail], k) => ({
    id: 'a' + k,
    k,
    name,
    detail,
    group: 'Support',
    label: 'Support · ' + key,
    icon,
    cell: supportArt[k],
  })),
  ...research
    .map((row, k) => ({
      id: 'r' + k,
      k,
      name: row[0],
      detail: row[1],
      picture: row[2],
      group: 'Research',
      label: names[faculties[Math.floor((k - 1) / 8)]],
    }))
    .slice(1),
  ...resourceIds.map((k) => ({
    id: 's' + k,
    k,
    name: resources[k],
    detail: stores[k][0],
    group: 'Supplies',
    label: 'Colony stock',
  })),
  ...supplyNotes.map(([, detail], i) => ({
    id: 'l' + (i + 1),
    k: i + 1,
    name: loot[i + 1],
    detail,
    group: 'Supplies',
    label: 'Salvage',
    cell: supplyArt[i + 1],
  })),
  ...infected.map(([name, cell, detail], k) => ({
    id: 'e' + k,
    k,
    name,
    detail,
    group: 'Infected',
    label: 'Threat',
    cell,
  })),
]
export const records = Object.fromEntries(entries.map((e) => [e.id, e]))
export function prices(g, k, upgrade = false) {
  const list = []
  for (const j of [0, 1, 2, 7, 11, 3, 4, 8]) {
    if (upgrade && [3, 4, 8].includes(j) && !(j === 3 && (k === 1 || k === 39))) continue
    const n = g.spec[k][j],
      resource = { 7: R.steel, 8: R.power, 11: R.fuel }[j] ?? j
    if (n > 0) list.push([resource, n])
  }
  return list
}
export function prerequisites(g, id) {
  let project = id
  const chain = []
  while (project && chain.length < 24) {
    chain.unshift(project)
    project = g.projects[project][3]
  }
  return chain
}
export function projectSite(id) {
  return faculties[Math.floor((id - 1) / 8)]
}
export function availableLevels(k) {
  return k === 0 || troop(k) || k === 20 ? 1 : 3
}
export function supportProfile(g, k) {
  const [, , key, , , slot, duration] = tools[k]
  const burst = k >= 2 ? g.support[k - 2] : null
  const mortar = k === 0 ? g.mortar : null
  return {
    key,
    slot,
    reload: burst?.reload ?? mortar?.reload ?? duration,
    delay: burst?.delay ?? mortar?.flight ?? 0,
    radius: burst?.radius ?? mortar?.radius ?? g.fireRadius,
    interval: burst?.interval ?? mortar?.spacing ?? 0,
    hits: burst?.pattern.length ?? (k === 0 ? 3 : 1),
    tech: burst?.tech ?? 0,
    site: k >= 4 ? 16 : 0,
    cost:
      k === 2
        ? [[R.shells, 1]]
        : burst?.ammo
          ? [[R.ammo, burst.ammo]]
          : burst?.fuel
            ? [[R.fuel, burst.fuel]]
            : [],
  }
}
