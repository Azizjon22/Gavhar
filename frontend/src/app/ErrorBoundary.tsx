import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportClientError } from '@/lib/report-error';

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
}

/**
 * React render paytidagi kutilmagan xatoni ushlaydi: xato-xabarchi botга yuboradi
 * va butun ilova «oq ekran» bo'lib qolmasligi uchun oddiy fallback ko'rsatadi.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportClientError(
      `React: ${error.message}`,
      `${error.stack ?? ''}\n--- component ---${info.componentStack ?? ''}`,
    );
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#0c0f0e',
          color: '#e8ece9',
        }}
      >
        <div style={{ fontSize: 40 }}>⚠️</div>
        <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Kutilmagan xatolik yuz berdi</h1>
        <p style={{ maxWidth: 360, color: '#9aa8a1', margin: 0, lineHeight: 1.5 }}>
          Sahifada muammo chiqdi. Iltimos, sahifani yangilang. Muammo takrorlansa — bizga xabar
          beriladi.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: 8,
            padding: '10px 22px',
            borderRadius: 10,
            border: 'none',
            background: '#0f4c3a',
            color: '#fff',
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          Sahifani yangilash
        </button>
      </div>
    );
  }
}
