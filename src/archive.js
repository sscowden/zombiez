// A full late siege can be over 1 MB of text. Keep the three player saves
// and automatic checkpoints separate from the localStorage quicksave.
import { stat as R, modes, difficulties, regionNames } from './sim.js'
import { serialize } from './saves.js'
import { prefs } from './preferences.js'
const manual = ['1', '2', '3']
const stale = 'That slot changed in another tab. Check the new save before replacing it.'

function connect() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('lastlight-colonies', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('slots', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(Error('blocked'))
    open.onsuccess = () => resolve(open.result)
  })
}

async function access(record, previous) {
  const db = await connect()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('slots', record ? 'readwrite' : 'readonly')
      const store = tx.objectStore('slots')
      const request = record ? store.get(record.id) : store.getAll()
      tx.onabort = () => reject(tx.error ?? Error(stale))
      tx.oncomplete = () => resolve(request.result)
      if (record)
        request.onsuccess = () => {
          // Compare and write in a single transaction so another window cannot
          // silently replace what the player thought was an empty or older slot.
          if (manual.includes(record.id) && previous !== request.result?.at) {
            tx.abort()
            return
          }
          store.put(record)
        }
    })
  } finally {
    db.close()
  }
}

export const checkpoint = (json) => access({ id: 'dawn', at: Date.now(), json })
export const waveCheckpoint = (json) => access({ id: 'dusk', at: Date.now(), json })

export function download(json, seed, day) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = 'lastlight-' + seed + '-day-' + day + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

function summary(record) {
  if (!record) return null
  try {
    const { s } = JSON.parse(record.json)
    if (
      !Array.isArray(s) ||
      !s.every(Number.isInteger) ||
      !regionNames[s[R.region]] ||
      !Number.isFinite(record.at)
    )
      return null
    const date = new Date(record.at).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
    const time = (s[9] ? 'Day ' : 'Night ') + s[8]
    const map = regionNames[s[R.region]]
    const pace = modes[s[R.mode]] + ' · ' + difficulties[s[R.difficulty]]
    const details = s[9] ? s[R.residents] + ' residents' : s[16].toLocaleString() + ' infected'
    return {
      seed: s[21],
      day: s[8],
      region: s[R.region],
      title: map + ' · ' + time,
      subtitle: pace + ' · ' + details,
      stamp: date + ' · Seed ' + s[21],
    }
  } catch {
    return null
  }
}

export async function mountArchive(list, g, load) {
  const feedback = list.closest('section').querySelector('.response')
  let records
  const render = async () => {
    records = await access()
    if (!list.isConnected) return
    list.replaceChildren()
    const slots = prefs.debug ? ['dusk', 'dawn', ...manual] : ['dawn', ...manual]
    for (const id of slots) {
      const record = records.find((e) => e.id === id)
      const details = summary(record)
      const row = document.createElement('article')
      row.dataset.slot = id
      const active = manual.includes(id)
      row.innerHTML = `<div class="thumbnail"></div><div class="description">
      <small>${active ? 'Slot ' + id : id === 'dusk' ? 'Last wave · Debug' : 'Latest dawn'}</small>
      <strong></strong><span></span><time></time></div><div class="archive-actions"></div>`
      const thumb = row.querySelector('.thumbnail')
      row.querySelector('strong').textContent =
        details?.title ?? (record ? 'Unreadable colony' : active ? 'Empty slot' : 'No checkpoint yet')
      row.querySelector('.description span').textContent =
        details?.subtitle ??
        (active
          ? ''
          : id === 'dusk'
            ? 'Reach dusk in a campaign with debug mode on'
            : 'Survive the first night of a campaign')
      if (details) {
        thumb.innerHTML = `<div class="landscape scene${details.region}"></div>`
        row.querySelector('time').textContent = details.stamp
      }
      function button(action, label) {
        const el = document.createElement('button')
        el.className = 'inline'
        el.textContent = label
        el.dataset.archive = action
        row.querySelector('.archive-actions').append(el)
      }
      if (details) {
        button('load', 'Load')
        button('export', 'Export')
      }
      if (!g.s[13] && active) button('save', record ? 'Replace' : 'Save here')
      list.append(row)
    }
  }
  try {
    await render()
  } catch {
    list.textContent =
      'Local slots are unavailable. Use Export save and Import save from the menu to keep your progress.'
    return
  }
  let armed = null
  list.onclick = async (e) => {
    const btn = e.target.closest('[data-archive]')
    if (!btn || list.inert) return
    const id = btn.closest('[data-slot]').dataset.slot
    const dest = records.find((item) => item.id === id)
    const action = btn.dataset.archive
    if (armed && armed !== btn) {
      armed.textContent = 'Replace'
      armed.classList.remove('confirm-replace')
      armed = null
      feedback.textContent = ''
    }
    if (action === 'export') {
      const details = summary(dest)
      if (details) download(dest.json, details.seed, details.day)
      return
    }
    if (action === 'load') {
      load({ json: dest.json })
      return
    }
    if (!manual.includes(id) || g.s[13]) return
    if (dest && armed !== btn) {
      feedback.textContent = 'Replace the colony in slot ' + id + '? Click Confirm to overwrite this save.'
      btn.textContent = 'Confirm'
      btn.classList.add('confirm-replace')
      armed = btn
      return
    }
    armed = null
    list.inert = true
    try {
      await access({ id, at: Date.now(), json: serialize(g) }, dest?.at)
      feedback.textContent = 'Colony saved in slot ' + id
    } catch (err) {
      feedback.textContent =
        err.message === stale ? stale : 'Could not write slot ' + id + '. Export a file from the menu.'
    }
    try {
      await render()
    } catch {
      list.textContent = 'Unable to read local slots. Reopen Saved colonies to retry.'
    }
    list.inert = false
  }
}
