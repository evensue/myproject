const STORAGE_KEY = 'lushun.map-agent.v1'

export function isDesktopApp() {
  return Boolean(window.lushunApp?.isElectron)
}

export function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function persistState(state) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        input: state.input,
        roundtrip: state.roundtrip,
        fixStart: state.fixStart,
      }),
    )
  } catch {
    // ignore quota / private mode
  }
}

export async function getDesktopInfo() {
  if (!isDesktopApp()) return null
  try {
    return await window.lushunApp.getInfo()
  } catch {
    return null
  }
}

export async function exportRouteText(content, defaultPath = '路順路線.txt') {
  if (isDesktopApp() && window.lushunApp.saveTextFile) {
    return window.lushunApp.saveTextFile({ defaultPath, content })
  }

  // Browser fallback: download
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = defaultPath
  a.click()
  URL.revokeObjectURL(url)
  return { ok: true, filePath: defaultPath }
}

export function subscribeDesktopMenus({ onExport, onClear }) {
  if (!isDesktopApp()) return () => {}

  const offExport = window.lushunApp.onMenuExport?.(onExport)
  const offClear = window.lushunApp.onMenuClear?.(onClear)

  return () => {
    offExport?.()
    offClear?.()
  }
}

export function buildRouteExportText({ places, routeMeta, formatDistance, formatDuration }) {
  const lines = ['路順 AI 路線規劃', '================', '']

  if (routeMeta) {
    lines.push(`總距離：${formatDistance(routeMeta.distanceMeters)}`)
    lines.push(`預估時間：${formatDuration(routeMeta.durationSeconds)}`)
    lines.push('')
  }

  lines.push('建議順序：')
  places.forEach((p) => {
    lines.push(`${p.stopNumber || ''}. ${p.name || p.query}`)
    if (p.lat != null && p.lon != null) {
      lines.push(`   (${p.lat.toFixed(5)}, ${p.lon.toFixed(5)})`)
    }
  })

  lines.push('')
  lines.push(`匯出時間：${new Date().toLocaleString('zh-TW')}`)
  return lines.join('\n')
}
