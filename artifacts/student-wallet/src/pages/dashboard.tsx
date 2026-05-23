import { 
  useGetWallet, 
  useGetTransactions, 
  useGetGamificationStats, 
  useGetAIInsights, 
  useGetAnalyticsOverview,
  useGetCurrentUser,
  useGetRecurringTransactions,
  getGetWalletQueryKey,
  getGetTransactionsQueryKey,
  getGetGamificationStatsQueryKey,
  getGetAIInsightsQueryKey,
  getGetAnalyticsOverviewQueryKey,
  getGetCurrentUserQueryKey,
  getGetRecurringTransactionsQueryKey,
} from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { BrainCircuit, TrendingDown, TrendingUp, Wallet, Trophy, Zap, AlertTriangle, ArrowRight, ShieldCheck, PieChart, RefreshCw, Lightbulb } from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const { data: wallet, isLoading: walletLoading } = useGetWallet({ query: { queryKey: getGetWalletQueryKey() } });
  const { data: stats, isLoading: statsLoading } = useGetGamificationStats({ query: { queryKey: getGetGamificationStatsQueryKey() } });
  const { data: aiInsights, isLoading: aiLoading } = useGetAIInsights({ query: { queryKey: getGetAIInsightsQueryKey() } });
  const { data: transactionsRes, isLoading: txLoading } = useGetTransactions(
    { limit: 5 }, 
    { query: { queryKey: getGetTransactionsQueryKey({ limit: 5 }) } }
  );
  const { data: analytics, isLoading: analyticsLoading } = useGetAnalyticsOverview({ query: { queryKey: getGetAnalyticsOverviewQueryKey() } });
  const { data: recurring, isLoading: recurringLoading } = useGetRecurringTransactions({ query: { queryKey: getGetRecurringTransactionsQueryKey() } });

  const currency = user?.currency || "USD";

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {user?.name?.split(' ')[0] || 'Commander'}. Systems nominal.</p>
        </div>
        
        {/* XP Bar Header */}
        {!statsLoading && stats && (
          <div className="flex items-center gap-4 bg-card border border-border px-4 py-2 rounded-xl shadow-sm w-full md:w-auto">
            <div className="flex flex-col items-center justify-center bg-primary/10 text-primary h-10 w-10 rounded-full font-bold">
              {stats.level}
            </div>
            <div className="flex-1 md:w-48">
              <div className="flex justify-between text-xs font-medium mb-1">
                <span>{stats.level_title}</span>
                <span className="text-muted-foreground">{stats.exp} / {stats.exp + stats.exp_to_next_level} XP</span>
              </div>
              <Progress value={stats.exp_progress_pct} className="h-2" />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Wallet Card */}
        <Card className="md:col-span-1 bg-gradient-to-br from-primary/10 via-background to-background border-primary/20 shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Wallet className="h-4 w-4" /> Available Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {walletLoading ? (
              <Skeleton className="h-10 w-32 mb-4" />
            ) : (
              <div className="text-4xl font-bold text-foreground mb-4">
                {formatCurrency(wallet?.balance || 0, currency)}
              </div>
            )}
            
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1 text-emerald-500 font-medium">
                <TrendingUp className="h-4 w-4" />
                {formatCurrency(wallet?.total_received_month || 0, currency)}
              </div>
              <div className="flex items-center gap-1 text-destructive font-medium">
                <TrendingDown className="h-4 w-4" />
                {formatCurrency(wallet?.total_spent_month || 0, currency)}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Analytics Mini-Card */}
        <Card className="md:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <PieChart className="h-4 w-4" /> Monthly Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            {analyticsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Budget Utilization</span>
                    <span className="font-medium">{analytics?.budget_utilization_pct || 0}%</span>
                  </div>
                  <Progress value={analytics?.budget_utilization_pct || 0} className={
                    (analytics?.budget_utilization_pct || 0) > 90 ? "bg-secondary [&>div]:bg-destructive" : ""
                  } />
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="text-sm text-muted-foreground">Top Category</span>
                  <Badge variant="secondary" className="capitalize">{analytics?.top_category || 'N/A'}</Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Gamification Mini-Card */}
        <Card className="md:col-span-1 bg-gradient-to-br from-accent/10 via-background to-background border-accent/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Trophy className="h-4 w-4" /> Financial Health
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col items-center justify-center bg-card rounded-lg p-3 border border-border">
                  <span className="text-2xl font-bold text-accent">{stats?.financial_health_score || 0}</span>
                  <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider mt-1">Health Score</span>
                </div>
                <div className="flex flex-col items-center justify-center bg-card rounded-lg p-3 border border-border">
                  <div className="flex items-center gap-1 text-orange-500">
                    <Zap className="h-5 w-5 fill-current" />
                    <span className="text-2xl font-bold">{stats?.savings_streak || 0}</span>
                  </div>
                  <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider mt-1">Day Streak</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recurring Subscriptions Card */}
      <Card className="border-primary/20">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Recurring Expenses Detected</CardTitle>
            </div>
            {!recurringLoading && recurring && recurring.recurring_count > 0 && (
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="text-xs font-mono">
                  {recurring.recurring_count} merchants
                </Badge>
                <span className="text-sm font-semibold text-destructive">
                  {formatCurrency(recurring.total_monthly_recurring, currency)}/mo
                </span>
              </div>
            )}
          </div>
          {!recurringLoading && recurring && recurring.savings_potential > 0 && (
            <CardDescription className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 mt-1">
              <Lightbulb className="h-3.5 w-3.5" />
              Cancel low-use charges to save up to {formatCurrency(recurring.savings_potential, currency)}/mo
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {recurringLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[1,2,3,4].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
            </div>
          ) : !recurring || recurring.recurring_count === 0 ? (
            <div className="text-center py-5 text-muted-foreground border border-dashed rounded-xl text-sm">
              No recurring expenses detected yet. Add transactions across multiple months to enable detection.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {recurring.merchants.slice(0, 10).map((m, i) => (
                <div
                  key={i}
                  data-testid={`recurring-merchant-${i}`}
                  className="flex flex-col gap-1 p-3 rounded-xl border border-border bg-card hover:bg-accent/5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium truncate flex-1">{m.merchant}</span>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">{m.months_detected}mo</Badge>
                  </div>
                  <span className="text-base font-bold tabular-nums">
                    {formatCurrency(m.avg_monthly_amount, currency)}
                  </span>
                  <span className="text-[10px] text-muted-foreground capitalize">{m.category}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* AI Insights */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-primary" />
                Intelligence Feed
              </CardTitle>
              <CardDescription>AI-powered analysis of your spending patterns</CardDescription>
            </div>
            <Link href="/ai">
              <Button variant="ghost" size="sm" className="hidden sm:flex text-xs">
                View All <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {aiLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : aiInsights && aiInsights.length > 0 ? (
              <div className="space-y-3">
                {aiInsights.slice(0, 3).map((insight) => (
                  <div key={insight.id} className="flex gap-3 p-3 rounded-xl border border-border bg-card hover:bg-accent/5 transition-colors">
                    <div className="mt-0.5 shrink-0">
                      {insight.severity === 'high' ? (
                        <AlertTriangle className="h-5 w-5 text-destructive" />
                      ) : insight.type === 'achievement' ? (
                        <Trophy className="h-5 w-5 text-yellow-500" />
                      ) : insight.type === 'tip' ? (
                        <ShieldCheck className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <BrainCircuit className="h-5 w-5 text-primary" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{insight.message}</p>
                      {insight.detail && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{insight.detail}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-6 text-muted-foreground border rounded-xl border-dashed">
                No new insights. Keep spending to generate data.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle>Recent Activity</CardTitle>
            <Link href="/transactions">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {txLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : transactionsRes?.transactions && transactionsRes.transactions.length > 0 ? (
              <div className="space-y-4">
                {transactionsRes.transactions.map((tx) => (
                  <div key={tx.id} className="flex justify-between items-center">
                    <div className="overflow-hidden">
                      <p className="text-sm font-medium truncate">{tx.merchant || tx.description}</p>
                      <p className="text-xs text-muted-foreground capitalize">{tx.category} • {formatDate(tx.created_at)}</p>
                    </div>
                    <div className={cn(
                      "font-medium text-sm shrink-0 ml-4",
                      tx.type === 'credit' ? "text-emerald-500" : ""
                    )}>
                      {tx.type === 'credit' ? '+' : '-'}{formatCurrency(tx.amount, currency)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-6 text-muted-foreground border rounded-xl border-dashed">
                No recent transactions
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Temporary Button component since we didn't import it at the top level
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
