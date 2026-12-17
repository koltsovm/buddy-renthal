import type { ErrorInfo, ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { ErrorFallback } from "@/components/ui/ErrorFallback";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

function logError(error: Error, info: ErrorInfo) {
  console.error("[AppErrorBoundary]", error, info.componentStack);
}

export function AppErrorBoundary({ children }: AppErrorBoundaryProps) {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback} onError={logError}>
      {children}
    </ErrorBoundary>
  );
}
