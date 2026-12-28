/** 지도 마커용 DOM. 글자는 textContent 로만 넣는다. */
export function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  for (const c of children) {
    if (c) node.append(typeof c === 'string' ? document.createTextNode(c) : c)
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
