import React from 'react';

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
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#050b12] text-slate-100 flex items-center justify-center p-6">
          <section className="max-w-lg w-full bg-[#0a1624] border border-sky-200/20 rounded-xl p-6 space-y-4">
            <h1 className="text-xl font-semibold text-slate-100">
              Explorer Recovery Mode
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              The 3D exploration viewport encountered an unexpected interruption. Your local expedition progress remains preserved in browser storage.
            </p>
            <p className="text-xs font-mono-tabular text-amber-300 bg-slate-950/70 p-3 rounded border border-slate-800">
              {this.state.message}
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
              >
                Reload Explorer
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
