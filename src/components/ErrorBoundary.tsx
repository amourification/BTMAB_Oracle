import React from "react";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-4">
            <h1 className="text-2xl font-bold text-red-500">Oracle Disturbance</h1>
            <p className="text-white/60 text-sm">
              The sorcerer encountered an unexpected magical anomaly.
            </p>
            <pre className="bg-white/5 p-4 rounded-lg text-[10px] text-left overflow-auto max-h-40 text-red-400">
              {this.state.error?.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="bg-white text-black px-6 py-2 rounded-full font-bold text-sm hover:bg-orange-500 hover:text-white transition-all"
            >
              Reset Oracle
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
