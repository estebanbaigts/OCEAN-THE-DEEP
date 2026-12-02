import { Component, type ReactNode } from 'react'

/** If a model cannot be loaded, the sea keeps playing instead of a blank page. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('The environment could not be loaded.', error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
