import { Component, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '2rem', maxWidth: 600, margin: '0 auto', fontFamily: 'sans-serif' }}>
          <h2 style={{ color: '#dc2626' }}>Terjadi Error</h2>
          <pre style={{ background: '#f1f5f9', padding: '1rem', borderRadius: 8, fontSize: 13, overflow: 'auto' }}>
            {this.state.error.message}
          </pre>
        </div>
      )
    }
    return this.props.children
  }
}
