import { supportArt } from './art.js'
import {
  createIcons,
  Pickaxe,
  AudioLines,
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
  Orbit,
  RotateCw,
  RotateCcw,
  Scan,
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
  Bomb,
  ChartScatter,
  Plane,
  FlameKindling,
  FlaskConical,
  LockKeyhole,
  HandCoins,
  Boxes,
  Wrench,
  Map,
  RadioTower,
  ListChecks,
  Snowflake,
  CloudFog,
  CloudRain,
  Check,
  ArrowLeftRight,
  CircleHelp,
  Download,
  Upload,
  Gauge,
  Zap,
  CircleX,
  CirclePlus,
  ArrowUpFromLine,
  Hammer,
  ShieldPlus,
  Undo2,
  SquareStack,
  Clock3,
  ChevronDown,
  ChevronUp,
  ArrowDownToLine,
  AlertTriangle,
  MapPin,
  Star,
  ShieldAlert,
  Move,
  CircleDot,
  Binoculars,
  Backpack,
  Warehouse,
  MousePointerClick,
  Flag,
  VolumeOff,
} from 'lucide'
import { names, resources, resourceIds, tools, tabs } from './catalog.js'
import { stat as R } from './sim.js'
import { prices } from './records.js'
export const $ = (sel) => document.querySelector(sel)
export const icon = (name) => '<i data-lucide="' + name + '"></i>'
export const paint = () =>
  createIcons({
    icons: {
      Pickaxe,
      AudioLines,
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
      Orbit,
      RotateCw,
      RotateCcw,
      Scan,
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
      Bomb,
      ChartScatter,
      Plane,
      FlameKindling,
      FlaskConical,
      LockKeyhole,
      HandCoins,
      Boxes,
      Wrench,
      Map,
      RadioTower,
      ListChecks,
      Snowflake,
      CloudFog,
      CloudRain,
      Check,
      ArrowLeftRight,
      CircleHelp,
      Download,
      Upload,
      Gauge,
      Zap,
      CircleX,
      CirclePlus,
      ArrowUpFromLine,
      Hammer,
      ShieldPlus,
      Undo2,
      SquareStack,
      Clock3,
      ChevronDown,
      ChevronUp,
      ArrowDownToLine,
      AlertTriangle,
      MapPin,
      Star,
      ShieldAlert,
      Move,
      CircleDot,
      Binoculars,
      Backpack,
      Warehouse,
      MousePointerClick,
      Flag,
      VolumeOff,
    },
  })
export const art = [
  '<path fill="#966128" d="M4 19h20v10Q14 35 4 29z"/><path fill="#eaa638" d="M4 20h20v6Q14 31 4 26z"/><ellipse fill="#ffdb6d" cx="14" cy="20" rx="10" ry="4"/><path fill="#b97a24" d="M12 8h20v13Q22 28 12 21z"/><path fill="none" stroke="#f2b13b" stroke-width="3" d="M12 11q10 5 20 0m-20 5q10 5 20 0"/><ellipse fill="#f4c449" cx="22" cy="8" rx="10" ry="4"/><ellipse fill="#d59630" cx="22" cy="8" rx="6" ry="2"/>',
  '<g transform="rotate(32 18 18)"><path fill="#865031" d="M6 5h10v25H6zm12 0h10v25H18z"/><path fill="#bf824c" d="M6 5h4v25H6zm12 0h4v25H18z"/><path fill="#633a24" d="M14 7h2v21h-2zm12 0h2v22h-2z"/><path fill="#b27542" d="M12 1h10v24H12z"/><path fill="#df9f62" d="M12 1h3v24h-3z"/><g fill="#efbc7c" stroke="#5c3722" stroke-width="1.5"><circle cx="11" cy="30" r="5"/><circle cx="23" cy="30" r="5"/><circle cx="17" cy="24" r="5"/></g></g>',
  '<path fill="#777f84" d="M1 25 8 10 19 6 32 13 35 26 24 31 9 30z"/><path fill="#b8c0bc" d="M1 25 8 10 19 6 23 14 11 23z"/><path fill="#555f66" d="m23 14 9-1 3 13-11 5-4-9z"/><path fill="#909a9b" d="M13 27 21 17 31 21 28 32 18 33z"/><path fill="#cfd4d0" d="m13 27 8-10 10 4-8 4z"/>',
  '<g transform="rotate(32 18 18)" fill="#eebc58"><path d="M17 10Q12 4 18 0q5 5-1 10m0 1v24h2V11z"/><path id="leaves" d="M16 17Q7 16 10 7q6 1 6 10m0 7Q7 23 9 15q6 1 7 9m0 7Q7 30 9 22q6 1 7 9"/><use href="#leaves" transform="translate(36) scale(-1 1)" fill="#c6822a"/></g>',
  '<path fill="#80988c" d="M0 28q0-9 10-9t10 9z"/><circle cx="10" cy="13" r="5" fill="#afbfab"/><path fill="#d4d7bd" d="M10 32q0-11 12-11t12 11z"/><circle cx="22" cy="13" r="7" fill="#ecdec2"/><path fill="#9f7440" d="M13 12q1-9 9-9t9 9z"/><path fill="#eaba63" d="M12 11h20v3H12zm8-9h4v7h-4z"/>',
].map((a) => '<svg viewBox="0 0 36 36" class="resicon">' + a + '</svg>')
const material = (path) => '<svg viewBox="0 0 36 36" class="resicon">' + path + '</svg>'
art[R.steel] = material(
  '<path d="M2 23 21 10 34 14 14 29Z" fill="#535e64"/><path d="M2 23 14 29 14 34 2 28Z" fill="#98a7ac"/><path d="M14 29 34 14 34 20 14 34Z" fill="#3c474d"/><path d="M6 11 23 1 34 5 16 17Z" fill="#becace"/><path d="M6 11 16 17 16 24 6 18Z" fill="#92a0a8"/><path d="M16 17 34 5 34 12 16 24Z" fill="#66767c"/>',
)
art[R.fuel] = material(
  '<path d="M6 6H12V2h12v4h4l3 4v20l-2 3H6l-3-3V11Z" fill="#aa432a"/><path fill="#1b2323" d="M15 4h6v3h-6z"/><path stroke="#ed9262" stroke-width="2" d="m7 13 19 15m0-15L7 28M4 11h24"/><path d="m25 3 6 3-2 4-6-3z" fill="#e7b390"/>',
)
art[R.ammo] = material(
  '<g transform="rotate(23 18 18)">' +
    [0, 9, 18]
      .map(
        (x) =>
          `<g transform="translate(${x})"><path d="M6 14V9L9 1l3 8v5Z" fill="#d4824b"/><path fill="#d4a043" d="M5 12h8v19H5z"/><path stroke="#ffe3a3" stroke-width="2" d="M7 13v16M5 30h8"/></g>`,
      )
      .join('') +
    '</g>',
)
art[R.shells] = material(
  '<g transform="rotate(25 18 18)"><circle cx="12" cy="7" r="5" fill="none" stroke="#c1c9bb" stroke-width="2"/><rect x="13" y="3" width="9" height="9" rx="2" fill="#bda47a"/><rect x="7" y="10" width="21" height="24" rx="9" fill="#859364"/><path d="M20 4h6l5 17M9 17h17M8 25h20M14 12v20M21 12v20" stroke="#364436" stroke-width="2" fill="none"/></g>',
)
art[R.power] = material(
  '<path fill="#e0ae41" d="M20 2 6 20h10l-4 14 18-21H19L25 2z"/><path fill="#ffde7d" d="M20 2 6 20h11l-5 14 12-18H15L25 2z"/>',
)

export const amount = (g, id, n) =>
  `<span title="${resources[id]}" class="${g.s[id] < n ? 'short' : ''}">${art[id]}${n}</span>`
export function cost(g, k, upgrade = false) {
  return prices(g, k, upgrade)
    .map(([id, n]) => amount(g, id, n))
    .join('')
}
export function initHUD(g, world) {
  document.body.insertAdjacentHTML(
    'beforeend',
    `
 <div id="vignette"></div><div id="marquee" hidden></div>
 <header class="panel">
   <button id="title" data-open="setup" title="Choose a map or start a new run"><img src="${document.querySelector('link[rel=icon]').href}" alt=""><span>LASTLIGHT</span></button>
   <div id="stock">${resourceIds.map((i) => `<button class="resource" data-open="supplies" data-id="${i}">${art[i]}<div><b></b><small>${resources[i]}</small></div></button>`).join('')}</div>
   <div id="time"><button id="pause" title="Pause or resume [Space]"></button>${[1, 2, 3].map((n) => `<button data-speed="${n}">${n}×</button>`).join('')}</div>
   <nav><button id="guide" data-open="guide" title="Field manual [H]">${icon('book-open')}</button><button id="sound" title="Mute sound" aria-label="Sound" aria-pressed="true">${icon('volume-2')}</button><button id="menu" data-open="menu" title="Game menu [Esc]">${icon('settings')}</button></nav>
 </header>
 <div id="day" class="panel">
  <div class="row"><span id="phase"></span><b>DAY <span id="dayNum">01</span></b><small id="total"></small><strong id="clock"></strong></div>
  <div class="meter"><div></div></div>
  <div class="row warning">${icon('skull')}<span id="horde"></span><strong id="timer"></strong></div>
  <button id="forecast" data-open="intel"></button>
  <div id="distress" hidden>
   <button id="locate" title="Locate the rescue signal [F]">${icon('radio')}<span></span>${icon('locate-fixed')}</button>
   <small id="escort-note"></small>
   <button id="assign"></button>
  </div>
  <button id="blackout" data-open="supplies" hidden></button>
  <button id="losses" hidden title="Repair or rebuild [J]">${icon('wrench')}<span></span><small>J</small></button>
  <div id="crews"></div><div id="noise-status" hidden></div>
  <div id="cover-panel" hidden><strong id="cover-status"></strong>
   <div class="cover-key"><span>1 gun</span><span>Overlap</span><span>Gap ×</span></div>
   <button id="next-gap" title="Locate the next uncovered approach"></button>
   <button id="fire-control" data-open="batteries">Set targeting</button>
  </div>
 </div>
 <div id="operations">
  <div id="links" class="panel">
   <button id="catalog" data-open="catalog" title="Catalog [K]" aria-label="Catalog">${icon('square-stack')}<span>Catalog</span></button>
   <button data-open="research" title="Research [T]">${icon('flask-conical')}<span>Research</span><b id="studies"></b></button>
   <button data-open="armory" title="Armory [I]">${icon('boxes')}<span>Armory</span></button>
   <button data-open="market" title="Trade [M]">${icon('hand-coins')}<span>Trade</span></button>
  </div>
  <button id="objective" data-open="intel"></button>
  <div id="alerts"></div>
 </div>
 <div id="mini" class="panel"><canvas id="radar" width="440" height="300" aria-label="Tactical map" title="Click to jump · Pan at screen edges, with WASD or with middle-drag"></canvas><button hidden id="charted" data-open="intel" title="Map charted · Open field report">${icon('map')}<span></span></button>
 <span id="fps" hidden></span>
 <div id="performance" hidden></div>
 <div id="angles" class="panel" aria-label="Camera angles" hidden>
 ${[
   ['left', 'Turn left [', 'rotate-ccw'],
   ['right', 'Turn right ]', 'rotate-cw'],
   ['lower', 'Lower camera ,', 'arrow-down'],
   ['raise', 'Raise camera .', 'arrow-up'],
   ['restore', 'Reset angle and zoom [0]', 'focus'],
   ['hide', 'Hide controls [F4] · Tap map to return', 'scan'],
 ]
   .map(
     ([action, title, glyph]) =>
       `<button data-view="${action}" title="${title}" aria-label="${title}">${icon(glyph)}</button>`,
   )
   .join('')}
 </div>
 <div class="controls panel"><button id="orbit" aria-controls="angles" aria-expanded="false" title="Camera · Alt + drag" aria-label="Camera angles" hidden>${icon('orbit')}</button><button id="plus" title="Zoom in">${icon('plus')}</button><button id="minus" title="Zoom out">${icon('minus')}</button><button id="center" title="Center colony [Home]">${icon('locate-fixed')}</button><button id="repairAll" title="Repair or rebuild by day [J]">${icon('wrench')}</button></div></div>
 <div id="dock">
  <div id="context" hidden class="panel"></div>
  <div class="panel" id="drawer">
   <div id="tabs">${tabs.map(([name], i) => `<button data-tab="${i}">${name}</button>`).join('')}<button id="clearland" title="Clear trees and rubble [B]" aria-label="Clear land" aria-pressed="false">${icon('pickaxe')}</button><button id="cover" title="Gun coverage [U]" aria-label="Gun coverage" aria-pressed="false">${icon('shield')}</button><button id="noise" title="Show noise [N]" aria-label="Noise overlay" aria-pressed="false">${icon('audio-lines')}</button><button id="fold" title="Collapse construction">${icon('chevron-down')}</button></div>
   <div id="build"></div>
  </div>
 </div>
 <div id="commands">
  <div id="groups" class="panel"><button id="rally" title="Select all troops [R]">${icon('users')}<span></span></button>${[1, 2, 3, 4].map((i) => `<button data-team="${i}" title="Assign or recall group ${i}">${i}</button>`).join('')}</div>
  <div id="actions" class="panel">${tools.map(([id, name, key, graphic], i) => `<button id="${id}" data-support="${i}" aria-label="${name} [${key}]"><kbd>${key}</kbd><img draggable="false" src="${world.portrait(supportArt[i])}" alt=""><span>${name}</span><em></em></button>`).join('')}</div>
 </div>
 <div id="transport"><button id="start">${icon('play')}<span>Start day</span><kbd>Space</kbd></button>
 <button id="skip" class="panel" hidden>${icon('fast-forward')} Call horde</button>
 <button id="run" data-open="setup" class="panel">${icon('map')}<span></span>${icon('chevron-down')}</button>
 <button id="situations" class="panel" data-open="scenarios" title="Play a scenario [O]">${icon('radio')}Scenarios</button>
 </div>
 <div id="feedback">
 <div id="radio-call" hidden role="status">${icon('radio')}<span></span></div>
 <div id="notice" hidden role="status"></div>
 </div>
 <div id="tooltip" class="panel" hidden></div>
 <div id="dialog" role="dialog" aria-modal="true" hidden><section class="panel"></section></div>
 <input id="import" type="file" accept=".json" hidden>`,
  )
  paint()
}
export function renderTab(world, index) {
  const build = $('#build')
  build.innerHTML = tabs[index][1]
    .map(
      (k, i) =>
        `<button data-kind="${k}" aria-label="${names[k]} [${i + 1}]"><kbd>${i + 1}</kbd><img draggable="false" src="${world.pictures[k]}" alt=""><span>${names[k]}</span><i class="lock">${icon('lock-keyhole')}</i></button>`,
    )
    .join('')
  document
    .querySelectorAll('[data-tab]')
    .forEach((btn) => btn.classList.toggle('active', +btn.dataset.tab === index))
  paint()
}
