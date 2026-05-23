import { useAuth } from "@/lib/auth";
import { Redirect, useLocation } from "wouter";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-r-transparent"></div>
      </div>
    );
  }

  const isPublicRoute = location === "/login" || location === "/register";

  if (!isAuthenticated && !isPublicRoute) {
    return <Redirect to="/login" />;
  }

  if (isAuthenticated && isPublicRoute) {
    return <Redirect to="/dashboard" />;
  }

  return <>{children}</>;
}
