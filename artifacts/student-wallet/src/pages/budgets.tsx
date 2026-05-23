import { useState } from "react";
import { 
  useGetBudgets, 
  useCreateBudget, 
  useUpdateBudget, 
  useDeleteBudget,
  getGetBudgetsQueryKey,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { formatCurrency } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Plus, AlertCircle, Trash2, Edit2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORIES = ["food", "transport", "shopping", "entertainment", "utilities", "education", "health", "other"];

const budgetSchema = z.object({
  category: z.string().min(1, "Category is required"),
  amount: z.coerce.number().min(1, "Amount must be at least 1"),
  period: z.enum(["weekly", "monthly"]),
});

export default function Budgets() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const currency = user?.currency || "USD";

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<string | null>(null);

  const { data: budgets, isLoading } = useGetBudgets({ query: { queryKey: getGetBudgetsQueryKey() } });
  
  const createMutation = useCreateBudget();
  const updateMutation = useUpdateBudget();
  const deleteMutation = useDeleteBudget();

  const form = useForm<z.infer<typeof budgetSchema>>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { amount: 0, category: "", period: "monthly" },
  });

  const onSubmit = (data: z.infer<typeof budgetSchema>) => {
    if (editingBudget) {
      updateMutation.mutate(
        { id: editingBudget, data: { amount: data.amount, period: data.period } },
        {
          onSuccess: () => {
            toast({ title: "Budget updated" });
            setEditingBudget(null);
            queryClient.invalidateQueries({ queryKey: getGetBudgetsQueryKey() });
          }
        }
      );
    } else {
      createMutation.mutate(
        { data },
        {
          onSuccess: () => {
            toast({ title: "Budget created" });
            setIsCreateOpen(false);
            form.reset();
            queryClient.invalidateQueries({ queryKey: getGetBudgetsQueryKey() });
          },
          onError: (err) => {
            toast({ title: "Failed to create budget", description: err.message, variant: "destructive" });
          }
        }
      );
    }
  };

  const handleDelete = (id: string) => {
    if(confirm("Are you sure you want to delete this budget?")) {
      deleteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            toast({ title: "Budget deleted" });
            queryClient.invalidateQueries({ queryKey: getGetBudgetsQueryKey() });
          }
        }
      );
    }
  };

  const openEdit = (budget: any) => {
    form.reset({
      category: budget.category,
      amount: budget.amount,
      period: budget.period as "weekly" | "monthly"
    });
    setEditingBudget(budget.id);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Budgets</h1>
          <p className="text-muted-foreground">Set limits and track category spending.</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> New Budget
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Budget</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="category" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {CATEGORIES.map(c => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="amount" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Limit Amount</FormLabel>
                    <FormControl><Input type="number" step="1" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="period" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <DialogFooter className="pt-4">
                  <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Saving..." : "Create Budget"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3].map(i => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : budgets && budgets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {budgets.map(budget => {
            const isExceeded = budget.utilization_pct > 100;
            const isWarning = budget.utilization_pct > 85 && !isExceeded;
            
            return (
              <Card key={budget.id} className={cn(
                "relative overflow-hidden transition-all duration-300 hover:shadow-md",
                isExceeded ? "border-destructive/50" : isWarning ? "border-orange-500/50" : "border-border"
              )}>
                {isExceeded && (
                  <div className="absolute top-0 inset-x-0 h-1 bg-destructive" />
                )}
                <CardHeader className="pb-2 flex flex-row items-start justify-between space-y-0">
                  <div>
                    <CardTitle className="capitalize text-lg">{budget.category}</CardTitle>
                    <CardDescription className="flex items-center gap-1 mt-1">
                      <Clock className="h-3 w-3" /> {budget.period} • {budget.days_remaining} days left
                    </CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Dialog open={editingBudget === budget.id} onOpenChange={(open) => {
                      if (!open) setEditingBudget(null);
                      else openEdit(budget);
                    }}>
                      <DialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader><DialogTitle>Edit Budget Limit</DialogTitle></DialogHeader>
                        <Form {...form}>
                          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                            <FormField control={form.control} name="amount" render={({ field }) => (
                              <FormItem>
                                <FormLabel>New Limit Amount</FormLabel>
                                <FormControl><Input type="number" step="1" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <FormField control={form.control} name="period" render={({ field }) => (
                              <FormItem>
                                <FormLabel>Period</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                  <SelectContent>
                                    <SelectItem value="weekly">Weekly</SelectItem>
                                    <SelectItem value="monthly">Monthly</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <DialogFooter className="pt-4">
                              <Button type="submit" className="w-full" disabled={updateMutation.isPending}>Save Changes</Button>
                            </DialogFooter>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(budget.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mt-4 space-y-2">
                    <div className="flex justify-between items-end">
                      <div>
                        <span className={cn("text-2xl font-bold font-mono tracking-tight", isExceeded ? "text-destructive" : "text-foreground")}>
                          {formatCurrency(budget.spent, currency)}
                        </span>
                        <span className="text-muted-foreground text-sm ml-1">
                          / {formatCurrency(budget.amount, currency)}
                        </span>
                      </div>
                      <span className="font-medium text-sm">
                        {budget.utilization_pct}%
                      </span>
                    </div>
                    <Progress 
                      value={Math.min(budget.utilization_pct, 100)} 
                      className={cn("h-2.5", isExceeded ? "bg-destructive/20 [&>div]:bg-destructive" : isWarning ? "[&>div]:bg-orange-500" : "")} 
                    />
                    
                    {isExceeded && (
                      <div className="flex items-center gap-1.5 text-xs text-destructive mt-2 font-medium">
                        <AlertCircle className="h-3.5 w-3.5" /> Budget exceeded by {formatCurrency(budget.spent - budget.amount, currency)}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-dashed shadow-none">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <PieChart className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <h3 className="text-xl font-bold text-foreground">No active budgets</h3>
            <p className="text-muted-foreground mt-2 mb-6 max-w-md">Create budgets to track your spending limits and let AI warn you before you overspend.</p>
            <Button onClick={() => setIsCreateOpen(true)}>Create First Budget</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
