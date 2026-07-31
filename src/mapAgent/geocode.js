const PHOTON_URL = 'https://photon.komoot.io/api/'

/**
 * Geocode a single address string via Photon (OpenStreetMap).
 * Prefers Taiwan / Chinese results when possible.
 */
export async function geocodeAddress(query) {
  const url = new URL(PHOTON_URL)
  url.searchParams.set('q', query)
  url.searchParams.set('limit', '8')
  // Bias toward Taiwan for Traditional Chinese use cases
  url.searchParams.set('lat', '25.033')
  url.searchParams.set('lon', '121.565')

  const res = await fetch(url.toString())
  if (!res.ok) {
    throw new Error(`地理編碼失敗（${res.status}）`)
  }

  const data = await res.json()
  const features = data.features || []
  if (features.length === 0) {
    throw new Error(`找不到地址：${query}`)
  }

  // Prefer Taiwan results, then exact-ish name matches
  const ranked = [...features].sort((a, b) => scoreFeature(b, query) - scoreFeature(a, query))
  const best = ranked[0]
  const [lon, lat] = best.geometry.coordinates
  const props = best.properties || {}

  return {
    query,
    name: formatPlaceName(props, query),
    lat,
    lon,
    country: props.country,
    city: props.city || props.county || props.state,
  }
}

export async function geocodeMany(addresses, { onProgress } = {}) {
  const results = []
  const errors = []

  for (let i = 0; i < addresses.length; i += 1) {
    const address = addresses[i]
    onProgress?.({ index: i, total: addresses.length, address })
    try {
      // Photon asks for ~1 req/sec courtesy; small delay between calls
      if (i > 0) {
        await sleep(350)
      }
      const place = await geocodeAddress(address)
      results.push({ ...place, id: `p-${i}-${Date.now()}`, order: i })
    } catch (err) {
      errors.push({ address, message: err.message || String(err) })
    }
  }

  return { results, errors }
}

function scoreFeature(feature, query) {
  const p = feature.properties || {}
  let score = 0
  if (p.countrycode === 'TW' || p.country === 'Taiwan' || p.country === '台灣' || p.country === '臺灣') {
    score += 50
  }
  const hay = `${p.name || ''} ${p.street || ''} ${p.city || ''} ${p.state || ''}`.toLowerCase()
  const needle = query.toLowerCase()
  if (hay.includes(needle) || needle.includes((p.name || '').toLowerCase())) score += 20
  if (p.osm_value === 'house' || p.osm_key === 'place') score += 5
  return score
}

function formatPlaceName(props, fallback) {
  const parts = [
    props.name,
    props.street,
    props.district,
    props.city || props.county,
    props.state,
  ].filter(Boolean)

  const unique = [...new Set(parts)]
  return unique.length ? unique.join('，') : fallback
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
