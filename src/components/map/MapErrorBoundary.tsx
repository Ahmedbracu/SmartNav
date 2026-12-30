"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: React.ReactNode;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Error boundary for WebGL-dependent components (MapLibre).
 * Catches runtime WebGL/canvas errors and shows a graceful fallback
 * instead of crashing the entire page.
 */
export default class MapErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || "An unknown error occurred",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[MapErrorBoundary]", error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-[300px] rounded-2xl bg-gradient-to-br from-[#FEF2F2] to-[#FEE2E2] flex items-center justify-center p-8">
          <div className="text-center max-w-sm">
            <div className="w-14 h-14 rounded-2xl bg-[#D93025]/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-7 h-7 text-[#D93025]" />
            </div>
            <h3 className="font-bold text-[#202124] text-lg mb-2">
              Map Unavailable
            </h3>
            <p className="text-sm text-[#5F6368] mb-1">
              {this.props.fallbackMessage ||
                "The map could not load. This may be due to WebGL not being supported in your browser."}
            </p>
            {this.state.errorMessage && (
              <p className="text-xs text-[#9AA0A6] font-mono mb-4 break-all">
                {this.state.errorMessage}
              </p>
            )}
            <button
              onClick={this.handleRetry}
              className="inline-flex items-center gap-2 bg-[#1A73E8] text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#1557B0] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
