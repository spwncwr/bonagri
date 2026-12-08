import AuthGuard from "../../components/auth/auth-guard";
import NotificationsScreen from "../../components/notifications/notifications-screen";

// The header bell's destination: a dedicated notifications screen for any
// signed-in role (the API scopes every row to the caller).
export default function NotificationsPage() {
  return (
    <AuthGuard>
      <NotificationsScreen />
    </AuthGuard>
  );
}
