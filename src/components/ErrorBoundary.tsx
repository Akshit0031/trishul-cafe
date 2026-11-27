import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error;
      }
    } catch {
      // Non-JSON error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F5EC] text-[#243D30] px-4">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#243D30]/15 p-7 text-center shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#8C3B2B]/10 text-[#8C3B2B] flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#243D30]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#765C48] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Trishul Cafe</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
