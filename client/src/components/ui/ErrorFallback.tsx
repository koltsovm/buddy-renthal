import type { FallbackProps } from "react-error-boundary";

import { Button } from "@/components/ui/button";

interface ErrorFallbackProps extends FallbackProps {
  showDetails?: boolean;
}

// Reload instead of resetErrorBoundary: React.lazy caches a rejected chunk
// import, so only a full reload retries it. The boundary sits outside
// BrowserRouter, hence window.location rather than react-router.
export function ErrorFallback({
  error,
  showDetails = import.meta.env.DEV,
}: ErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="flex min-h-screen items-center justify-center bg-gray-50 p-4"
    >
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          Что-то пошло не так
        </h1>
        <p className="mt-2 text-gray-600">
          Попробуйте обновить страницу. Если ошибка повторяется, вернитесь на
          главную.
        </p>
        {showDetails && (
          <pre className="mt-4 overflow-auto rounded bg-gray-100 p-3 text-left text-sm text-red-600">
            {error instanceof Error ? error.message : String(error)}
          </pre>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="primary" onClick={() => window.location.reload()}>
            Обновить страницу
          </Button>
          <Button
            variant="secondary"
            onClick={() => window.location.assign("/")}
          >
            На главную
          </Button>
        </div>
      </div>
    </div>
  );
}
