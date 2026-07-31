const OSRM_BASE = 'https://router.project-osrm.org'

/**
 * Optimize stop order with OSRM Trip (TSP), then return geometry + steps.
 * Falls back to nearest-neighbor + 2-opt (haversine) if Trip fails.
 */
export async function planRoute(places, options = {}) {
  const {
    roundtrip = false,
    fixStart = true,
  } = options

  if (places.length < 2) {
    throw new Error('至少需要兩個地址才能規劃路線')
  }

  try {
    return await planWithOsrmTrip(places, { roundtrip, fixStart })
  } catch {
    return planWithHeuristic(places, { roundtrip, fixStart })
  }
}

async function planWithOsrmTrip(places, { roundtrip, fixStart }) {
  const coords = places.map((p) => `${p.lon},${p.lat}`).join(';')
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'false',
    annotations: 'false',
    roundtrip: String(roundtrip),
  })

  if (!roundtrip) {
    params.set('source', fixStart ? 'first' : 'any')
    params.set('destination', 'any')
  }

  const url = `${OSRM_BASE}/trip/v1/driving/${coords}?${params}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`OSRM trip ${res.status}`)

  const data = await res.json()
  if (data.code !== 'Ok' || !data.trips?.[0]) {
    throw new Error(data.message || 'OSRM trip failed')
  }

  const trip = data.trips[0]
  const waypointOrder = data.waypoints
    .map((wp, idx) => ({ idx, order: wp.waypoint_index }))
    .sort((a, b) => a.order - b.order)
    .map((w) => w.idx)

  const orderedPlaces = waypointOrder.map((i, order) => ({
    ...places[i],
    stopNumber: order + 1,
  }))

  return {
    orderedPlaces,
    path: trip.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
    distanceMeters: trip.distance,
    durationSeconds: trip.duration,
    method: 'osrm-trip',
  }
}

function planWithHeuristic(places, { roundtrip, fixStart }) {
  const n = places.length
  const dist = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : haversine(places[i], places[j]))),
  )

  let order = nearestNeighborOrder(dist, fixStart ? 0 : null)
  order = twoOpt(order, dist)

  if (roundtrip && order[order.length - 1] !== order[0]) {
    // path closes conceptually; geometry still goes through stops once
  }

  const orderedPlaces = order.map((i, stop) => ({
    ...places[i],
    stopNumber: stop + 1,
  }))

  // Straight-line path as fallback visualization; still readable on map
  const path = orderedPlaces.map((p) => [p.lat, p.lon])
  if (roundtrip && path.length) path.push(path[0])

  let distanceMeters = 0
  for (let i = 0; i < order.length - 1; i += 1) {
    distanceMeters += dist[order[i]][order[i + 1]]
  }
  if (roundtrip) distanceMeters += dist[order[order.length - 1]][order[0]]

  // Rough driving estimate ~35 km/h average urban
  const durationSeconds = (distanceMeters / 1000 / 35) * 3600

  return {
    orderedPlaces,
    path,
    distanceMeters,
    durationSeconds,
    method: 'heuristic',
  }
}

function nearestNeighborOrder(dist, startIndex) {
  const n = dist.length
  const start = startIndex ?? pickFarthestPairStart(dist)
  const visited = new Set([start])
  const order = [start]

  while (order.length < n) {
    const last = order[order.length - 1]
    let best = -1
    let bestD = Infinity
    for (let j = 0; j < n; j += 1) {
      if (!visited.has(j) && dist[last][j] < bestD) {
        bestD = dist[last][j]
        best = j
      }
    }
    visited.add(best)
    order.push(best)
  }
  return order
}

function pickFarthestPairStart(dist) {
  let max = -1
  let start = 0
  for (let i = 0; i < dist.length; i += 1) {
    for (let j = i + 1; j < dist.length; j += 1) {
      if (dist[i][j] > max) {
        max = dist[i][j]
        start = i
      }
    }
  }
  return start
}

function twoOpt(order, dist) {
  let improved = true
  const route = [...order]
  const n = route.length

  while (improved) {
    improved = false
    for (let i = 1; i < n - 1; i += 1) {
      for (let k = i + 1; k < n; k += 1) {
        const a = route[i - 1]
        const b = route[i]
        const c = route[k]
        const d = k + 1 < n ? route[k + 1] : null
        const before = dist[a][b] + (d == null ? 0 : dist[c][d])
        const after = dist[a][c] + (d == null ? 0 : dist[b][d])
        if (after + 1e-6 < before) {
          reverseRange(route, i, k)
          improved = true
        }
      }
    }
  }
  return route
}

function reverseRange(arr, i, k) {
  while (i < k) {
    const tmp = arr[i]
    arr[i] = arr[k]
    arr[k] = tmp
    i += 1
    k -= 1
  }
}

export function haversine(a, b) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(meters) {
  if (meters < 1000) return `${Math.round(meters)} 公尺`
  return `${(meters / 1000).toFixed(1)} 公里`
}

export function formatDuration(seconds) {
  const mins = Math.round(seconds / 60)
  if (mins < 60) return `約 ${mins} 分鐘`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m ? `約 ${h} 小時 ${m} 分鐘` : `約 ${h} 小時`
}
