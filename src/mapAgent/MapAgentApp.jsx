import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import { geocodeMany } from './geocode'
import {
  planRoute,
  formatDistance,
  formatDuration,
} from './optimizeRoute'
import './mapAgent.css'

const WELCOME = {
  id: 'welcome',
  role: 'agent',
  text: '你好，我是路順 AI。把要去的地址貼進來（每行一個），我會在地圖上標註，並幫你排出比較順的開車路線。',
}

const SAMPLE = [
  '台北車站',
  '台北101',
  '國立故宮博物院',
  '淡水老街',
  '九份老街',
].join('\n')

function parseAddresses(text) {
  return text
    .split(/[\n,，;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function makeMsg(role, text) {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text }
}

export default function MapAgentApp() {
  const [input, setInput] = useState(SAMPLE)
  const [messages, setMessages] = useState([WELCOME])
  const [places, setPlaces] = useState([])
  const [path, setPath] = useState([])
  const [routeMeta, setRouteMeta] = useState(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [roundtrip, setRoundtrip] = useState(false)
  const [fixStart, setFixStart] = useState(true)
  const chatEndRef = useRef(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, status])

  async function handlePlan() {
    const addresses = parseAddresses(input)
    if (addresses.length < 2) {
      setMessages((m) => [
        ...m,
        makeMsg('user', input.trim() || '（空白）'),
        makeMsg('agent', '請至少輸入兩個地址，我才能幫你排路線。'),
      ])
      return
    }

    setBusy(true)
    setMessages((m) => [
      ...m,
      makeMsg('user', `幫我規劃這 ${addresses.length} 個地點的路線：\n${addresses.map((a, i) => `${i + 1}. ${a}`).join('\n')}`),
      makeMsg('agent', '收到。我先把地址定位到地圖上，再計算最順的順序……'),
    ])
    setStatus('正在定位地址…')
    setPlaces([])
    setPath([])
    setRouteMeta(null)

    try {
      const { results, errors } = await geocodeMany(addresses, {
        onProgress: ({ index, total, address }) => {
          setStatus(`定位中（${index + 1}/${total}）：${address}`)
        },
      })

      if (results.length < 2) {
        const errText = errors.map((e) => `• ${e.address}：${e.message}`).join('\n')
        setMessages((m) => [
          ...m,
          makeMsg(
            'agent',
            `成功定位的地址不足兩個，無法規劃路線。\n${errText || '請確認地址是否正確。'}`,
          ),
        ])
        setBusy(false)
        setStatus('')
        return
      }

      setPlaces(results.map((p, i) => ({ ...p, stopNumber: i + 1 })))
      setStatus('正在優化路線順序…')

      const plan = await planRoute(results, { roundtrip, fixStart })
      setPlaces(plan.orderedPlaces)
      setPath(plan.path)
      setRouteMeta({
        distanceMeters: plan.distanceMeters,
        durationSeconds: plan.durationSeconds,
        method: plan.method,
      })

      const orderLines = plan.orderedPlaces
        .map((p) => `${p.stopNumber}. ${p.name || p.query}`)
        .join('\n')

      const warn =
        errors.length > 0
          ? `\n\n另外有 ${errors.length} 個地址沒找到：\n${errors.map((e) => `• ${e.address}`).join('\n')}`
          : ''

      const methodNote =
        plan.method === 'osrm-trip'
          ? '路線依實際道路距離優化。'
          : '道路服務暫時不可用，已改用直線距離估算順序。'

      setMessages((m) => [
        ...m,
        makeMsg(
          'agent',
          [
            `規劃完成。建議行駛順序如下：`,
            orderLines,
            '',
            `總距離 ${formatDistance(plan.distanceMeters)}，預估耗時 ${formatDuration(plan.durationSeconds)}。`,
            methodNote,
            fixStart ? '已固定以你輸入的第一個地址作為起點。' : '起點已一併納入優化。',
            roundtrip ? '已設定為回到起點的環狀行程。' : '單程，不強制回到起點。',
            warn,
          ]
            .filter(Boolean)
            .join('\n'),
        ),
      ])
    } catch (err) {
      setMessages((m) => [
        ...m,
        makeMsg('agent', `規劃失敗：${err.message || String(err)}。請稍後再試，或簡化地址名稱。`),
      ])
    } finally {
      setBusy(false)
      setStatus('')
    }
  }

  function handleClear() {
    setPlaces([])
    setPath([])
    setRouteMeta(null)
    setMessages([WELCOME])
    setStatus('')
  }

  return (
    <div className="map-agent">
      <div className="map-agent__stage">
        <MapView places={places} path={path} />
        <div className="map-agent__brand">
          <span className="map-agent__mark">路順</span>
          <span className="map-agent__tag">AI Route Agent</span>
        </div>
        {routeMeta && (
          <div className="map-agent__stats" aria-live="polite">
            <span>{formatDistance(routeMeta.distanceMeters)}</span>
            <span className="map-agent__dot" />
            <span>{formatDuration(routeMeta.durationSeconds)}</span>
            <span className="map-agent__dot" />
            <span>{places.length} 站</span>
          </div>
        )}
      </div>

      <aside className="map-agent__panel">
        <header className="panel__head">
          <h1>路順 AI</h1>
          <p>貼上地址，標註地圖，排出順暢路線。</p>
        </header>

        <div className="panel__chat" role="log" aria-label="Agent 對話">
          {messages.map((msg) => (
            <div key={msg.id} className={`bubble bubble--${msg.role}`}>
              {msg.role === 'agent' && <span className="bubble__who">路順</span>}
              <pre className="bubble__text">{msg.text}</pre>
            </div>
          ))}
          {status && (
            <div className="bubble bubble--agent bubble--typing">
              <span className="bubble__who">路順</span>
              <p className="bubble__text">{status}</p>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="panel__composer">
          <label className="sr-only" htmlFor="addresses">
            地址列表
          </label>
          <textarea
            id="addresses"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={'每行一個地址，例如：\n台北車站\n台北101\n淡水老街'}
            rows={6}
            disabled={busy}
          />

          <div className="panel__options">
            <label className="opt">
              <input
                type="checkbox"
                checked={fixStart}
                onChange={(e) => setFixStart(e.target.checked)}
                disabled={busy}
              />
              固定第一個為起點
            </label>
            <label className="opt">
              <input
                type="checkbox"
                checked={roundtrip}
                onChange={(e) => setRoundtrip(e.target.checked)}
                disabled={busy}
              />
              回到起點
            </label>
          </div>

          <div className="panel__actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleClear}
              disabled={busy}
            >
              清除
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handlePlan}
              disabled={busy}
            >
              {busy ? '規劃中…' : '規劃最順路線'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
