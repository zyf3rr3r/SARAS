import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#F6F7FB] p-4 text-[#1D2433]">
          <div role="alert" className="flex w-full max-w-xl flex-col items-start rounded-2xl border border-[#E4E7EE] bg-white p-6 sm:p-8">
            <AlertTriangle
              size={32}
              className="mb-5 shrink-0 text-[#D92D20]"
            />
            <h1 className="text-xl font-bold">This page could not be displayed</h1>
            <p className="mt-2 text-sm leading-6 text-[#475467]">Your work may still be saved. Reload the page to try again.</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 flex min-h-11 items-center gap-2 rounded-lg bg-[#2A4AA8] px-5 text-sm font-semibold text-white hover:bg-[#1E3576] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3576]"
            >
              <RotateCcw size={16} />
              Reload Page
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
