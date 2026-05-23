import { 
  useGetFinancialPersonality, 
  useGetSpendingPredictions, 
  useGetSavingsAdvice, 
  useGetRiskScore,
  getGetFinancialPersonalityQueryKey,
  getGetSpendingPredictionsQueryKey,
  getGetSavingsAdviceQueryKey,
  getGetRiskScoreQueryKey,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { BrainCircuit, ShieldAlert, PiggyBank, UserCircle, TrendingUp, TrendingDown, AlertTriangle, ArrowRight, Zap, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function AIInsights() {
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const currency = user?.currency || "USD";

  const { data: personality, isLoading: personalityLoading } = useGetFinancialPersonality({ query: { queryKey: getGetFinancialPersonalityQueryKey() } });
  const { data: predictions, isLoading: predictionsLoading } = useGetSpendingPredictions({ query: { queryKey: getGetSpendingPredictionsQueryKey() } });
  const { data: savings, isLoading: savingsLoading } = useGetSavingsAdvice({ query: { queryKey: getGetSavingsAdviceQueryKey() } });
  const { data: risk, isLoading: riskLoading } = useGetRiskScore({ query: { queryKey: getGetRiskScoreQueryKey() } });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 mb-8">
        <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground shadow-lg">
          <BrainCircuit className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Intelligence</h1>
          <p className="text-muted-foreground">AI-powered analysis of your financial behavior.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personality Card */}
        <Card className="bg-gradient-to-br from-indigo-500/10 via-background to-background border-indigo-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserCircle className="h-5 w-5 text-indigo-500" />
              Financial Personality
            </CardTitle>
          </CardHeader>
          <CardContent>
            {personalityLoading ? (
              <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-24 w-full" /></div>
            ) : personality ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-2xl font-bold text-foreground mb-1">{personality.label}</h3>
                  <p className="text-sm text-muted-foreground">{personality.description}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {personality.traits.map(t => (
                    <Badge key={t} variant="secondary" className="bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20">{t}</Badge>
                  ))}
                </div>
                <div className="bg-indigo-500/5 rounded-xl p-4 mt-4 border border-indigo-500/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2 flex items-center gap-1"><Zap className="h-3 w-3" /> AI Coaching</h4>
                  <ul className="space-y-2 text-sm">
                    {personality.coaching_tips.map((tip, i) => (
                      <li key={i} className="flex gap-2"><span className="text-indigo-500 mt-0.5">•</span> <span>{tip}</span></li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : <p className="text-muted-foreground text-sm">Not enough data to analyze personality.</p>}
          </CardContent>
        </Card>

        {/* Risk Score */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldAlert className="h-5 w-5 text-orange-500" />
              Risk Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            {riskLoading ? (
              <div className="space-y-4"><Skeleton className="h-16 w-16 rounded-full" /><Skeleton className="h-24 w-full" /></div>
            ) : risk ? (
              <div className="flex flex-col h-full justify-between gap-4">
                <div className="flex items-center gap-6">
                  <div className={cn(
                    "relative flex items-center justify-center w-24 h-24 rounded-full border-4",
                    risk.level === 'low' ? "border-emerald-500 text-emerald-500" :
                    risk.level === 'moderate' ? "border-yellow-500 text-yellow-500" :
                    risk.level === 'high' ? "border-orange-500 text-orange-500" : "border-destructive text-destructive"
                  )}>
                    <span className="text-3xl font-bold">{risk.score}</span>
                  </div>
                  <div>
                    <h4 className="text-lg font-bold capitalize">{risk.level} Risk</h4>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{risk.recommendation}</p>
                  </div>
                </div>
                <div className="space-y-2 mt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">Key Factors</h4>
                  {risk.factors.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      {f.impact === 'positive' ? <TrendingUp className="h-4 w-4 text-emerald-500" /> : <TrendingDown className="h-4 w-4 text-destructive" />}
                      <span className="font-medium">{f.factor}:</span>
                      <span className="text-muted-foreground truncate">{f.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : <p className="text-muted-foreground text-sm">Not enough data to assess risk.</p>}
          </CardContent>
        </Card>
      </div>

      {/* Predictions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Spending Forecast
          </CardTitle>
          <CardDescription>AI predictions for the rest of the month based on your velocity.</CardDescription>
        </CardHeader>
        <CardContent>
          {predictionsLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : predictions ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-1 space-y-6">
                <div className="bg-muted/50 rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">Predicted Month Total</p>
                  <p className="text-3xl font-bold">{formatCurrency(predictions.predicted_month_total, currency)}</p>
                  {predictions.warning_message && (
                    <div className="flex items-start gap-2 mt-3 text-sm text-orange-600 bg-orange-500/10 p-2.5 rounded-lg border border-orange-500/20">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <p>{predictions.warning_message}</p>
                    </div>
                  )}
                </div>
                
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold">Category Forecasts</h4>
                  {predictions.category_forecasts.slice(0, 4).map(cat => (
                    <div key={cat.category} className="flex items-center justify-between text-sm">
                      <span className="capitalize">{cat.category}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{formatCurrency(cat.predicted_spend, currency)}</span>
                        {cat.trend === 'increasing' ? <TrendingUp className="h-3 w-3 text-destructive" /> : 
                         cat.trend === 'decreasing' ? <TrendingDown className="h-3 w-3 text-emerald-500" /> : 
                         <ArrowRight className="h-3 w-3 text-muted-foreground" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="lg:col-span-2 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={predictions.daily_forecast} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tickFormatter={(v) => new Date(v).getDate().toString()} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: "hsl(var(--card))", borderRadius: "8px", border: "1px solid hsl(var(--border))" }}
                      formatter={(value: number) => [formatCurrency(value, currency), "Amount"]}
                      labelFormatter={(label) => new Date(label).toLocaleDateString()}
                    />
                    {predictions.daily_forecast.some(d => d.actual) && (
                      <Area type="monotone" dataKey="actual" stroke="hsl(var(--foreground))" fill="none" strokeWidth={2} />
                    )}
                    <Area type="monotone" dataKey="predicted" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorPredicted)" strokeWidth={2} strokeDasharray="5 5" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : <p className="text-muted-foreground">No prediction data available.</p>}
        </CardContent>
      </Card>

      {/* Savings Advice */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PiggyBank className="h-5 w-5 text-emerald-500" />
            Savings Optimization
          </CardTitle>
        </CardHeader>
        <CardContent>
          {savingsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : savings ? (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row gap-6 items-center">
                <div className="w-full md:w-1/3 text-center p-6 bg-muted/30 rounded-xl border border-border">
                  <p className="text-sm text-muted-foreground mb-2">Current Savings Rate</p>
                  <p className="text-4xl font-bold text-emerald-500">{savings.monthly_savings_rate}%</p>
                  <p className="text-xs text-muted-foreground mt-2">Recommended: {savings.recommended_savings_rate}%</p>
                </div>
                <div className="w-full md:w-2/3 space-y-4">
                  <h4 className="font-semibold flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-500" /> Actionable Recommendations</h4>
                  <div className="grid gap-3">
                    {savings.recommendations.map((rec, i) => (
                      <div key={i} className="flex justify-between items-center p-3 rounded-lg border border-border bg-card">
                        <div>
                          <p className="font-medium text-sm">{rec.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{rec.description}</p>
                        </div>
                        <Badge variant={rec.priority === 'high' ? 'default' : 'secondary'} className="shrink-0 ml-4">
                          Save {formatCurrency(rec.potential_saving, currency)}/mo
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : <p className="text-muted-foreground">No savings data available.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
