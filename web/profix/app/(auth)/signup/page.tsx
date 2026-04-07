"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Building2, Mail, Lock, User, Phone, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react"
import Image from "next/image"
import { useAuth } from "@/lib/auth"
import { Loader2 } from "lucide-react"

export default function SignUpPage() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { handleSignup } = useAuth()
  return (
    <div className="min-h-screen flex">
      {/* Left side - Branding and benefits */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary p-12 flex-col justify-between relative overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-20 left-20 w-64 h-64 border-2 border-white rounded-full" />
          <div className="absolute bottom-20 right-20 w-96 h-96 border-2 border-white rounded-full" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] border-2 border-white rounded-full" />
        </div>

        <div className="relative z-10">
          {/* Logo */}
          <div className="mb-16">
            <Image src="/profix-logo-white.svg" alt="Profix" width={160} height={48} className="h-12 w-auto" />
          </div>

          {/* Headline */}
          <div className="space-y-6">
            <h1 className="text-5xl font-bold text-white leading-tight">
              Hotel Invoice Intelligence,
              <br />
              Simplified
            </h1>
            <p className="text-xl text-white/80 leading-relaxed max-w-md">
              Join leading hotels in automating invoice verification, USALI categorization, and financial forecasting.
            </p>
          </div>
        </div>

        {/* Benefits */}
        <div className="relative z-10 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-white shrink-0 mt-0.5" />
            <div>
              <p className="text-white font-medium">AI-Powered Verification</p>
              <p className="text-white/70 text-sm">Automatically verify invoices against POs and budgets</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-white shrink-0 mt-0.5" />
            <div>
              <p className="text-white font-medium">USALI Compliance</p>
              <p className="text-white/70 text-sm">Automatic categorization following industry standards</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-white shrink-0 mt-0.5" />
            <div>
              <p className="text-white font-medium">Financial Forecasting</p>
              <p className="text-white/70 text-sm">Rolling forecasts with budget variance analysis</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - Sign up form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8">
            <div className="bg-primary rounded-2xl p-6 inline-block">
              <Image src="/profix-logo-white.svg" alt="Profix" width={120} height={36} className="h-9 w-auto" />
            </div>
          </div>

          {/* Header */}
          <div className="space-y-2">
            <h2 className="text-3xl font-bold text-foreground">Create your account</h2>
            <p className="text-muted-foreground">Start your 14-day free trial. No credit card required.</p>
          </div>

          {/* Form */}
          <Card className="p-8 border shadow-sm">
            <form
              className="space-y-5"
              onSubmit={async (e) => {
                e.preventDefault()
                setError(null)
                setIsLoading(true)

                try {
                  const result = await handleSignup({
                    full_name: name,
                    email: email,
                    password: password,
                  })

                  if (!result.success) {
                    setError(result.error || "Signup failed")
                    setIsLoading(false)
                  }
                  // If success, handleSignup will navigate automatically
                  // No need to set isLoading to false, as navigation happens
                } catch (err) {
                  const errorMessage = err instanceof Error 
                    ? err.message 
                    : typeof err === 'string' 
                      ? err 
                      : JSON.stringify(err)
                  setError(errorMessage)
                  setIsLoading(false)
                }
              }}
            >
              {/* Error Message */}
              {error && (
                <div className="rounded-md bg-destructive/10 p-3 flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  <span>{error}</span>
                </div>
              )}

              {/* Full Name */}
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium">
                  Full Name
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="John Smith"
                    className="pl-10 h-11"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">
                  Work Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="john@hotel.com"
                    className="pl-10 h-11"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="Create a strong password"
                    className="pl-10 h-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Must be at least 8 characters with a mix of letters and numbers
                </p>
              </div>

              {/* Submit Button */}
              <Button type="submit" className="w-full h-11 text-base font-medium" size="lg" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Get Started
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </>
                )}
              </Button>

              {/* Terms */}
              <p className="text-xs text-center text-muted-foreground">
                By signing up, you agree to our{" "}
                <Link href="/terms" className="text-primary hover:underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-primary hover:underline">
                  Privacy Policy
                </Link>
              </p>
            </form>
          </Card>

          {/* Sign in link */}
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
