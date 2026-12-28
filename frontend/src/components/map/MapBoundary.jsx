import { Component } from 'react'
import MapUnavailable from './MapUnavailable'

/** 지도 코드를 못 받거나 그리다 실패해도 도착 정보가 있는 나머지 화면은 남긴다. */
export default class MapBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className={`relative bg-surface-3 ${this.props.className}`}>
        <MapUnavailable />
        {this.props.overlay}
      </div>
    )
  }
}
