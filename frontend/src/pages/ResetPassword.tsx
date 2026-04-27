// Reset password form. Reads ?token= from URL, validates new password with Zod,
// and posts to /api/auth/reset-password. Auto-logs in if the API returns an access_token.
import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock } from "lucide-react";
import axios from "axios";
import { api, useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/\d/, "Must contain a digit"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type ResetFormData = z.infer<typeof resetSchema>;

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setToken, checkAuth } = useAuth();
  const navigate = useNavigate();

  const form = useForm<ResetFormData>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (data: ResetFormData) => {
    setError(null);
    try {
      const response = await api.post("/api/auth/reset-password", {
        token,
        password: data.password,
      });
      // If backend returns a JWT, auto-login and redirect instead of showing success page.
      const accessToken = response.data?.access_token;
      if (accessToken) {
        setToken(accessToken);
        await checkAuth(); // populate user state so app renders as logged-in immediately
        navigate("/", { replace: true });
        return;
      }
      setSuccess(true);
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Something went wrong. Please try again.");
      }
    }
  };

  if (!token) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-muted">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6 text-center space-y-4">
            <p className="text-muted-foreground">
              Invalid reset link. Please request a new one.
            </p>
            <Link
              to="/forgot-password"
              className="text-primary hover:underline text-sm"
            >
              Forgot password?
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-muted">
      <div className="w-full max-w-md px-4 animate-fade-in">
        <Card>
          <CardHeader className="text-center">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-heading">Reset Password</CardTitle>
            <p className="text-sm text-muted-foreground">PropNex CRM</p>
          </CardHeader>
          <CardContent>
            {success ? (
              <div className="text-center space-y-4" data-testid="reset-success">
                <p className="text-muted-foreground">
                  Your password has been reset successfully.
                </p>
                <Link to="/login" className="text-primary hover:underline text-sm">
                  Go to login
                </Link>
              </div>
            ) : (
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
                data-testid="reset-password-form"
              >
                <div className="space-y-2">
                  <Label htmlFor="reset-password">New Password</Label>
                  <Input
                    id="reset-password"
                    type="password"
                    placeholder="At least 8 characters"
                    data-testid="reset-password"
                    {...form.register("password")}
                  />
                  {form.formState.errors.password && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reset-confirm">Confirm Password</Label>
                  <Input
                    id="reset-confirm"
                    type="password"
                    placeholder="Repeat your password"
                    data-testid="reset-confirm"
                    {...form.register("confirmPassword")}
                  />
                  {form.formState.errors.confirmPassword && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                {error && (
                  <p
                    className="text-sm text-destructive text-center"
                    data-testid="reset-error"
                  >
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={form.formState.isSubmitting}
                  data-testid="reset-submit"
                >
                  {form.formState.isSubmitting
                    ? "Resetting..."
                    : "Reset Password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

