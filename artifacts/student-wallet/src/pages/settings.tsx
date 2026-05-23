import { 
  useUpdateProfile, 
  useGetCurrentUser,
  getGetCurrentUserQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { UserCircle, Settings as SettingsIcon, Save } from "lucide-react";
import { useEffect } from "react";
import { formatCurrency } from "@/lib/format";

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  currency: z.string().min(1, "Please select a currency"),
  monthly_income: z.coerce.number().min(0, "Cannot be negative").optional(),
});

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey() } });
  
  const updateMutation = useUpdateProfile();

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: "",
      currency: "USD",
      monthly_income: 0
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name,
        currency: user.currency,
        monthly_income: user.monthly_income || 0,
      });
    }
  }, [user, form]);

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    updateMutation.mutate(
      { data },
      {
        onSuccess: () => {
          toast({ title: "Profile updated successfully" });
          queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        },
        onError: (err) => {
          toast({ title: "Update failed", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  if (isLoading) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-10 w-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary shadow-sm">
          <SettingsIcon className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your account preferences.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <UserCircle className="h-5 w-5" /> Profile Information
          </CardTitle>
          <CardDescription>
            Update your personal details and system preferences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-8 p-4 bg-muted/30 rounded-lg border border-border flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Account Email</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
            <div className="text-xs bg-secondary px-2 py-1 rounded text-secondary-foreground font-medium">
              Verified
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="currency" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Primary Currency</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="EUR">EUR (€)</SelectItem>
                        <SelectItem value="GBP">GBP (£)</SelectItem>
                        <SelectItem value="INR">INR (₹)</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">Used for all dashboard displays</p>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="monthly_income" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monthly Allowance/Income</FormLabel>
                    <FormControl><Input type="number" step="1" {...field} /></FormControl>
                    <p className="text-xs text-muted-foreground mt-1">Helps AI calculate savings potential</p>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={updateMutation.isPending} className="gap-2">
                  <Save className="h-4 w-4" /> 
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
