import { Stack } from "expo-router";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { AdminAuthProvider } from "../src/features/admin/context/AdminAuthContext";

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <AdminAuthProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </AdminAuthProvider>
    </ErrorBoundary>
  );
}
