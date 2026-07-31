import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

function createNumberIcon(number, kind = 'stop') {
  const colors = {
    start: { bg: '#0F766E', ring: '#99F6E4' },
    end: { bg: '#C2410C', ring: '#FDBA74' },
    stop: { bg: '#1E3A5F', ring: '#93C5FD' },
  }
  const c = colors[kind] || colors.stop

  return L.divIcon({
    className: 'route-marker',
    html: `<div class="route-marker__pin" style="--pin-bg:${c.bg};--pin-ring:${c.ring}">${number}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  })
}

function FitBounds({ places, path }) {
  const map = useMap()

  useEffect(() => {
    const points = []
    places.forEach((p) => points.push([p.lat, p.lon]))
    path.forEach((p) => points.push(p))
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 14)
      return
    }
    map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 14 })
  }, [map, places, path])

  return null
}

export default function MapView({ places = [], path = [] }) {
  const center = useMemo(() => {
    if (places.length) return [places[0].lat, places[0].lon]
    return [25.033, 121.5654] // Taipei default
  }, [places])

  return (
    <MapContainer
      center={center}
      zoom={12}
      className="map-canvas"
      zoomControl={false}
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
      />

      {path.length > 1 && (
        <Polyline
          positions={path}
          pathOptions={{
            color: '#0F766E',
            weight: 5,
            opacity: 0.9,
            lineJoin: 'round',
            lineCap: 'round',
          }}
        />
      )}

      {places.map((place, index) => {
        const num = place.stopNumber || index + 1
        const kind =
          index === 0 ? 'start' : index === places.length - 1 ? 'end' : 'stop'
        return (
          <Marker
            key={place.id || `${place.lat}-${place.lon}-${index}`}
            position={[place.lat, place.lon]}
            icon={createNumberIcon(num, kind)}
          >
            <Popup>
              <strong>第 {num} 站</strong>
              <br />
              {place.name || place.query}
            </Popup>
          </Marker>
        )
      })}

      <FitBounds places={places} path={path} />
    </MapContainer>
  )
}
