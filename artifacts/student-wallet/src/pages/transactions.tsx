import { useState } from "react";
import { 
  useGetTransactions,
  getGetTransactionsQueryKey,
  useUpdateTransactionCategory,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Filter, ArrowUpRight, ArrowDownRight, Sparkles, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const CATEGORIES = ["food", "transport", "shopping", "entertainment", "utilities", "education", "health", "transfer", "other"];

export default function Transactions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const currency = user?.currency || "USD";

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const params: any = {};
  if (categoryFilter !== "all") params.category = categoryFilter;
  if (typeFilter !== "all") params.type = typeFilter;

  const { data: transactionsRes, isLoading } = useGetTransactions(
    params, 
    { query: { queryKey: getGetTransactionsQueryKey(params) } }
  );

  const updateCategory = useUpdateTransactionCategory();

  const handleUpdateCategory = (id: string, newCategory: string) => {
    updateCategory.mutate(
      { id, data: { category: newCategory } },
      {
        onSuccess: () => {
          toast({ title: "Category updated", description: "Transaction category has been saved." });
          queryClient.invalidateQueries({ queryKey: getGetTransactionsQueryKey(params) });
        },
        onError: (err) => {
          toast({ title: "Update failed", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const filteredTransactions = transactionsRes?.transactions?.filter(tx => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (tx.merchant?.toLowerCase().includes(term) || tx.description?.toLowerCase().includes(term));
  }) || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
          <p className="text-muted-foreground">Detailed ledger of all financial activity.</p>
        </div>
      </div>

      <Card>
        <CardHeader className="p-4 border-b border-border bg-card/50">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search merchant or description..." 
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            <div className="flex w-full md:w-auto gap-2">
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full md:w-[140px]">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="credit">Income</SelectItem>
                  <SelectItem value="debit">Expense</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full md:w-[160px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {CATEGORIES.map(c => (
                    <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-4">
              {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : filteredTransactions.length > 0 ? (
            <div className="divide-y divide-border">
              {filteredTransactions.map((tx) => (
                <div key={tx.id} className="p-4 md:px-6 flex items-center justify-between hover:bg-muted/30 transition-colors group">
                  <div className="flex items-center gap-4 overflow-hidden">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                      tx.type === 'credit' ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-secondary text-secondary-foreground"
                    )}>
                      {tx.type === 'credit' ? <ArrowDownRight className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </div>
                    <div className="overflow-hidden min-w-[120px]">
                      <p className="font-semibold text-sm truncate text-foreground">{tx.merchant || tx.description || 'Transaction'}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-muted-foreground">{formatDateTime(tx.created_at)}</p>
                        {tx.is_recurring && <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4">Recurring</Badge>}
                        {tx.is_impulsive && <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4 bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 border-orange-200 dark:border-orange-900">Impulsive</Badge>}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden md:flex flex-col items-end mr-4">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="font-normal capitalize bg-card text-xs">
                          {tx.category}
                        </Badge>
                        {tx.ai_suggested_category && tx.ai_suggested_category !== tx.category && (
                          <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 font-normal text-xs flex items-center gap-1 cursor-help" title={`AI suggested: ${tx.ai_suggested_category}`}>
                            <Sparkles className="h-3 w-3" /> AI
                          </Badge>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <p className={cn(
                        "font-bold font-mono tracking-tight",
                        tx.type === 'credit' ? "text-emerald-500" : "text-foreground"
                      )}>
                        {tx.type === 'credit' ? '+' : '-'}{formatCurrency(tx.amount, currency)}
                      </p>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-[200px]">
                        <DropdownMenuLabel>Change Category</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {CATEGORIES.map(c => (
                          <DropdownMenuItem 
                            key={c} 
                            onClick={() => handleUpdateCategory(tx.id, c)}
                            className={cn("capitalize", tx.category === c ? "bg-accent/10 font-bold" : "")}
                          >
                            {c}
                            {tx.ai_suggested_category === c && <Sparkles className="h-3 w-3 ml-2 text-primary" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center text-muted-foreground flex flex-col items-center">
              <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4">
                <Search className="h-8 w-8 text-muted-foreground/50" />
              </div>
              <h3 className="text-lg font-medium text-foreground">No records found</h3>
              <p className="mt-1">Try adjusting your search or filters.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
