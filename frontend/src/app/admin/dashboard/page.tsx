
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

interface DashboardStats {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  profileViews: number;
}

const initialStats: DashboardStats = {
  totalCustomers: 0,
  activeCustomers: 0,
  inactiveCustomers: 0,
  profileViews: 0,
};

export default function AdminDashboard() {
  const router = useRouter();

  const [user, setUser] = useState<{
    email: string;
    username: string;
    role: string;
  } | null>(null);

  const [checking, setChecking] = useState(true);
  const [stats, setStats] = useState(initialStats);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    const token = sessionStorage.getItem("accessToken");
    const savedUser = sessionStorage.getItem("user");

    if (!token || !savedUser) {
      router.replace("/");
      return;
    }

    try {
      const parsedUser = JSON.parse(savedUser);

      if (parsedUser.role !== "SUPER_ADMIN") {
        router.replace("/dashboard");
        return;
      }

      setUser(parsedUser);
      setChecking(false);
    } catch {
      sessionStorage.clear();
      router.replace("/");
    }
  }, [router]);

  const loadStats = useCallback(async () => {
    const token = sessionStorage.getItem("accessToken");

    if (!token) {
      router.replace("/");
      return;
    }

    setStatsLoading(true);
    setStatsError("");

    try {
      const response = await fetch(`${API_URL}/customers/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("user");
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to load statistics");
      }

      setStats({
        totalCustomers: Number(data.totalCustomers ?? 0),
        activeCustomers: Number(data.activeCustomers ?? 0),
        inactiveCustomers: Number(data.inactiveCustomers ?? 0),
        profileViews: Number(data.profileViews ?? 0),
      });
    } catch (error) {
      setStatsError(
        error instanceof Error
          ? error.message
          : "Unable to load dashboard statistics"
      );
    } finally {
      setStatsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user, loadStats]);

  function logout() {
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");
    router.replace("/");
  }

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-[#080D18] flex items-center justify-center text-white">
        Checking authentication...
      </div>
    );
  }

  const navigation = [
    { label: "Dashboard", icon: "◈", path: "/admin/dashboard" },
    { label: "Customers", icon: "👥", path: "/admin/customers" },
    {
      label: "Create Customer",
      icon: "＋",
      path: "/admin/customers/create",
    },
    { label: "Settings", icon: "⚙", path: "/admin/settings" },
  ];

  const statistics = [
    {
      title: "Total Customers",
      value: stats.totalCustomers,
      icon: "👥",
      color: "text-blue-400",
      action: () => router.push("/admin/customers"),
    },
    {
      title: "Active Customers",
      value: stats.activeCustomers,
      icon: "🟢",
      color: "text-green-400",
      action: () => router.push("/admin/customers"),
    },
    {
      title: "Inactive Customers",
      value: stats.inactiveCustomers,
      icon: "⏸",
      color: "text-red-400",
      action: () => router.push("/admin/customers"),
    },
    {
      title: "Profile Views",
      value: stats.profileViews,
      icon: "👁️",
      color: "text-purple-400",
      action: () => router.push("/admin/profile-views"),
    },
  ];

  return (
    <div className="min-h-screen bg-[#080D18] text-white flex">

      {/* SIDEBAR */}
      <aside className="w-64 bg-[#101827] border-r border-white/10 hidden md:flex flex-col shrink-0">

        <div className="p-6 border-b border-white/10">
          <h1 className="text-xl font-bold tracking-wider">
            NFC PLATFORM
          </h1>
          <p className="text-xs text-blue-400 mt-1 tracking-widest">
            SUPER ADMIN
          </p>
        </div>

        <nav className="p-4 space-y-2 flex-1">
          {navigation.map((item, index) => (
            <button
              key={item.path}
              type="button"
              onClick={() => router.push(item.path)}
              className={`w-full text-left rounded-lg px-4 py-3 transition ${
                index === 0
                  ? "bg-blue-600/15 text-blue-400 font-medium"
                  : "text-gray-400 hover:text-blue-400 hover:bg-blue-600/10"
              }`}
            >
              <span className="mr-3">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={logout}
            className="w-full text-left text-red-400 hover:bg-red-500/10 rounded-lg px-4 py-3"
          >
            ↪ Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">

        {/* HEADER */}
        <header className="min-h-20 border-b border-white/10 flex items-center justify-between px-5 md:px-8 py-4">
          <div>
            <h2 className="text-xl font-semibold">Dashboard</h2>
            <p className="text-gray-500 text-xs mt-1">
              Platform overview
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium">{user.username}</p>
              <p className="text-xs text-blue-400">Super Admin</p>
            </div>

            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold">
              {user.username.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        {/* MOBILE NAVIGATION */}
        <div className="md:hidden flex gap-2 overflow-x-auto p-3 border-b border-white/10">
          {navigation.map((item, index) => (
            <button
              key={item.path}
              onClick={() => router.push(item.path)}
              className={`shrink-0 px-3 py-2 rounded-lg text-sm ${
                index === 0
                  ? "bg-blue-600 text-white"
                  : "bg-[#101827] text-gray-300"
              }`}
            >
              {item.label}
            </button>
          ))}

          <button
            onClick={logout}
            className="shrink-0 px-3 py-2 rounded-lg text-sm text-red-400 bg-[#101827]"
          >
            Sign Out
          </button>
        </div>

        <div className="p-5 md:p-8">

          {/* WELCOME */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold">
              Welcome back, {user.username}
            </h1>
            <p className="text-gray-400 text-sm mt-2">
              Manage your NFC Platform and registered customers.
            </p>
          </div>

          {/* STATISTICS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

            {statistics.map((stat) => (
              <button
                key={stat.title}
                type="button"
                onClick={stat.action}
                className="text-left bg-[#101827] border border-white/10 rounded-2xl p-6 hover:border-blue-500/50 hover:bg-[#152136] transition"
              >
                <div className="flex justify-between items-center">
                  <p className="text-gray-400 text-sm">
                    {stat.title}
                  </p>
                  <span className="text-2xl">{stat.icon}</span>
                </div>

                <h3 className={`text-3xl font-bold mt-5 ${stat.color}`}>
                  {statsLoading ? "..." : stat.value.toLocaleString()}
                </h3>

                <p className="text-xs text-gray-500 mt-2">
                  {stat.title === "Profile Views"
                    ? "Click to view individual profile statistics →"
                    : "Live database statistics"}
                </p>
              </button>
            ))}

          </div>

          {statsError && (
            <div className="mt-5 p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-sm">
              {statsError}
              <button
                onClick={loadStats}
                className="ml-3 underline"
              >
                Retry
              </button>
            </div>
          )}

          <button
            onClick={loadStats}
            disabled={statsLoading}
            className="mt-5 text-sm text-blue-400 hover:text-blue-300 disabled:opacity-50"
          >
            {statsLoading ? "Refreshing..." : "↻ Refresh Statistics"}
          </button>

          {/* QUICK ACTIONS */}
          <div className="mt-8">
            <h2 className="text-lg font-semibold mb-5">
              Quick Actions
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

              <button
                onClick={() => router.push("/admin/customers/create")}
                className="text-left bg-[#101827] border border-white/10 rounded-2xl p-6 hover:border-blue-500/50 transition group"
              >
                <div className="text-3xl mb-4">👤</div>
                <h3 className="font-semibold group-hover:text-blue-400">
                  Create Customer
                </h3>
                <p className="text-sm text-gray-400 mt-2">
                  Register a new customer and create their digital business profile.
                </p>
                <p className="text-blue-400 text-sm mt-5">
                  Create Account →
                </p>
              </button>

              <button
                onClick={() => router.push("/admin/customers")}
                className="text-left bg-[#101827] border border-white/10 rounded-2xl p-6 hover:border-blue-500/50 transition group"
              >
                <div className="text-3xl mb-4">👥</div>
                <h3 className="font-semibold group-hover:text-blue-400">
                  Manage Customers
                </h3>
                <p className="text-sm text-gray-400 mt-2">
                  View customer profiles and manage their accounts.
                </p>
                <p className="text-blue-400 text-sm mt-5">
                  View Customers →
                </p>
              </button>

            </div>
          </div>

          <div className="mt-8 p-5 rounded-xl border border-blue-500/20 bg-blue-500/5">
            <p className="text-sm text-blue-300">
              System Status: Connected to your authenticated admin session.
            </p>
          </div>

        </div>
      </main>
    </div>
  );
}
