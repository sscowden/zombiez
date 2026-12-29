import {
  createIcons,
  Pause,
  Play,
  Settings,
  Volume2,
  VolumeX,
  Crosshair,
  Plus,
  Minus,
  Skull,
  Sun,
  Moon,
  ChevronsRight,
  Users,
  LocateFixed,
  X,
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  TriangleAlert,
  BookOpen,
  Radio,
  Target,
  Flame,
  FastForward,
  Focus,
  Shield,
  MousePointer2,
  ChevronRight,
} from 'lucide'
export const names = [
  'Command post',
  'Shelter',
  'Farm',
  'Sawmill',
  'Quarry',
  'Wall',
  'Watchtower',
  'Ranger',
  'Firestrike',
  'Mortar',
]
export const desc = [
  'Keep the command post standing for seven nights.',
  'Houses 6 workers and generates 4 gold every 5 seconds. A breach turns residents into infected.',
  'Feeds 12 residents. Build farms before expanding your housing.',
  'Produces 8 timber every 5 seconds.',
  'Produces 6 stone every 5 seconds.',
  'Slows the infected. Drag to build a line of walls.',
  'Scans the perimeter and tracks nearby infected with explosive fire.',
  'Deploy a mobile rifleman. Select your squad and right-click to move.',
  'Immediately clears a four-tile radius. The blast wakes nearby sleepers. Recharges in 35 seconds.',
  'Aim ahead of the horde. Three shells land in sequence, starting after one second and stepping toward your command post. Recharges in 20 seconds.',
]
export const resources = ['Gold', 'Timber', 'Stone', 'Spare food', 'Free workers']
export const errors = [
  '',
  'Choose an empty tile',
  'Build closer to the colony',
  'Infected too close',
  'Not enough gold',
  'Not enough timber',
  'Not enough stone',
  'Build a farm for food',
  'Build a shelter for workers',
  'Firestrike recharging',
  'No rangers available',
  'Choose a target on the map',
  'Mortar recharging',
]
export const $ = (sel) => document.querySelector(sel)
export const icon = (name) => '<i data-lucide="' + name + '"></i>'
export const paint = () =>
  createIcons({
    icons: {
      Pause,
      Play,
      Settings,
      Volume2,
      VolumeX,
      Crosshair,
      Plus,
      Minus,
      Skull,
      Sun,
      Moon,
      ChevronsRight,
      Users,
      LocateFixed,
      X,
      ArrowRight,
      ArrowDown,
      ArrowLeft,
      ArrowUp,
      TriangleAlert,
      BookOpen,
      Radio,
      Target,
      Flame,
      FastForward,
      Focus,
      Shield,
      MousePointer2,
      ChevronRight,
    },
  })
const art = [
  '<path fill="#966128" d="M4 19h20v10Q14 35 4 29z"/><path fill="#eaa638" d="M4 20h20v6Q14 31 4 26z"/><ellipse fill="#ffdb6d" cx="14" cy="20" rx="10" ry="4"/><path fill="#b97a24" d="M12 8h20v13Q22 28 12 21z"/><path fill="none" stroke="#f2b13b" stroke-width="3" d="M12 11q10 5 20 0m-20 5q10 5 20 0"/><ellipse fill="#f4c449" cx="22" cy="8" rx="10" ry="4"/><ellipse fill="#d59630" cx="22" cy="8" rx="6" ry="2"/>',
  '<g transform="rotate(32 18 18)"><path fill="#865031" d="M6 5h10v25H6zm12 0h10v25H18z"/><path fill="#bf824c" d="M6 5h4v25H6zm12 0h4v25H18z"/><path fill="#633a24" d="M14 7h2v21h-2zm12 0h2v22h-2z"/><path fill="#b27542" d="M12 1h10v24H12z"/><path fill="#df9f62" d="M12 1h3v24h-3z"/><g fill="#efbc7c" stroke="#5c3722" stroke-width="1.5"><circle cx="11" cy="30" r="5"/><circle cx="23" cy="30" r="5"/><circle cx="17" cy="24" r="5"/></g></g>',
  '<path fill="#777f84" d="M1 25 8 10 19 6 32 13 35 26 24 31 9 30z"/><path fill="#b8c0bc" d="M1 25 8 10 19 6 23 14 11 23z"/><path fill="#555f66" d="m23 14 9-1 3 13-11 5-4-9z"/><path fill="#909a9b" d="M13 27 21 17 31 21 28 32 18 33z"/><path fill="#cfd4d0" d="m13 27 8-10 10 4-8 4z"/>',
  '<g transform="rotate(32 18 18)" fill="#eebc58"><path d="M17 10Q12 4 18 0q5 5-1 10m0 1v24h2V11z"/><path id="leaves" d="M16 17Q7 16 10 7q6 1 6 10m0 7Q7 23 9 15q6 1 7 9m0 7Q7 30 9 22q6 1 7 9"/><use href="#leaves" transform="translate(36) scale(-1 1)" fill="#c6822a"/></g>',
  '<path fill="#80988c" d="M0 28q0-9 10-9t10 9z"/><circle cx="10" cy="13" r="5" fill="#afbfab"/><path fill="#d4d7bd" d="M10 32q0-11 12-11t12 11z"/><circle cx="22" cy="13" r="7" fill="#ecdec2"/><path fill="#9f7440" d="M13 12q1-9 9-9t9 9z"/><path fill="#eaba63" d="M12 11h20v3H12zm8-9h4v7h-4z"/>',
].map((a) => '<svg viewBox="0 0 36 36" class="resicon">' + a + '</svg>')
export function cost(g, k, count = 5) {
  return g.spec[k]
    .slice(0, count)
    .map((n, i) =>
      n > 0 ? '<span class="' + (n > g.s[i] ? 'short' : '') + '">' + art[i] + n + '</span>' : '',
    )
    .join('')
}
export function initHUD(g, world) {
  document.body.insertAdjacentHTML(
    'beforeend',
    `
 <div id="vignette"></div>
 <header class="panel">
   <div id="title"><img src="${document.querySelector('link[rel=icon]').href}" alt="">LASTLIGHT</div>
   <div id="stock">${resources.map((r, i) => '<div class="resource" data-id="' + i + '">' + art[i] + '<div><b></b><small>' + r + '</small></div></div>').join('')}</div>
   <div id="time"><button id="pause" title="Pause or resume [Space]"></button>${[1, 2, 3].map((n) => '<button data-speed="' + n + '">' + n + '×</button>').join('')}</div>
   <nav><button id="guide" title="Field manual [H]">${icon('book-open')}</button><button id="sound" title="Mute sound" aria-label="Sound" aria-pressed="true">${icon('volume-2')}</button><button id="menu" title="Game menu [Esc]">${icon('settings')}</button></nav>
 </header>
 <div id="day" class="panel">
   <div class="row"><span id="phase"></span><b>DAY <span id="dayNum">01</span></b><small>/ 07</small><strong id="clock"></strong></div>
   <div class="meter"><div></div></div>
   <div class="row warning">${icon('skull')}<span id="horde"></span><strong id="timer"></strong></div>
 </div>
 <div id="performance" hidden></div>
 <div id="mini" class="panel"><canvas id="radar" width="440" height="300" aria-label="Tactical map"></canvas>
 <div class="controls panel"><button id="plus" title="Zoom in">${icon('plus')}</button><button id="minus" title="Zoom out">${icon('minus')}</button><button id="center" title="Center colony [Home]">${icon('locate-fixed')}</button></div></div>
 <div id="dock"><div id="context" hidden class="panel"></div>
 <div id="build" class="panel">${names
   .slice(1, 8)
   .map(
     (n, i) =>
       '<button data-kind="' +
       (i + 1) +
       '"><kbd>' +
       (i + 1) +
       '</kbd><img draggable="false" src="' +
       world.pictures[i + 1] +
       '"><span>' +
       n +
       '</span></button>',
   )
   .join('')}</div></div>
 <div id="actions" class="panel">
 <button id="rally" title="Select all rangers [R]"><kbd>R</kbd>${icon('users')}<span>Squad</span><em></em></button>
 <button id="mortar" title="Mortar salvo [E]"><kbd>E</kbd>${icon('crosshair')}<span>Mortar</span><em></em></button>
 <button id="strike" title="Firestrike [Q]"><kbd>Q</kbd> ${icon('flame')}<span>Firestrike</span><em></em></button>
 </div>
 <button id="start">${icon('play')} <span>Start day</span><kbd>Space</kbd></button>
 <button id="skip" class="panel" hidden>${icon('fast-forward')} Call horde</button>
 <div id="notice" hidden></div>
 <div id="tooltip" class="panel" hidden></div>
 <div id="dialog" hidden><section class="panel"></section></div>
 `,
  )
  paint()
}
