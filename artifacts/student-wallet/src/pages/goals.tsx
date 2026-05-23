import { useState } from "react";
import { 
  useGetGoals, 
  useCreateGoal, 
  useContributeToGoal, 
  useDeleteGoal,
  getGetGoalsQueryKey,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Target, Plus, Trash2, CheckCircle2, TrendingUp, Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = ["🚗", "💻", "🎓", "✈️", "🏠", "📱", "🎸", "🎮", "💰", "👟", "🎉"]; // Replaced emojis with lucide icons later, actually wait, user said "Do not use emojis anywhere in the UI".
const ICON_NAMES = ["Car", "Laptop", "Education", "Travel", "Home", "Phone", "Guitar", "Gaming", "Savings", "Shoes", "Party"];

const goalSchema = z.object({
  title: z.string().min(1, "Title is required"),
  target_amount: z.coerce.number().min(1, "Amount must be at least 1"),
  category: z.string().min(1, "Category is required"),
  icon: z.string().min(1, "Icon is required"),
  deadline: z.string().optional(),
});

const contributeSchema = z.object({
  amount: z.coerce.number().min(1, "Amount must be at least 1"),
});

export default function Goals() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const currency = user?.currency || "USD";

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [contributingTo, setContributingTo] = useState<string | null>(null);

  const { data: goals, isLoading } = useGetGoals({ query: { queryKey: getGetGoalsQueryKey() } });
  
  const createMutation = useCreateGoal();
  const contributeMutation = useContributeToGoal();
  const deleteMutation = useDeleteGoal();

  const form = useForm<z.infer<typeof goalSchema>>({
    resolver: zodResolver(goalSchema),
    defaultValues: { title: "", target_amount: 0, category: "savings", icon: "Target" },
  });

  const contributeForm = useForm<z.infer<typeof contributeSchema>>({
    resolver: zodResolver(contributeSchema),
    defaultValues: { amount: 0 },
  });

  const onSubmit = (data: z.infer<typeof goalSchema>) => {
    createMutation.mutate(
      { data: { ...data, deadline: data.deadline ? new Date(data.deadline).toISOString() : undefined } },
      {
        onSuccess: () => {
          toast({ title: "Goal created" });
          setIsCreateOpen(false);
          form.reset();
          queryClient.invalidateQueries({ queryKey: getGetGoalsQueryKey() });
        },
        onError: (err) => {
          toast({ title: "Failed to create goal", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const onContribute = (data: z.infer<typeof contributeSchema>) => {
    if (!contributingTo) return;
    contributeMutation.mutate(
      { id: contributingTo, data: { amount: data.amount } },
      {
        onSuccess: () => {
          toast({ title: "Contribution successful" });
          setContributingTo(null);
          contributeForm.reset();
          queryClient.invalidateQueries({ queryKey: getGetGoalsQueryKey() });
        },
        onError: (err) => {
          toast({ title: "Failed to contribute", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    if(confirm("Are you sure you want to delete this goal?")) {
      deleteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            toast({ title: "Goal deleted" });
            queryClient.invalidateQueries({ queryKey: getGetGoalsQueryKey() });
          }
        }
      );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Goals</h1>
          <p className="text-muted-foreground">Save up for what matters to you.</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> New Goal
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Goal</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl><Input placeholder="E.g., New Laptop" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="target_amount" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Target Amount</FormLabel>
                      <FormControl><Input type="number" step="1" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="deadline" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Deadline (Optional)</FormLabel>
                      <FormControl><Input type="date" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="category" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="savings">Savings</SelectItem>
                          <SelectItem value="investment">Investment</SelectItem>
                          <SelectItem value="purchase">Large Purchase</SelectItem>
                          <SelectItem value="travel">Travel</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="icon" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Icon</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {ICON_NAMES.map(name => (
                            <SelectItem key={name} value={name}>{name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Saving..." : "Create Goal"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
        </div>
      ) : goals && goals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map(goal => (
            <Card key={goal.id} className={cn("flex flex-col relative overflow-hidden transition-all duration-300 hover:shadow-md", goal.is_completed ? "border-primary/50 bg-primary/5" : "")}>
              <CardHeader className="pb-2 flex flex-row items-start justify-between space-y-0">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <Target className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{goal.title}</CardTitle>
                    {goal.deadline && (
                      <CardDescription className="flex items-center gap-1 mt-1 text-xs">
                        <CalendarIcon className="h-3 w-3" /> By {formatDate(goal.deadline)}
                      </CardDescription>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0" onClick={() => handleDelete(goal.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="flex-1 mt-4">
                <div className="flex justify-between items-end mb-2">
                  <div>
                    <span className={cn("text-2xl font-bold tracking-tight", goal.is_completed ? "text-primary" : "text-foreground")}>
                      {formatCurrency(goal.current_amount, currency)}
                    </span>
                    <span className="text-muted-foreground text-sm ml-1">
                      / {formatCurrency(goal.target_amount, currency)}
                    </span>
                  </div>
                  <span className="font-medium text-sm">
                    {goal.progress_pct}%
                  </span>
                </div>
                <Progress 
                  value={Math.min(goal.progress_pct, 100)} 
                  className={cn("h-3", goal.is_completed ? "bg-primary/20 [&>div]:bg-primary" : "")} 
                />
              </CardContent>
              <CardFooter className="pt-2 pb-4">
                {goal.is_completed ? (
                  <div className="w-full flex items-center justify-center gap-2 text-primary font-medium p-2 bg-primary/10 rounded-lg">
                    <CheckCircle2 className="h-5 w-5" /> Goal Reached!
                  </div>
                ) : (
                  <Dialog open={contributingTo === goal.id} onOpenChange={(open) => {
                    if (!open) setContributingTo(null);
                    else setContributingTo(goal.id);
                  }}>
                    <DialogTrigger asChild>
                      <Button className="w-full gap-2" variant="outline">
                        <TrendingUp className="h-4 w-4" /> Add Funds
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>Contribute to {goal.title}</DialogTitle></DialogHeader>
                      <Form {...contributeForm}>
                        <form onSubmit={contributeForm.handleSubmit(onContribute)} className="space-y-4">
                          <FormField control={contributeForm.control} name="amount" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Amount to add</FormLabel>
                              <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <DialogFooter className="pt-4">
                            <Button type="submit" className="w-full" disabled={contributeMutation.isPending}>
                              Confirm Contribution
                            </Button>
                          </DialogFooter>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-dashed shadow-none">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4">
              <Target className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-foreground">Set your first goal</h3>
            <p className="text-muted-foreground mt-2 mb-6 max-w-md">Whether it's a new laptop or a spring break trip, tracking your goals helps you save faster.</p>
            <Button onClick={() => setIsCreateOpen(true)}>Create Goal</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
