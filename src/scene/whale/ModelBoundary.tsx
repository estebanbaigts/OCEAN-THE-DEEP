import { Component, type ReactNode } from 'react'

interface Props {
  fallback: ReactNode
  children: ReactNode
}

/** A broken or unsupported model file must never take the film down with it. */
export class ModelBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn('External whale model could not be used, keeping the procedural one.', error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
