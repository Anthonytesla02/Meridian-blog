import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF9F5] text-[#141413] flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full border border-[#E5E0D8] bg-white p-8">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] mb-2">System Notice</p>
            <h1 className="font-serif text-2xl font-semibold mb-3">Unable to load this section</h1>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              A data or permission issue interrupted rendering. Reload the page or return to the homepage.
            </p>
            <div className="flex items-center gap-4">
              <a
                href="/"
                className="px-4 py-2 text-sm font-medium bg-[#141413] text-white hover:bg-[#292524] transition-colors"
              >
                Return Home
              </a>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium border border-[#D6CEBE] text-[#141413] hover:bg-[#F5F2EC] transition-colors"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
