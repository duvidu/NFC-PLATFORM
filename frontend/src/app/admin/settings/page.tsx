
"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3001/api";

type TwoFactorStatus = {
  enabled: boolean;
  authenticatorEnabled: boolean;
  emailEnabled: boolean;
  email: string;
};

export default function AdminSettingsPage() {
  const router = useRouter();

  const [admin, setAdmin] = useState<any>(null);
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [showPasswords, setShowPasswords] = useState(false);

  const [qrCode, setQrCode] = useState("");
  const [manualSecret, setManualSecret] = useState("");

  const [code, setCode] = useState("");
  const [disableMethod, setDisableMethod] = useState<"TOTP" | "EMAIL">("TOTP");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const inputClass =
    "w-full rounded-xl bg-[#0B1220] border border-white/10 px-4 py-3.5 text-white text-sm outline-none focus:border-blue-500 transition";

  async function apiRequest(
    path: string,
    method = "GET",
    body?: any,
  ) {
    const token = sessionStorage.getItem("accessToken");

    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        Array.isArray(data.message)
          ? data.message.join(", ")
          : data.message || "Request failed.",
      );
    }

    return data;
  }

  async function loadStatus() {
    try {
      const data = await apiRequest("/auth/2fa/status");
      setStatus(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load security settings.",
      );
    }
  }

  useEffect(() => {
    const token = sessionStorage.getItem("accessToken");
    const savedUser = sessionStorage.getItem("user");

    if (!token || !savedUser) {
      router.replace("/");
      return;
    }

    try {
      const user = JSON.parse(savedUser);

      if (user.role !== "SUPER_ADMIN") {
        router.replace("/");
        return;
      }

      setAdmin(user);

      const load = async () => {
        try {
          const response = await fetch(
            `${API_URL}/auth/2fa/status`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            },
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Unable to load 2FA.");
          }

          setStatus(data);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Unable to load 2FA.",
          );
        }
      };

      load();
    } catch {
      router.replace("/");
    }
  }, [router]);

  // Change password
  async function handleChangePassword(
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (newPassword.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/change-password",
        "PATCH",
        {
          currentPassword,
          newPassword,
          confirmNewPassword,
        },
      );

      setSuccess(data.message);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Password update failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Authenticator setup
  async function setupAuthenticator() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/2fa/totp/setup",
        "POST",
        { currentPassword },
      );

      setQrCode(data.qrCode);
      setManualSecret(data.manualSecret);

      setSuccess(data.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Setup failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Verify authenticator and enable
  async function enableAuthenticator() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/2fa/totp/enable",
        "POST",
        { code },
      );

      setSuccess(data.message);
      setCode("");
      setQrCode("");
      setManualSecret("");

      await loadStatus();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Verification failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Send email OTP for enabling email method
  async function setupEmailOtp() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/2fa/email/setup/send",
        "POST",
        { currentPassword },
      );

      setSuccess(data.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send email code.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Verify email setup code
  async function enableEmailOtp() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/2fa/email/setup/verify",
        "POST",
        { code },
      );

      setSuccess(data.message);
      setCode("");

      await loadStatus();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Email verification failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Request email code before disabling 2FA
  async function sendDisableEmailCode() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/2fa/disable/email/send",
        "POST",
        { currentPassword },
      );

      setDisableMethod("EMAIL");
      setSuccess(data.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send code.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Disable all 2FA methods
  async function disableTwoFactor() {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await apiRequest(
        "/auth/2fa/disable",
        "PATCH",
        {
          currentPassword,
          method: disableMethod,
          code,
        },
      );

      setSuccess(data.message);
      setCurrentPassword("");
      setCode("");

      await loadStatus();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to disable 2FA.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (!admin) {
    return (
      <div className="min-h-screen bg-[#080D18]" />
    );
  }

  return (
    <main className="min-h-screen bg-[#080D18] text-white p-5 md:p-10">

      <div className="max-w-4xl mx-auto">

        {/* Header and back button */}
        <div className="mb-8">

          <button
            type="button"
            onClick={() => router.push("/admin/dashboard")}
            className="text-blue-400 hover:text-blue-300 text-sm mb-7"
          >
            ← Back to Dashboard
          </button>

          <p className="text-blue-400 text-xs font-semibold tracking-[2px] uppercase mb-3">
            Administration
          </p>

          <h1 className="text-3xl font-bold">
            Settings
          </h1>

          <p className="text-gray-400 text-sm mt-2">
            Manage your administrator account and security.
          </p>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-300 text-sm">
            {success}
          </div>
        )}

        {/* Account information */}
        <section className="bg-[#101827] border border-white/10 rounded-2xl p-6 mb-6">

          <h2 className="font-semibold mb-6">
            👤 Account Information
          </h2>

          <div className="grid sm:grid-cols-2 gap-5">

            <div>
              <label className="text-xs text-gray-500 block mb-2">
                Username
              </label>
              <div className="text-sm bg-[#0B1220] border border-white/10 rounded-xl p-3.5">
                {admin.username || "Not available"}
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-500 block mb-2">
                Email Address
              </label>
              <div className="text-sm bg-[#0B1220] border border-white/10 rounded-xl p-3.5">
                {admin.email}
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-500 block mb-2">
                Account Role
              </label>
              <span className="inline-block bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg px-3 py-2 text-xs font-semibold">
                SUPER ADMIN
              </span>
            </div>

          </div>
        </section>

        {/* Two-factor authentication */}
        <section className="bg-[#101827] border border-white/10 rounded-2xl p-6 mb-6">

          <div className="flex justify-between items-start gap-4 mb-6">

            <div>
              <h2 className="font-semibold text-lg">
                🛡️ Two-Factor Authentication
              </h2>

              <p className="text-gray-500 text-xs mt-2">
                Add an additional security layer to your administrator account.
              </p>
            </div>

            {status && (
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                status.enabled
                  ? "bg-green-500/10 text-green-400"
                  : "bg-yellow-500/10 text-yellow-400"
              }`}>
                {status.enabled ? "Enabled" : "Disabled"}
              </span>
            )}

          </div>

          {status && (
            <div className="space-y-4 mb-7">

              <div className="flex justify-between items-center p-4 bg-[#0B1220] rounded-xl border border-white/10">
                <div>
                  <p className="text-sm font-medium">
                    Authenticator App
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Google Authenticator / Microsoft Authenticator
                  </p>
                </div>

                <span className={status.authenticatorEnabled ? "text-green-400" : "text-gray-500"}>
                  {status.authenticatorEnabled ? "Enabled ✓" : "Not enabled"}
                </span>
              </div>

              <div className="flex justify-between items-center p-4 bg-[#0B1220] rounded-xl border border-white/10">
                <div>
                  <p className="text-sm font-medium">
                    Email OTP
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {status.email}
                  </p>
                </div>

                <span className={status.emailEnabled ? "text-green-400" : "text-gray-500"}>
                  {status.emailEnabled ? "Enabled ✓" : "Not enabled"}
                </span>
              </div>

            </div>
          )}

          {/* Current password */}
          <div className="mb-6">
            <label className="block text-sm text-gray-300 mb-2">
              Confirm Current Password
            </label>

            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter administrator password"
              className={inputClass}
              autoComplete="current-password"
            />

            <p className="text-xs text-gray-500 mt-2">
              Required when configuring or disabling security methods.
            </p>
          </div>

          {/* Authenticator setup */}
          {!status?.authenticatorEnabled && (
            <div className="p-5 rounded-xl border border-white/10 bg-[#0B1220] mb-4">

              <h3 className="font-semibold">
                📱 Configure Authenticator App
              </h3>

              <p className="text-xs text-gray-400 mt-2 mb-4">
                Scan the QR code using Google Authenticator or Microsoft Authenticator.
              </p>

              <button
                type="button"
                disabled={loading || !currentPassword}
                onClick={setupAuthenticator}
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold"
              >
                Generate Authenticator QR
              </button>

              {qrCode && (
                <div className="mt-6 p-5 bg-white rounded-xl inline-block">

                  <img
                    src={qrCode}
                    alt="Authenticator QR Code"
                    className="w-52 h-52"
                  />

                </div>
              )}

              {manualSecret && (
                <div className="mt-4">

                  <p className="text-xs text-gray-400 mb-2">
                    Manual setup key
                  </p>

                  <code className="block break-all bg-black/30 p-3 rounded-lg text-blue-300 text-sm">
                    {manualSecret}
                  </code>

                </div>
              )}

              {qrCode && (
                <div className="mt-5">

                  <label className="block text-sm text-gray-300 mb-2">
                    Enter the six-digit authenticator code
                  </label>

                  <input
                    value={code}
                    onChange={(e) => setCode(
                      e.target.value.replace(/\D/g, "").slice(0, 6)
                    )}
                    maxLength={6}
                    inputMode="numeric"
                    placeholder="000000"
                    className={inputClass}
                  />

                  <button
                    type="button"
                    onClick={enableAuthenticator}
                    disabled={loading || code.length !== 6}
                    className="mt-4 px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-50 text-sm font-semibold"
                  >
                    Verify & Enable Authenticator
                  </button>

                </div>
              )}

            </div>
          )}

          {/* Email setup */}
          {!status?.emailEnabled && (
            <div className="p-5 rounded-xl border border-white/10 bg-[#0B1220] mb-4">

              <h3 className="font-semibold">
                ✉️ Enable Email Verification
              </h3>

              <p className="text-xs text-gray-400 mt-2 mb-4">
                Receive a six-digit login verification code at your registered email address.
              </p>

              <button
                type="button"
                disabled={loading || !currentPassword}
                onClick={setupEmailOtp}
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold"
              >
                Send Email Verification Code
              </button>

              <div className="mt-4">
                <input
                  value={code}
                  onChange={(e) => setCode(
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )}
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="Enter email verification code"
                  className={inputClass}
                />

                <button
                  type="button"
                  disabled={loading || code.length !== 6}
                  onClick={enableEmailOtp}
                  className="mt-4 px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-50 text-sm font-semibold"
                >
                  Verify & Enable Email OTP
                </button>
              </div>

            </div>
          )}

          {/* Disable all methods */}
          {status?.enabled && (
            <div className="mt-6 p-5 rounded-xl border border-red-500/20 bg-red-500/5">

              <h3 className="font-semibold text-red-300">
                Disable Two-Factor Authentication
              </h3>

              <p className="text-xs text-gray-400 mt-2 mb-4">
                This disables all configured second-factor methods. Your password will still be required for login.
              </p>

              <div className="flex flex-wrap gap-3 mb-4">

                {status.authenticatorEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setDisableMethod("TOTP");
                      setCode("");
                    }}
                    className={`px-4 py-2 rounded-lg text-sm border ${
                      disableMethod === "TOTP"
                        ? "border-blue-500 text-blue-400"
                        : "border-white/10 text-gray-400"
                    }`}
                  >
                    Authenticator Code
                  </button>
                )}

                {status.emailEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setDisableMethod("EMAIL");
                      setCode("");
                    }}
                    className={`px-4 py-2 rounded-lg text-sm border ${
                      disableMethod === "EMAIL"
                        ? "border-blue-500 text-blue-400"
                        : "border-white/10 text-gray-400"
                    }`}
                  >
                    Email Code
                  </button>
                )}

              </div>

              {disableMethod === "EMAIL" && (
                <button
                  type="button"
                  onClick={sendDisableEmailCode}
                  disabled={loading || !currentPassword}
                  className="mb-4 block text-sm text-blue-400 hover:underline disabled:opacity-50"
                >
                  Send email code
                </button>
              )}

              <input
                value={code}
                onChange={(e) => setCode(
                  e.target.value.replace(/\D/g, "").slice(0, 6)
                )}
                maxLength={6}
                inputMode="numeric"
                placeholder="Enter six-digit verification code"
                className={inputClass}
              />

              <button
                type="button"
                onClick={disableTwoFactor}
                disabled={loading || !currentPassword || code.length !== 6}
                className="mt-4 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-sm font-semibold"
              >
                {loading ? "Processing..." : "Confirm & Disable 2FA"}
              </button>

            </div>
          )}

          <button
            type="button"
            onClick={loadStatus}
            className="mt-5 text-sm text-blue-400 hover:underline"
          >
            ↻ Refresh Security Status
          </button>

        </section>

        {/* Existing Change Password */}
        <section className="bg-[#101827] border border-white/10 rounded-2xl p-6">

          <h2 className="font-semibold text-lg mb-2">
            🔐 Change Password
          </h2>

          <p className="text-xs text-gray-500 mb-6">
            Update your administrator login password.
          </p>

          <form
            onSubmit={handleChangePassword}
            className="space-y-5"
          >

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Current Password
              </label>

              <input
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                maxLength={72}
                className={inputClass}
                placeholder="Enter current password"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                New Password
              </label>

              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={12}
                maxLength={72}
                className={inputClass}
                placeholder="Enter new password"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Confirm New Password
              </label>

              <input
                type={showPasswords ? "text" : "password"}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
                minLength={12}
                maxLength={72}
                className={inputClass}
                placeholder="Confirm new password"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-gray-400">
              <input
                type="checkbox"
                checked={showPasswords}
                onChange={(e) => setShowPasswords(e.target.checked)}
                className="accent-blue-500"
              />
              Show passwords
            </label>

            <button
              type="submit"
              disabled={loading}
              className="px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-sm"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>

          </form>

        </section>

        <p className="text-center text-gray-600 text-xs mt-8">
          NFC Platform · Administrator Security Settings
        </p>

      </div>
    </main>
  );
}
