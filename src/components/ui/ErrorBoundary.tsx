import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { captureFrontendError } from '../../services/errorMonitoringService';
import { WjgButton } from './primitives/WjgButton';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  moduleName?: string;
  userRole?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Error capturado en subárbol de React:', error, errorInfo);
    void captureFrontendError({
      source: 'error_boundary',
      severity: 'fatal',
      module: this.props.moduleName,
      role: this.props.userRole,
      error,
      componentStack: errorInfo.componentStack || undefined
    });
    this.setState({ error, errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{
          maxWidth: '560px',
          margin: '40px auto',
          padding: '28px 24px',
          borderRadius: '16px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--wjg-tone-danger-border)',
          backdropFilter: 'blur(16px)',
          textAlign: 'center',
          color: 'var(--text-main)',
          boxShadow: 'var(--shadow-lg)'
        }}>
          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            background: 'var(--wjg-tone-danger-bg)',
            border: '1px solid var(--wjg-tone-danger-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px auto',
            color: 'var(--wjg-tone-danger-text)'
          }}>
            <AlertTriangle size={28} />
          </div>

          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 8px 0', color: 'var(--wjg-tone-danger-text)' }}>
            {this.props.fallbackTitle || 'Ocurrió un error al cargar esta sección'}
          </h3>

          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '16px' }}>
            Se interceptó un fallo en tiempo de ejecución para proteger el estado de la aplicación.
          </p>

          {import.meta.env.DEV && this.state.error ? (
            <div style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '10px 14px',
              marginBottom: '20px',
              textAlign: 'left',
              fontFamily: 'monospace',
              fontSize: '0.75rem',
              color: 'var(--wjg-tone-danger-text)',
              overflowX: 'auto',
              maxHeight: '120px'
            }}>
              {this.state.error.message || String(this.state.error)}
            </div>
          ) : (
            <div style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '10px 14px',
              marginBottom: '20px',
              fontSize: '0.78rem',
              color: 'var(--text-muted)'
            }}>
              Puedes reintentar cargar esta sección o recargar la aplicación. Código de referencia: WJG-ERR-UI
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <WjgButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              onClick={this.handleReset}
            >
              Reintentar Sección
            </WjgButton>

            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Home size={14} />}
              onClick={this.handleReload}
            >
              Recargar Plataforma
            </WjgButton>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
