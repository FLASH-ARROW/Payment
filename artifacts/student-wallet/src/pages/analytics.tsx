import { 
  useGetAnalyticsOverview, 
  useGetSpendingAnalytics, 
  useGetMonthlyComparison, 
  useGetSpendingHeatmap,
  getGetAnalyticsOverviewQueryKey,
  getGetSpendingAnalyticsQueryKey,
  getGetMonthlyComparisonQueryKey,
  getGetSpendingHeatmapQueryKey,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useState, useMemo } from "react";
import { formatCurrency } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, PieChart as PieChartIcon, Activity, CalendarDays, TrendingUp, Grid2X2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart } from "recharts";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function Analytics() {
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const currency = user?.currency || "USD";
  const [period, setPeriod] = useState<"week"|"month"|"quarter"|"year">("month");

  const { data: overview, isLoading: overviewLoading } = useGetAnalyticsOverview({ query: { queryKey: getGetAnalyticsOverviewQueryKey() } });
  const { data: analytics, isLoading: analyticsLoading } = useGetSpendingAnalytics({ period }, { query: { queryKey: getGetSpendingAnalyticsQueryKey({ period }) } });
  const { data: monthly, isLoading: monthlyLoading } = useGetMonthlyComparison({ query: { queryKey: getGetMonthlyComparisonQueryKey() } });
  const { data: heatmap, isLoading: heatmapLoading } = useGetSpendingHeatmap({ query: { queryKey: getGetSpendingHeatmapQueryKey() } });

  const getHeatmapColor = (value: number, max: number) => {
    if (!value || value === 0) return "hsl(var(--muted) / 0.3)";
    const intensity = Math.max(0.1, value / max);
    return `hsl(var(--primary) / ${intensity})`;
  };

  const heatmapMatrix = useMemo(() => {
    if (!heatmap?.data) return [];
    
    // Create empty 7x24 matrix
    const matrix = Array(7).fill(0).map(() => Array(24).fill(0));
    
    // Fill with data
    heatmap.data.forEach(cell => {
      if (cell.day >= 0 && cell.day <= 6 && cell.hour >= 0 && cell.hour <= 23) {
        matrix[cell.day][cell.hour] = cell.value;
      }
    });
    
    return matrix;
  }, [heatmap]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary shadow-sm">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
            <p className="text-muted-foreground">Visualize your financial velocity.</p>
          </div>
        </div>
      </div>

      {/* Overview Stats */}
      {overviewLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card">
            <CardContent className="p-4 md:p-6">
              <p className="text-sm text-muted-foreground mb-1">Total Spent</p>
              <p className="text-2xl font-bold">{formatCurrency(overview.total_spent_month, currency)}</p>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <TrendingUp className="h-3 w-3 text-destructive" />
                {overview.month_over_month_change_pct > 0 ? '+' : ''}{overview.month_over_month_change_pct}% vs last month
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-4 md:p-6">
              <p className="text-sm text-muted-foreground mb-1">Daily Average</p>
              <p className="text-2xl font-bold">{formatCurrency(overview.daily_average_spend, currency)}</p>
              <p className="text-xs text-muted-foreground mt-1">Across {overview.transaction_count} transactions</p>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-4 md:p-6">
              <p className="text-sm text-muted-foreground mb-1">Net Savings</p>
              <p className="text-2xl font-bold text-emerald-500">{formatCurrency(overview.net_savings_month, currency)}</p>
              <p className="text-xs text-muted-foreground mt-1">{overview.savings_rate_pct}% savings rate</p>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-4 md:p-6">
              <p className="text-sm text-muted-foreground mb-1">Peak Spend Day</p>
              <p className="text-2xl font-bold capitalize">{overview.most_active_day}</p>
              <p className="text-xs text-muted-foreground mt-1">Highest activity</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Category Breakdown (Donut) */}
        <Card className="col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg flex items-center gap-2"><PieChartIcon className="h-4 w-4" /> Category Split</CardTitle>
            <Select value={period} onValueChange={(v: any) => setPeriod(v)}>
              <SelectTrigger className="w-[110px] h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">This Week</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="quarter">This Quarter</SelectItem>
                <SelectItem value="year">This Year</SelectItem>
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {analyticsLoading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : analytics?.category_breakdown && analytics.category_breakdown.length > 0 ? (
              <>
                <div className="h-[200px] mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.category_breakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="amount"
                      >
                        {analytics.category_breakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => formatCurrency(value, currency)}
                        contentStyle={{ backgroundColor: "hsl(var(--card))", borderRadius: "8px", border: "1px solid hsl(var(--border))" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 space-y-2">
                  {analytics.category_breakdown.slice(0, 4).map((cat, i) => (
                    <div key={cat.category} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <span className="capitalize">{cat.category}</span>
                      </div>
                      <span className="font-medium">{formatCurrency(cat.amount, currency)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : <div className="h-[250px] flex items-center justify-center text-muted-foreground">No data for this period</div>}
          </CardContent>
        </Card>

        {/* Daily Trend (Line) */}
        <Card className="col-span-1 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Activity className="h-4 w-4" /> Spend Velocity</CardTitle>
            <CardDescription>Daily spending trend over the selected period</CardDescription>
          </CardHeader>
          <CardContent>
            {analyticsLoading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : analytics?.daily_trend && analytics.daily_trend.length > 0 ? (
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.daily_trend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tickFormatter={(v) => new Date(v).getDate().toString()} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip 
                      formatter={(value: number) => [formatCurrency(value, currency), "Spent"]}
                      labelFormatter={(label) => new Date(label).toLocaleDateString()}
                      contentStyle={{ backgroundColor: "hsl(var(--card))", borderRadius: "8px", border: "1px solid hsl(var(--border))" }}
                    />
                    <Line type="monotone" dataKey="amount" stroke="hsl(var(--primary))" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: "hsl(var(--primary))" }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <div className="h-[250px] flex items-center justify-center text-muted-foreground">No data for this period</div>}
          </CardContent>
        </Card>

        {/* Monthly Comparison */}
        <Card className="col-span-1 lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Month over Month</CardTitle>
          </CardHeader>
          <CardContent>
            {monthlyLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : monthly?.months && monthly.months.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly.months} margin={{ top: 20, right: 10, left: 0, bottom: 0 }} barGap={2} barSize={30}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip 
                      formatter={(value: number, name: string) => [formatCurrency(value, currency), name.replace('_', ' ')]}
                      contentStyle={{ backgroundColor: "hsl(var(--card))", borderRadius: "8px", border: "1px solid hsl(var(--border))" }}
                      cursor={{ fill: 'hsl(var(--muted)/0.5)' }}
                    />
                    <Bar dataKey="total_income" name="Income" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="total_spent" name="Spent" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="savings" name="Saved" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <div className="h-[300px] flex items-center justify-center text-muted-foreground">No historical data</div>}
          </CardContent>
        </Card>
        
        {/* Heatmap visualization */}
        <Card className="col-span-1 lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Grid2X2 className="h-4 w-4" /> Activity Heatmap</CardTitle>
            <CardDescription>When do you spend the most? (Day vs Hour)</CardDescription>
          </CardHeader>
          <CardContent>
            {heatmapLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : heatmap?.data && heatmap.data.length > 0 ? (
              <div className="overflow-x-auto pb-4">
                <div className="min-w-[800px]">
                  {/* Hours Header */}
                  <div className="flex ml-12 mb-2">
                    {HOURS.map(h => (
                      <div key={h} className="flex-1 text-center text-[10px] text-muted-foreground">
                        {h % 3 === 0 ? `${h}h` : ''}
                      </div>
                    ))}
                  </div>
                  
                  {/* Grid */}
                  <div className="space-y-1">
                    {DAYS.map((day, dIdx) => (
                      <div key={day} className="flex items-center">
                        <div className="w-12 text-xs text-muted-foreground font-medium">{day}</div>
                        <div className="flex-1 flex gap-1">
                          {HOURS.map(hIdx => {
                            const val = heatmapMatrix[dIdx]?.[hIdx] || 0;
                            return (
                              <div 
                                key={`${dIdx}-${hIdx}`} 
                                className="flex-1 aspect-square rounded-sm transition-colors duration-300 hover:ring-2 ring-primary/50"
                                style={{ backgroundColor: getHeatmapColor(val, heatmap.max_value) }}
                                title={`${day} at ${hIdx}:00 - ${formatCurrency(val, currency)}`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex justify-end items-center gap-2 mt-4 text-xs text-muted-foreground">
                    <span>Less</span>
                    <div className="flex gap-1">
                      <div className="w-3 h-3 rounded-sm bg-muted/30" />
                      <div className="w-3 h-3 rounded-sm bg-primary/30" />
                      <div className="w-3 h-3 rounded-sm bg-primary/60" />
                      <div className="w-3 h-3 rounded-sm bg-primary" />
                    </div>
                    <span>More</span>
                  </div>
                </div>
              </div>
            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground">No heatmap data available</div>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
