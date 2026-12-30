// Every starting position is a save from a paid Keeper playthrough. The build
// script captures it via trial's snapshot hook. No resource or tech overrides.
export const scenarios = [
  {
    id: 'last-stand',
    name: 'Last stand',
    region: 0,
    point: 'dusk10',
    fog: false,
    phase: 'Night 10',
    summary:
      'The last 20,000 are one second away. You have all 24 projects, six support orders and eighteen troops.',
    hint: 'All fronts · Press Space, then lead the horde with E',
  },
  {
    id: 'signal',
    name: 'A faint signal',
    region: 3,
    point: 'dawn2',
    fog: true,
    phase: 'Day 2',
    summary: 'Find two survivors in the ruins. Escort them back through the fog before the southern attack.',
    hint: 'Press F to find the pair and send an escort',
  },
  {
    id: 'ice',
    name: 'Across the ice',
    region: 1,
    point: 'dawn6',
    fog: false,
    phase: 'Day 6',
    summary: 'A frozen crossing opens the west flank. Check heating and reinforce the line before the rush.',
    hint: 'Western front · Fortify the ice crossing before night',
  },
  {
    id: 'dust',
    name: 'Dust front',
    region: 2,
    point: 'siege8',
    fog: true,
    phase: 'Night 8',
    summary: 'Take command mid-battle. Dust limits gun range as the horde bears down on the southern wall.',
    hint: 'South under attack · Check gun reach in the dust',
  },
  {
    id: 'eclipse',
    name: 'Blackout line',
    region: 0,
    mode: 3,
    point: 'dusk12',
    fog: false,
    phase: 'Night 12',
    summary:
      'Take command of a mechanized garrison. Keep the motor pool online as 22,500 infected close in from all sides.',
    hint: 'All fronts · Direct the Bulwarks and call in support',
  },
]
export const scenarioPath = ({ id }) => '/scenarios/' + id + '.json'
export async function openScenario(scenario) {
  const path = scenarioPath(scenario)
  const response = await fetch(globalThis.lastlightAssets?.[path] ?? path)
  if (!response.ok) throw Error('Scenario unavailable')
  return response.text()
}
