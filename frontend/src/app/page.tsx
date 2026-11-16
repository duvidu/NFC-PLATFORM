
"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

type Method = "TOTP" | "EMAIL";
type PageMode = "LOGIN" | "MFA" | "FORGOT" | "RESET";

export default function Home() {
  const router = useRouter();

  const [mode, setMode] = useState<PageMode>("LOGIN");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // MFA
  const [challengeToken, setChallengeToken] = useState("");
  const [methods, setMethods] = useState<Method[]>([]);
  const [method, setMethod] = useState<Method>("EMAIL");
  const [code, setCode] = useState("");

  // Forgot password
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showResetPasswords, setShowResetPasswords] = useState(false);

  const [resetEmail, setResetEmail] = useState("");

  // --------------------------------------------------
  // AUTHENTICATION CHECK
  // --------------------------------------------------

  useEffect(() => {
    const token = sessionStorage.getItem("accessToken");
    const savedUser = sessionStorage.getItem("user");

    if (!token || !savedUser) return;

    try {
      const user = JSON.parse(savedUser);

      if (user.role === "SUPER_ADMIN") {
        router.replace("/admin/dashboard");
      } else if (user.role === "CUSTOMER") {
        router.replace("/dashboard");
      }
    } catch {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");
    }
  }, [router]);

  // --------------------------------------------------
  // API HELPER
  // --------------------------------------------------

  async function apiRequest(
    endpoint: string,
    body: Record<string, unknown>
  ) {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        Array.isArray(data.message)
          ? data.message.join(", ")
          : data.message || "Request failed."
      );
    }

    return data;
  }

  // --------------------------------------------------
  // FINISH LOGIN
  // --------------------------------------------------

  function finishLogin(data: any) {
    if (!data.accessToken || !data.user) {
      throw new Error("Invalid authentication response.");
    }

    sessionStorage.setItem("accessToken", data.accessToken);
    sessionStorage.setItem("user", JSON.stringify(data.user));

    if (data.user.role === "SUPER_ADMIN") {
      router.replace("/admin/dashboard");
    } else {
      router.replace("/dashboard");
    }
  }

  // --------------------------------------------------
  // NORMAL LOGIN
  // --------------------------------------------------

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest("/auth/login", {
        email: email.trim(),
        password,
      });

      if (data.requiresTwoFactor) {
        setChallengeToken(data.challengeToken);

        const available: Method[] = data.methods || [];

        if (!available.length) {
          throw new Error("No verification method is available.");
        }

        setMethods(available);
        setMethod(available.includes("TOTP") ? "TOTP" : "EMAIL");
        setCode("");
        setPassword("");
        setMode("MFA");

        setSuccess(
          data.message || "Complete your two-factor verification."
        );

        return;
      }

      finishLogin(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // SEND MFA EMAIL OTP
  // --------------------------------------------------

  async function sendEmailCode() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest("/auth/2fa/login/email/send", {
        challengeToken,
      });

      setSuccess(data.message || "Verification code sent.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send code."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // VERIFY MFA
  // --------------------------------------------------

  async function verifyCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest("/auth/2fa/login/verify", {
        challengeToken,
        method,
        code,
      });

      finishLogin(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Verification failed."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // FORGOT PASSWORD - SEND OTP
  // --------------------------------------------------

  async function handleForgotPassword(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest("/auth/forgot-password", {
        email: resetEmail.trim().toLowerCase(),
      });

      setMode("RESET");

      setSuccess(
        data.message ||
          "If an account exists, a verification code has been sent to its registered email."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process your request."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // RESET PASSWORD
  // --------------------------------------------------

  async function handleResetPassword(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (newPassword.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest("/auth/reset-password", {
        email: resetEmail.trim().toLowerCase(),
        code: resetCode,
        newPassword,
        confirmNewPassword: confirmPassword,
      });

      setSuccess(
        data.message || "Password reset successfully. Please sign in."
      );

      setPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setResetCode("");

      setMode("LOGIN");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reset password."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------

  function openForgotPassword() {
    setError("");
    setSuccess("");
    setResetEmail(email);
    setResetCode("");
    setNewPassword("");
    setConfirmPassword("");
    setMode("FORGOT");
  }

  function backToLogin() {
    setMode("LOGIN");
    setError("");
    setSuccess("");
    setCode("");
    setResetCode("");
    setChallengeToken("");
    setMethods([]);
  }

  function backToForgotPassword() {
    setMode("FORGOT");
    setError("");
    setSuccess("");
    setResetCode("");
  }

  // --------------------------------------------------
  // STYLING
  // --------------------------------------------------

  const inputClass =
    "w-full py-4 px-4 rounded-xl bg-[#0B1220] border border-white/10 text-white text-sm outline-none focus:border-blue-500 transition placeholder:text-gray-600";

  const primaryButton =
    "w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-white transition";

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <main className="min-h-screen bg-[#080D18] text-white flex items-center justify-center p-5">

      <div className="w-full max-w-[1050px] grid md:grid-cols-2 bg-[#101827] border border-white/10 rounded-3xl overflow-hidden shadow-2xl">

        {/* BRANDING */}

        <section className="hidden md:flex flex-col justify-between p-12 bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950">

          <div>
            <h1 className="font-bold text-xl tracking-wider">
              NFC PLATFORM
            </h1>

            <p className="text-blue-200 text-xs tracking-[3px] mt-2">
              DIGITAL IDENTITY
            </p>

            <div className="mt-28">
              <p className="text-blue-200 text-sm font-semibold tracking-[3px]">
                SMART CONNECTIONS
              </p>

              <h2 className="text-4xl font-bold leading-tight mt-5">
                One Tap.
                <br />
                Endless
                <br />
                Possibilities.
              </h2>

              <p className="text-blue-100/80 mt-6 text-sm leading-7">
                Manage your digital business identity and
                connect with customers using NFC technology.
              </p>
            </div>
          </div>

          <div className="border-t border-white/20 pt-6">
            <p className="text-blue-100/70 text-xs">
              Secure Digital Business Card Management
            </p>
          </div>
        </section>

        {/* AUTHENTICATION */}

        <section className="p-7 sm:p-12 flex flex-col justify-center">

          {/* ====================================== */}
          {/* LOGIN */}
          {/* ====================================== */}

          {mode === "LOGIN" && (
            <>
              <div className="mb-9">
                <p className="text-blue-400 text-xs tracking-widest mb-4">
                  SECURE ACCOUNT ACCESS
                </p>

                <h2 className="text-3xl font-bold">
                  Welcome back
                </h2>

                <p className="text-gray-400 text-sm mt-3">
                  Sign in to your NFC Platform account.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-5">

                <div>
                  <label className="block text-sm text-gray-300 mb-2">
                    Email Address
                  </label>

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder="Enter email address"
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-sm text-gray-300">
                      Password
                    </label>

                    <button
                      type="button"
                      onClick={openForgotPassword}
                      className="text-blue-400 text-xs hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      placeholder="Enter password"
                      className={`${inputClass} pr-16`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-400 text-xs"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={primaryButton}
                >
                  {loading ? "Signing in..." : "Sign In"}
                </button>

              </form>
            </>
          )}

          {/* ====================================== */}
          {/* TWO FACTOR AUTHENTICATION */}
          {/* ====================================== */}

          {mode === "MFA" && (
            <>
              <div className="mb-8">
                <div className="w-14 h-14 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center text-2xl mb-6">
                  🔐
                </div>

                <h2 className="text-3xl font-bold">
                  Verify your identity
                </h2>

                <p className="text-gray-400 text-sm mt-3">
                  Complete your second verification step to continue.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6">

                {methods.includes("TOTP") && (
                  <button
                    type="button"
                    onClick={() => {
                      setMethod("TOTP");
                      setCode("");
                      setError("");
                      setSuccess("");
                    }}
                    className={`rounded-xl border p-4 text-sm ${
                      method === "TOTP"
                        ? "border-blue-500 bg-blue-500/15 text-blue-400"
                        : "border-white/10 text-gray-400"
                    }`}
                  >
                    📱 Authenticator
                  </button>
                )}

                {methods.includes("EMAIL") && (
                  <button
                    type="button"
                    onClick={() => {
                      setMethod("EMAIL");
                      setCode("");
                      setError("");
                      setSuccess("");
                    }}
                    className={`rounded-xl border p-4 text-sm ${
                      method === "EMAIL"
                        ? "border-blue-500 bg-blue-500/15 text-blue-400"
                        : "border-white/10 text-gray-400"
                    }`}
                  >
                    ✉ Email OTP
                  </button>
                )}

              </div>

              <form onSubmit={verifyCode} className="space-y-5">

                <div>
                  <label className="block text-sm text-gray-300 mb-2">
                    {method === "TOTP"
                      ? "Authenticator Code"
                      : "Email Verification Code"}
                  </label>

                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    required
                    placeholder="Enter 6-digit code"
                    className={`${inputClass} text-center text-2xl tracking-[10px]`}
                  />
                </div>

                {method === "EMAIL" && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={sendEmailCode}
                    className="text-blue-400 text-sm hover:underline disabled:opacity-50"
                  >
                    Resend verification code
                  </button>
                )}

                {error && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-300 text-sm">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || code.length !== 6}
                  className={primaryButton}
                >
                  {loading ? "Verifying..." : "Verify & Sign In"}
                </button>

                <button
                  type="button"
                  onClick={backToLogin}
                  className="w-full py-3 text-gray-400 hover:text-white text-sm"
                >
                  ← Back to Login
                </button>

              </form>
            </>
          )}

          {/* ====================================== */}
          {/* FORGOT PASSWORD */}
          {/* ====================================== */}

          {mode === "FORGOT" && (
            <>
              <div className="mb-8">

                <div className="w-14 h-14 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center text-2xl mb-6">
                  ✉
                </div>

                <h2 className="text-3xl font-bold">
                  Forgot Password?
                </h2>

                <p className="text-gray-400 text-sm mt-3 leading-6">
                  Enter your registered email address.
                  We will send you a verification code to
                  reset your password.
                </p>

              </div>

              <form
                onSubmit={handleForgotPassword}
                className="space-y-5"
              >

                <div>
                  <label className="block text-sm text-gray-300 mb-2">
                    Registered Email Address
                  </label>

                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    placeholder="Enter your registered email"
                    autoComplete="email"
                    className={inputClass}
                  />
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={primaryButton}
                >
                  {loading ? "Sending..." : "Send Verification Code"}
                </button>

                <button
                  type="button"
                  onClick={backToLogin}
                  className="w-full py-3 text-gray-400 hover:text-white text-sm"
                >
                  ← Back to Login
                </button>

              </form>
            </>
          )}

          {/* ====================================== */}
          {/* RESET PASSWORD */}
          {/* ====================================== */}

          {mode === "RESET" && (
            <>
              <div className="mb-8">

                <div className="w-14 h-14 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center text-2xl mb-6">
                  🔒
                </div>

                <h2 className="text-3xl font-bold">
                  Reset Password
                </h2>

                <p className="text-gray-400 text-sm mt-3 leading-6">
                  Enter the verification code sent to your
                  registered email and create a new password.
                </p>

                <p className="text-blue-400 text-xs mt-3 break-all">
                  {resetEmail}
                </p>

              </div>

              <form
                onSubmit={handleResetPassword}
                className="space-y-5"
              >

                <div>
                  <label className="block text-sm text-gray-300 mb-2">
                    Email Verification Code
                  </label>

                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={resetCode}
                    onChange={(e) =>
                      setResetCode(
                        e.target.value.replace(/\D/g, "").slice(0, 6)
                      )
                    }
                    required
                    placeholder="Enter 6-digit code"
                    className={`${inputClass} text-center tracking-[8px] text-xl`}
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-300 mb-2">
                    New Password
                  </label>

                  <input
                    type={showResetPasswords ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={12}
                    maxLength={72}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-300 mb-2">
                    Confirm New Password
                  </label>

                  <input
                    type={showResetPasswords ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={12}
                    maxLength={72}
                    autoComplete="new-password"
                    placeholder="Confirm new password"
                    className={inputClass}
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showResetPasswords}
                    onChange={(e) =>
                      setShowResetPasswords(e.target.checked)
                    }
                    className="accent-blue-500"
                  />
                  Show passwords
                </label>

                <div className="rounded-xl bg-blue-500/5 border border-blue-500/15 p-4">
                  <p className="text-xs text-blue-300 font-medium mb-2">
                    Password Requirements
                  </p>

                  <p className="text-xs text-gray-400">
                    Minimum 12 characters. Use uppercase,
                    lowercase, numbers and symbols.
                  </p>
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-300 text-sm">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    loading ||
                    resetCode.length !== 6 ||
                    newPassword.length < 12
                  }
                  className={primaryButton}
                >
                  {loading ? "Resetting Password..." : "Reset Password"}
                </button>

                <button
                  type="button"
                  onClick={backToForgotPassword}
                  className="w-full py-3 text-gray-400 hover:text-white text-sm"
                >
                  ← Back
                </button>

              </form>
            </>
          )}

          {/* FOOTER */}

          <div className="mt-9 pt-6 border-t border-white/10 text-center text-xs text-gray-500">
            Protected by NFC PLATFORM security
          </div>

        </section>
      </div>
    </main>
  );
}
