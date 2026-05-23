import { 
  useGetNotifications, 
  useMarkNotificationRead, 
  useMarkAllNotificationsRead,
  getGetNotificationsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, AlertTriangle, ShieldAlert, Target, TrendingUp, RefreshCw, CheckCheck, PiggyBank } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

export default function Notifications() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: notifications, isLoading } = useGetNotifications({ query: { queryKey: getGetNotificationsQueryKey() } });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const handleMarkRead = (id: string) => {
    markRead.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
        }
      }
    );
  };

  const handleMarkAllRead = () => {
    markAllRead.mutate(
      undefined,
      {
        onSuccess: () => {
          toast({ title: "All caught up!" });
          queryClient.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
        }
      }
    );
  };

  const getIcon = (type: string) => {
    switch(type) {
      case 'budget_warning': return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case 'unusual_spend': return <ShieldAlert className="h-5 w-5 text-destructive" />;
      case 'subscription_renewal': return <RefreshCw className="h-5 w-5 text-primary" />;
      case 'savings_achievement': return <PiggyBank className="h-5 w-5 text-emerald-500" />;
      case 'spending_spike': return <TrendingUp className="h-5 w-5 text-destructive" />;
      case 'goal_milestone': return <Target className="h-5 w-5 text-primary" />;
      default: return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const unreadCount = notifications?.filter(n => !n.is_read).length || 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground">Alerts and insights requiring your attention.</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAllRead} disabled={markAllRead.isPending}>
            <CheckCheck className="h-4 w-4 mr-2" /> Mark all as read
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-4">
              {[1,2,3,4].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : notifications && notifications.length > 0 ? (
            <div className="divide-y divide-border">
              {notifications.map(notification => (
                <div 
                  key={notification.id} 
                  className={cn(
                    "flex gap-4 p-4 md:p-6 transition-colors hover:bg-muted/30",
                    !notification.is_read ? "bg-muted/10" : "opacity-75"
                  )}
                >
                  <div className="shrink-0 mt-1">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-start gap-4">
                      <p className={cn("text-sm font-medium", !notification.is_read ? "text-foreground" : "text-muted-foreground")}>
                        {notification.title}
                      </p>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(notification.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {notification.message}
                    </p>
                  </div>
                  {!notification.is_read && (
                    <div className="shrink-0 flex items-center">
                      <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => handleMarkRead(notification.id)}>
                        Mark Read
                      </Button>
                      <div className="h-2 w-2 rounded-full bg-primary ml-2" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>You're all caught up.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
