
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Mail, Lock, User, AlertCircle } from 'lucide-react';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Capacitor } from '@capacitor/core';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AuthModal = ({ isOpen, onClose, onSuccess }: AuthModalProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [emailError, setEmailError] = useState<string | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [showEmailSent, setShowEmailSent] = useState(false);
  const [sentToEmail, setSentToEmail] = useState('');
  const { toast } = useToast();

  // Initialize Google Auth for native platforms - COMMENTED OUT
  // useEffect(() => {
  //   const initializeGoogleAuth = async () => {
  //     try {
  //       if (Capacitor.isNativePlatform()) {
  //         await GoogleAuth.initialize();
  //       }
  //     } catch (error) {
  //       console.log('Google Auth initialization skipped for web platform');
  //     }
  //   };
  //   
  //   initializeGoogleAuth();
  // }, []);

  // Google Auth handler - COMMENTED OUT
  // const handleGoogleAuth = async () => {
  //   setIsGoogleLoading(true);
  //   try {
  //     if (Capacitor.isNativePlatform()) {
  //       // Native mobile platforms
  //       const result = await GoogleAuth.signIn();
  //       
  //       if (result.authentication?.idToken) {
  //         const { data, error } = await supabase.auth.signInWithIdToken({
  //           provider: 'google',
  //           token: result.authentication.idToken,
  //         });

  //         if (error) {
  //           toast({
  //             title: "Authentication Error",
  //             description: error.message,
  //             variant: "destructive",
  //           });
  //         } else {
  //           toast({
  //             title: "Success!",
  //             description: "Signed in with Google successfully",
  //           });
  //           onSuccess();
  //         }
  //       } else {
  //         throw new Error("No ID token received from Google");
  //       }
  //     } else {
  //       // Web platform - use Supabase's Google auth (no client ID needed)
  //       console.log('Starting Google OAuth with redirect to:', `${window.location.origin}/`);
  //       const { data, error } = await supabase.auth.signInWithOAuth({
  //         provider: 'google',
  //         options: {
  //           redirectTo: `${window.location.origin}/`,
  //         }
  //       });

  //       console.log('Google OAuth response:', { data, error });
  //       
  //       if (error) {
  //         console.error('Supabase OAuth error:', error);
  //         throw error;
  //       }
  //       // For web OAuth, the user will be redirected, so we don't call onSuccess here
  //     }
  //   } catch (error: any) {
  //     console.error('Google Auth Error:', error);
  //     toast({
  //       title: "Google Sign-In Error",
  //       description: error.message || "Failed to sign in with Google. Please try email/password instead.",
  //       variant: "destructive",
  //     });
  //   } finally {
  //     setIsGoogleLoading(false);
  //   }
  // };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state change in modal:', event, session?.user?.id);
      if (event === 'SIGNED_IN' && session && isOpen) {
        toast({
          title: "Welcome!",
          description: "You have been signed in successfully.",
        });
        onSuccess();
      }
    });

    return () => subscription.unsubscribe();
  }, [onSuccess, toast, isOpen]);

  const validateEmail = (email: string) => {
    // More comprehensive email validation
    const trimmedEmail = email.trim().toLowerCase();
    
    // Basic format check
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    
    if (!emailRegex.test(trimmedEmail)) {
      return false;
    }
    
    // Additional checks for common invalid patterns
    const parts = trimmedEmail.split('@');
    if (parts.length !== 2) return false;
    
    const [localPart, domain] = parts;
    
    // Local part validation
    if (localPart.length === 0 || localPart.length > 64) return false;
    if (localPart.startsWith('.') || localPart.endsWith('.')) return false;
    if (localPart.includes('..')) return false;
    
    // Domain validation
    if (domain.length === 0 || domain.length > 253) return false;
    if (domain.startsWith('.') || domain.endsWith('.')) return false;
    if (domain.startsWith('-') || domain.endsWith('-')) return false;
    if (!domain.includes('.')) return false;
    
    // Check for valid TLD (at least 2 characters)
    const domainParts = domain.split('.');
    const tld = domainParts[domainParts.length - 1];
    if (tld.length < 2) return false;
    
    // Check for invalid characters in domain
    if (!/^[a-zA-Z0-9.-]+$/.test(domain)) return false;
    
    return true;
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEmail = e.target.value;
    setEmail(newEmail);
    
    if (newEmail.trim() === '') {
      setEmailError(null);
    } else if (!validateEmail(newEmail)) {
      setEmailError('Please enter a valid email address');
    } else {
      setEmailError(null);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim()) {
      setEmailError('Email is required');
      return;
    }
    
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }
    
    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        console.error('Sign in error:', error);
        toast({
          title: "Sign in failed",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      if (data.user) {
        toast({
          title: "Welcome back!",
          description: "You have been signed in successfully.",
        });
        onSuccess();
        onClose();
      }
    } catch (error) {
      console.error('Unexpected sign in error:', error);
      toast({
        title: "Sign in failed",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim()) {
      setEmailError('Email is required');
      return;
    }
    
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }
    
    setIsLoading(true);

    try {
      // First check if user already exists by attempting to sign in
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: 'dummy-password-check'
      });

      // If sign in doesn't throw an "Invalid login credentials" error, user might exist
      if (signInError && signInError.message !== 'Invalid login credentials') {
        // Check if it's a different type of error that suggests user exists
        if (signInError.message.includes('Email not confirmed') || 
            signInError.message.includes('not confirmed')) {
          toast({
            title: "Account already exists",
            description: "You already have an account with this email. Please check your email for the confirmation link, or try signing in if you've already confirmed your account.",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }
      }

      // Proceed with signup
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/email-confirmed`
        }
      });

      // Log the response to see what's happening
      console.log('Sign up response:', { data, error });

      if (error) {
        console.error('Sign up error:', error);
        
        // Check if it's a user already exists error
        if (error.message?.includes('User already registered') || 
            error.message?.includes('already registered') ||
            error.message?.includes('already exists') ||
            error.message?.includes('already been registered')) {
          toast({
            title: "Account already exists",
            description: "You already have an account with this email. Try signing in instead, or reset your password if you've forgotten it.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Sign up failed",
            description: error.message,
            variant: "destructive",
          });
        }
        return;
      }

      if (data.user) {
        // Additional check: if confirmation_sent_at exists but created_at is old, user likely exists
        if (data.user.confirmation_sent_at) {
          const userCreatedAt = new Date(data.user.created_at);
          const confirmationSentAt = new Date(data.user.confirmation_sent_at);
          const timeDiff = confirmationSentAt.getTime() - userCreatedAt.getTime();
          
          // If confirmation was sent more than 30 seconds after user creation, this is likely an existing user
          if (timeDiff > 30000) {
            toast({
              title: "Account already exists",
              description: "You already have an account with this email. Please check your email for the confirmation link, or try signing in if you've already confirmed your account.",
              variant: "destructive",
            });
            return;
          }
        }
        
        // If user is automatically confirmed, show success and close
        if (data.user.email_confirmed_at) {
          toast({
            title: "Welcome!",
            description: "Your account has been created successfully.",
          });
          onSuccess();
          onClose();
        } else {
          // Show email confirmation screen for new users
          setSentToEmail(email.trim());
          setShowEmailSent(true);
        }
      }
    } catch (error) {
      console.error('Unexpected sign up error:', error);
      toast({
        title: "Sign up failed",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!resetEmail.trim()) {
      toast({
        title: "Email required",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }
    
    if (!validateEmail(resetEmail)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }
    
    setIsResetting(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        console.error('Password reset error:', error);
        toast({
          title: "Password reset failed",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Password reset sent",
        description: "Check your email for a password reset link.",
      });
      
      setShowForgotPassword(false);
      setResetEmail('');
    } catch (error) {
      console.error('Unexpected password reset error:', error);
      toast({
        title: "Password reset failed",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const resetForm = () => {
    setEmail('');
    setPassword('');
    
    setEmailError(null);
    setIsLoading(false);
    setShowForgotPassword(false);
    setResetEmail('');
    setShowEmailSent(false);
    setSentToEmail('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-w-[90vw] bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 gap-2">
        <DialogHeader className="relative z-10">
          <DialogTitle className="text-2xl font-bold text-center text-gray-900 dark:text-gray-100">
            Welcome to Inverso
          </DialogTitle>
        </DialogHeader>
        
        {/* Google Sign-In Button - COMMENTED OUT */}
        {/* <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            className="w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
            onClick={handleGoogleAuth}
            disabled={isGoogleLoading}
          >
            {isGoogleLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                <path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#fbbc05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#ea4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            Continue with Google
          </Button>
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-gray-300 dark:border-gray-600" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white dark:bg-gray-800 px-2 text-gray-500 dark:text-gray-400">Or continue with email</span>
          </div>
        </div> */}
        
        {showEmailSent ? (
          <div className="space-y-6 text-center p-2">
            <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto">
              <Mail className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
            </div>
            
            <div className="space-y-3">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                Check Your Email
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                We sent a confirmation link to:
              </p>
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400 break-all px-2">
                {sentToEmail}
              </p>
            </div>
            
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 mx-2 border border-blue-100 dark:border-blue-800">
              <p className="text-sm text-blue-800 dark:text-blue-200 leading-relaxed">
                Click the link in your email to confirm your account and start using Inverso!
              </p>
            </div>
            
            <div className="space-y-4 px-2">
              <Button
                onClick={() => {
                  setShowEmailSent(false);
                  resetForm();
                }}
                variant="outline"
                className="w-full rounded-xl py-3"
              >
                Sign In
              </Button>
              
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed px-2">
                Didn't receive the email? Check your spam folder or try signing up again.
              </p>
            </div>
          </div>
        ) : showForgotPassword ? (
          <div className="space-y-4">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                Reset Password
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Enter your email address and we'll send you a password reset link.
              </p>
            </div>
            
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="reset-email"
                    type="email"
                    placeholder="Enter your email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="pl-10 rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
                    required
                  />
                </div>
              </div>
              
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForgotPassword(false)}
                  className="flex-1 rounded-xl"
                  disabled={isResetting}
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={isResetting}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl"
                >
                  {isResetting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    'Send Reset Link'
                  )}
                </Button>
              </div>
            </form>
          </div>
        ) : (
          <Tabs defaultValue="signin" className="w-full" onValueChange={resetForm}>
            <TabsList className="grid w-full grid-cols-2 bg-gray-100 dark:bg-gray-700 rounded-xl">
              <TabsTrigger value="signin" className="rounded-lg">Sign In</TabsTrigger>
              <TabsTrigger value="signup" className="rounded-lg">Sign Up</TabsTrigger>
            </TabsList>
          
          <TabsContent value="signin" className="space-y-4">
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="signin-email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="signin-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={handleEmailChange}
                    className={`pl-10 rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 ${
                      emailError ? 'border-red-500 dark:border-red-400' : ''
                    }`}
                    required
                  />
                </div>
                {emailError && (
                  <div className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    {emailError}
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="signin-password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="signin-password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
                    required
                  />
                </div>
              </div>
              
              <div className="mt-4">
                <Button
                  type="submit"
                  disabled={isLoading || !!emailError}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl py-3 h-auto"
                >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
                </Button>
              </div>
              
              <div className="text-center">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setShowForgotPassword(true)}
                  className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 p-0 h-auto"
                  disabled={isLoading}
                >
                  Forgot your password?
                </Button>
              </div>
            </form>
          </TabsContent>
          
          <TabsContent value="signup" className="space-y-4">
            <form onSubmit={handleSignUp} className="space-y-4">
              
              <div className="space-y-2">
                <Label htmlFor="signup-email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={handleEmailChange}
                    className={`pl-10 rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 ${
                      emailError ? 'border-red-500 dark:border-red-400' : ''
                    }`}
                    required
                  />
                </div>
                {emailError && (
                  <div className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    {emailError}
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="signup-password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 rounded-xl bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
                    required
                    minLength={6}
                  />
                </div>
              </div>
              
              <div className="mt-4">
                <Button
                  type="submit"
                  disabled={isLoading || !!emailError}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl py-3 h-auto"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  'Create Account'
                )}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AuthModal;
