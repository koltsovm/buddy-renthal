import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import {
  GuestRoute,
  ProtectedRoute,
} from "./features/auth/components/ProtectedRoute";
import { useAuthSession } from "./hooks/useAuth";

const LandingPage = lazy(
  () => import("./features/auth/components/LandingPage"),
);
const LoginPage = lazy(() => import("./features/auth/components/LoginPage"));
const RegisterPage = lazy(
  () => import("./features/auth/components/RegisterPage"),
);
const ProfilePage = lazy(
  () => import("./features/auth/components/ProfilePage"),
);

export default function AppRoutes() {
  const session = useAuthSession();

  return (
    <Suspense fallback={<div>Загрузка...</div>}>
      <Routes>
        <Route
          path="/"
          element={<LandingPage authenticated={Boolean(session.data)} />}
        />
        <Route
          path="/login"
          element={
            <GuestRoute session={session}>
              <LoginPage />
            </GuestRoute>
          }
        />
        <Route
          path="/register"
          element={
            <GuestRoute session={session}>
              <RegisterPage />
            </GuestRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute session={session}>
              {(sessionNotice) => <ProfilePage sessionNotice={sessionNotice} />}
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}
