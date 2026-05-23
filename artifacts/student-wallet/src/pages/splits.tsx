import { useState } from "react";
import { 
  useGetSplits, 
  useCreateSplit, 
  useSettleSplit, 
  useDeleteSplit,
  getGetSplitsQueryKey,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Plus, Trash2, CheckCircle2, DollarSign, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const splitSchema = z.object({
  title: z.string().min(1, "Title is required"),
  total_amount: z.coerce.number().min(1, "Amount must be at least 1"),
  category: z.string().min(1, "Category is required"),
  participants: z.array(z.object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email").optional().or(z.literal("")),
    amount_owed: z.coerce.number().min(0.01, "Amount required"),
  })).min(1, "At least one participant required"),
});

export default function Splits() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const currency = user?.currency || "USD";

  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: splits, isLoading } = useGetSplits({ query: { queryKey: getGetSplitsQueryKey() } });
  
  const createMutation = useCreateSplit();
  const settleMutation = useSettleSplit();
  const deleteMutation = useDeleteSplit();

  const form = useForm<z.infer<typeof splitSchema>>({
    resolver: zodResolver(splitSchema),
    defaultValues: { 
      title: "", 
      total_amount: 0, 
      category: "food",
      participants: [{ name: "", email: "", amount_owed: 0 }]
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "participants"
  });

  const onSubmit = (data: z.infer<typeof splitSchema>) => {
    createMutation.mutate(
      { data },
      {
        onSuccess: () => {
          toast({ title: "Split created successfully" });
          setIsCreateOpen(false);
          form.reset();
          queryClient.invalidateQueries({ queryKey: getGetSplitsQueryKey() });
        },
        onError: (err) => {
          toast({ title: "Failed to create split", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const handleSettle = (splitId: string, participantName: string) => {
    settleMutation.mutate(
      { id: splitId, data: { participant_name: participantName } },
      {
        onSuccess: () => {
          toast({ title: "Participant marked as settled" });
          queryClient.invalidateQueries({ queryKey: getGetSplitsQueryKey() });
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    if(confirm("Delete this split?")) {
      deleteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            toast({ title: "Split deleted" });
            queryClient.invalidateQueries({ queryKey: getGetSplitsQueryKey() });
          }
        }
      );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bill Splits</h1>
          <p className="text-muted-foreground">Track shared expenses with friends.</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> New Split
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Split an Expense</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl><Input placeholder="Friday Dinner" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="total_amount" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Total Bill</FormLabel>
                      <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="category" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="food">Food</SelectItem>
                          <SelectItem value="transport">Transport</SelectItem>
                          <SelectItem value="entertainment">Entertainment</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                
                <div className="space-y-3 pt-2">
                  <div className="flex justify-between items-center">
                    <FormLabel>Participants</FormLabel>
                    <Button type="button" variant="outline" size="sm" onClick={() => append({ name: "", email: "", amount_owed: 0 })}>
                      Add Person
                    </Button>
                  </div>
                  
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex gap-2 items-start bg-muted/30 p-2 rounded-lg border border-border">
                      <div className="flex-1 space-y-2">
                        <FormField control={form.control} name={`participants.${index}.name`} render={({ field }) => (
                          <FormControl><Input placeholder="Name" className="h-8 text-sm" {...field} /></FormControl>
                        )} />
                        <div className="flex gap-2">
                          <FormField control={form.control} name={`participants.${index}.email`} render={({ field }) => (
                            <FormControl><Input placeholder="Email (optional)" className="h-8 text-sm flex-1" {...field} /></FormControl>
                          )} />
                          <FormField control={form.control} name={`participants.${index}.amount_owed`} render={({ field }) => (
                            <FormControl><Input type="number" step="0.01" placeholder="Amt" className="h-8 w-20 text-sm shrink-0" {...field} /></FormControl>
                          )} />
                        </div>
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground shrink-0" onClick={() => remove(index)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <DialogFooter className="pt-4">
                  <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Saving..." : "Create Split"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1,2].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
        </div>
      ) : splits && splits.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {splits.map(split => {
            const allSettled = split.participants.every(p => p.is_settled);
            return (
              <Card key={split.id} className={cn("flex flex-col relative overflow-hidden", allSettled ? "opacity-75" : "")}>
                <CardHeader className="pb-3 flex flex-row items-start justify-between bg-muted/20 border-b border-border">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Users className="h-5 w-5 text-primary" /> {split.title}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className="text-xs font-normal capitalize">{split.category}</Badge>
                      <span className="text-xs text-muted-foreground">{formatDate(split.created_at)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-xl font-bold font-mono">{formatCurrency(split.total_amount, currency)}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6 mt-1 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(split.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 flex-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Who Owes What</h4>
                  <div className="space-y-3">
                    {split.participants.map((p, i) => (
                      <div key={i} className="flex justify-between items-center text-sm">
                        <div className="flex items-center gap-2">
                          <div className={cn("h-2 w-2 rounded-full", p.is_settled ? "bg-emerald-500" : "bg-orange-500")} />
                          <span className={cn("font-medium", p.is_settled ? "text-muted-foreground line-through" : "")}>{p.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={cn("font-mono font-medium", p.is_settled ? "text-muted-foreground" : "")}>
                            {formatCurrency(p.amount_owed, currency)}
                          </span>
                          {!p.is_settled && (
                            <Button size="sm" variant="secondary" className="h-6 text-xs px-2" onClick={() => handleSettle(split.id, p.name)}>
                              Settle
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
                {allSettled && (
                  <div className="bg-emerald-500/10 text-emerald-600 p-2 text-center text-xs font-medium border-t border-emerald-500/20">
                    <CheckCircle2 className="h-4 w-4 inline-block mr-1" /> All settled up!
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-dashed shadow-none">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4">
              <Users className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-foreground">No active splits</h3>
            <p className="text-muted-foreground mt-2 mb-6 max-w-md">Keep track of who owes you for dinner, rent, or road trips.</p>
            <Button onClick={() => setIsCreateOpen(true)}>Create Split</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
