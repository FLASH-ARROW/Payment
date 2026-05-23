import { useState } from "react";
import { 
  useGetWallet, 
  useTopUpWallet, 
  useSendMoney, 
  useMakePayment, 
  useGetTransactions,
  getGetWalletQueryKey,
  getGetTransactionsQueryKey,
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Wallet as WalletIcon, ArrowUpRight, ArrowDownRight, CreditCard, Send, PlusCircle, CheckCircle2, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const topUpSchema = z.object({
  amount: z.coerce.number().min(1, "Amount must be at least 1"),
  source: z.enum(["bank_transfer", "upi", "card", "cash"]),
});

const sendSchema = z.object({
  recipient_email: z.string().email("Invalid email"),
  amount: z.coerce.number().min(1, "Amount must be at least 1"),
  note: z.string().optional(),
});

const paySchema = z.object({
  merchant: z.string().min(2, "Merchant name is required"),
  amount: z.coerce.number().min(1, "Amount must be at least 1"),
  description: z.string().optional(),
  suggested_category: z.string().optional(),
});

export default function Wallet() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  const { data: wallet, isLoading: walletLoading } = useGetWallet({ query: { queryKey: getGetWalletQueryKey() } });
  const { data: transactionsRes, isLoading: txLoading } = useGetTransactions(
    { limit: 10 }, 
    { query: { queryKey: getGetTransactionsQueryKey({ limit: 10 }) } }
  );

  const currency = user?.currency || "USD";

  const topUpMutation = useTopUpWallet();
  const sendMutation = useSendMoney();
  const payMutation = useMakePayment();

  const topUpForm = useForm<z.infer<typeof topUpSchema>>({
    resolver: zodResolver(topUpSchema),
    defaultValues: { amount: 0, source: "bank_transfer" },
  });

  const sendForm = useForm<z.infer<typeof sendSchema>>({
    resolver: zodResolver(sendSchema),
    defaultValues: { amount: 0, recipient_email: "", note: "" },
  });

  const payForm = useForm<z.infer<typeof paySchema>>({
    resolver: zodResolver(paySchema),
    defaultValues: { amount: 0, merchant: "", description: "", suggested_category: "shopping" },
  });

  const onTopUp = (data: z.infer<typeof topUpSchema>) => {
    topUpMutation.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Top-up successful", description: `Added ${formatCurrency(data.amount, currency)} to wallet` });
        topUpForm.reset();
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Top-up failed", description: err.message, variant: "destructive" });
      }
    });
  };

  const onSend = (data: z.infer<typeof sendSchema>) => {
    sendMutation.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Money sent", description: `Sent ${formatCurrency(data.amount, currency)} to ${data.recipient_email}` });
        sendForm.reset();
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Transfer failed", description: err.message, variant: "destructive" });
      }
    });
  };

  const onPay = (data: z.infer<typeof paySchema>) => {
    payMutation.mutate({ data }, {
      onSuccess: (res) => {
        toast({ 
          title: "Payment successful", 
          description: `Paid ${formatCurrency(data.amount, currency)} to ${data.merchant}` 
        });
        if (res.ai_suggestion) {
          toast({
            title: "AI Category Assigned",
            description: `Categorized as ${res.ai_suggestion.category} (${(res.ai_suggestion.confidence * 100).toFixed(0)}% match)`,
          });
        }
        payForm.reset();
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Payment failed", description: err.message, variant: "destructive" });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Wallet</h1>
          <p className="text-muted-foreground">Manage balances and execute transactions.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Balance & Actions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Main Balance Card */}
          <Card className="bg-primary text-primary-foreground border-none overflow-hidden relative shadow-lg">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <WalletIcon className="w-48 h-48 transform rotate-12" />
            </div>
            <CardHeader>
              <CardTitle className="text-primary-foreground/80 text-sm font-medium uppercase tracking-wider">
                Total Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              {walletLoading ? (
                <Skeleton className="h-12 w-48 bg-primary-foreground/20" />
              ) : (
                <div className="text-5xl font-bold tracking-tight">
                  {formatCurrency(wallet?.balance || 0, currency)}
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4 mt-8 pt-6 border-t border-primary-foreground/20">
                <div>
                  <p className="text-primary-foreground/70 text-xs uppercase tracking-wider font-semibold mb-1">Monthly In</p>
                  <p className="text-xl font-semibold flex items-center gap-1">
                    <ArrowDownRight className="h-5 w-5 text-emerald-300" />
                    {formatCurrency(wallet?.total_received_month || 0, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-primary-foreground/70 text-xs uppercase tracking-wider font-semibold mb-1">Monthly Out</p>
                  <p className="text-xl font-semibold flex items-center gap-1">
                    <ArrowUpRight className="h-5 w-5 text-red-300" />
                    {formatCurrency(wallet?.total_spent_month || 0, currency)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Tabs */}
          <Card>
            <CardContent className="p-0">
              <Tabs defaultValue="pay" className="w-full">
                <TabsList className="w-full grid grid-cols-3 rounded-none rounded-t-xl h-14 border-b border-border bg-muted/30">
                  <TabsTrigger value="pay" className="data-[state=active]:bg-background rounded-none border-b-2 border-transparent data-[state=active]:border-primary">
                    <CreditCard className="w-4 h-4 mr-2" /> Pay
                  </TabsTrigger>
                  <TabsTrigger value="send" className="data-[state=active]:bg-background rounded-none border-b-2 border-transparent data-[state=active]:border-primary">
                    <Send className="w-4 h-4 mr-2" /> Send
                  </TabsTrigger>
                  <TabsTrigger value="topup" className="data-[state=active]:bg-background rounded-none border-b-2 border-transparent data-[state=active]:border-primary">
                    <PlusCircle className="w-4 h-4 mr-2" /> Top-up
                  </TabsTrigger>
                </TabsList>
                
                {/* Pay Form */}
                <TabsContent value="pay" className="p-6">
                  <Form {...payForm}>
                    <form onSubmit={payForm.handleSubmit(onPay)} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={payForm.control} name="merchant" render={({ field }) => (
                          <FormItem className="col-span-2">
                            <FormLabel>Merchant Name</FormLabel>
                            <FormControl><Input placeholder="e.g. Starbucks, Amazon" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={payForm.control} name="amount" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Amount</FormLabel>
                            <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={payForm.control} name="suggested_category" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Category (Optional)</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="food">Food</SelectItem>
                                <SelectItem value="transport">Transport</SelectItem>
                                <SelectItem value="shopping">Shopping</SelectItem>
                                <SelectItem value="entertainment">Entertainment</SelectItem>
                                <SelectItem value="utilities">Utilities</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={payForm.control} name="description" render={({ field }) => (
                          <FormItem className="col-span-2">
                            <FormLabel>Note</FormLabel>
                            <FormControl><Input placeholder="What was this for?" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <Button type="submit" className="w-full mt-2" disabled={payMutation.isPending}>
                        {payMutation.isPending ? "Processing..." : "Make Payment"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                {/* Send Form */}
                <TabsContent value="send" className="p-6">
                  <Form {...sendForm}>
                    <form onSubmit={sendForm.handleSubmit(onSend)} className="space-y-4">
                      <FormField control={sendForm.control} name="recipient_email" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Recipient Email</FormLabel>
                          <FormControl><Input placeholder="friend@university.edu" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={sendForm.control} name="amount" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Amount</FormLabel>
                          <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={sendForm.control} name="note" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Note (Optional)</FormLabel>
                          <FormControl><Input placeholder="Dinner split..." {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <Button type="submit" className="w-full mt-2" disabled={sendMutation.isPending}>
                        {sendMutation.isPending ? "Sending..." : "Send Money"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                {/* Top-up Form */}
                <TabsContent value="topup" className="p-6">
                  <Form {...topUpForm}>
                    <form onSubmit={topUpForm.handleSubmit(onTopUp)} className="space-y-4">
                      <FormField control={topUpForm.control} name="amount" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Amount</FormLabel>
                          <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={topUpForm.control} name="source" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Funding Source</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                              <SelectItem value="upi">UPI / Mobile Payment</SelectItem>
                              <SelectItem value="card">Debit/Credit Card</SelectItem>
                              <SelectItem value="cash">Cash Deposit</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <Button type="submit" className="w-full mt-2" disabled={topUpMutation.isPending}>
                        {topUpMutation.isPending ? "Processing..." : "Add Funds"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Recent Transactions List */}
        <Card className="lg:col-span-1 flex flex-col">
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-lg flex items-center gap-2">
              <History className="h-5 w-5" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto p-0">
            {txLoading ? (
              <div className="p-4 space-y-4">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : transactionsRes?.transactions && transactionsRes.transactions.length > 0 ? (
              <div className="divide-y divide-border">
                {transactionsRes.transactions.map((tx) => (
                  <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                        tx.type === 'credit' ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-muted text-muted-foreground"
                      )}>
                        {tx.type === 'credit' ? <ArrowDownRight className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                      </div>
                      <div className="overflow-hidden">
                        <p className="font-medium text-sm truncate">{tx.merchant || tx.description || 'Transaction'}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(tx.created_at)}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className={cn(
                        "font-semibold text-sm",
                        tx.type === 'credit' ? "text-emerald-500" : ""
                      )}>
                        {tx.type === 'credit' ? '+' : '-'}{formatCurrency(tx.amount, currency)}
                      </p>
                      <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 mt-1 font-normal capitalize">
                        {tx.category}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-muted-foreground flex flex-col items-center">
                <History className="h-10 w-10 mb-2 opacity-20" />
                <p>No recent activity</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
