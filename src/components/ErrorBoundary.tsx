import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0A0A0B] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center">
            <h1 className="font-wordmark italic text-2xl font-semibold mb-2">PEDI(^_^)</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
              Something went wrong while loading this view. Try refreshing the page.
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-500 break-words mb-6 font-mono bg-zinc-50 dark:bg-zinc-900 p-3 rounded-lg text-left max-h-32 overflow-auto">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
