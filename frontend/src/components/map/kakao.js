const KEY = import.meta.env.VITE_KAKAO_JS_APP_KEY
let loading = null

/** 카카오 지도 SDK 를 한 번만 받는다. 실패하면 다음 호출에서 다시 시도한다. */
export function loadKakaoMaps() {
  if (window.kakao?.maps?.Map) return Promise.resolve(window.kakao.maps)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    if (!KEY) {
      reject(new Error('지도 키가 없다'))
      return
    }
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KEY}&autoload=false`
    script.async = true
    script.onload = () => (window.kakao?.maps ? window.kakao.maps.load(() => resolve(window.kakao.maps)) : reject(new Error('지도 SDK 가 비어 있다')))
    script.onerror = () => {
      script.remove()
      reject(new Error('지도 SDK 를 받지 못했다'))
    }
    document.head.appendChild(script)
  }).catch((e) => {
    loading = null
    throw e
  })
  return loading
}

/** 오버레이용 DOM. 글자는 textContent 로만 넣는다. */
export function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  for (const c of children) {
    if (c == null) continue
    node.append(typeof c === 'string' ? document.createTextNode(c) : c)
  }
  return node
}

const BUS_ICON = 'M7 3h10a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2v2h-3v-2H9v2H6v-2a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3zm-1 4v5h12V7H6zm2 8.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'

export function busIcon() {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', BUS_ICON)
  path.setAttribute('fill-rule', 'evenodd')
  svg.append(path)
  return svg
}
