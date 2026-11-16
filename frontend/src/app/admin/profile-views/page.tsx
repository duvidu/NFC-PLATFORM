
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

interface CustomerProfile {
  id: string;
  slug: string;
  fullName: string;
  photoUrl: string | null;
  email: string;
  isActive: boolean;
  isPublished: boolean;
  totalViews: number;
}

export default function ProfileViewsPage() {
  const router = useRouter();

  const [profiles, setProfiles] = useState<CustomerProfile[]>([]);
  const [totalViews, setTotalViews] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadViews = useCallback(async () => {
    const token = sessionStorage.getItem("accessToken");
    const savedUser = sessionStorage.getItem("user");

    if (!token || !savedUser) {
      router.replace("/");
      return;
    }

    try {
      const user = JSON.parse(savedUser);

      if (user.role !== "SUPER_ADMIN") {
        router.replace("/dashboard");
        return;
      }

      setLoading(true);

      const response = await fetch(
        `${API_URL}/customers/profile-views`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("user");
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load profile views"
        );
      }

      setProfiles(data.profiles || []);
      setTotalViews(Number(data.totalViews || 0));
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load profile views"
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadViews();
  }, [loadViews]);

  const filteredProfiles = profiles.filter((profile) => {
    const term = search.toLowerCase();

    return (
      profile.fullName.toLowerCase().includes(term) ||
      profile.email.toLowerCase().includes(term) ||
      profile.slug.toLowerCase().includes(term)
    );
  });

  function logout() {
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");
    router.replace("/");
  }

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
          <button
            onClick={() => router.push("/admin/dashboard")}
            className="w-full text-left px-4 py-3 rounded-lg text-gray-400 hover:bg-blue-600/10 hover:text-blue-400"
          >
            ◈ Dashboard
          </button>

          <button
            onClick={() => router.push("/admin/customers")}
            className="w-full text-left px-4 py-3 rounded-lg text-gray-400 hover:bg-blue-600/10 hover:text-blue-400"
          >
            👥 Customers
          </button>

          <button
            onClick={() => router.push("/admin/customers/create")}
            className="w-full text-left px-4 py-3 rounded-lg text-gray-400 hover:bg-blue-600/10 hover:text-blue-400"
          >
            ＋ Create Customer
          </button>

          <button
            onClick={() => router.push("/admin/settings")}
            className="w-full text-left px-4 py-3 rounded-lg text-gray-400 hover:bg-blue-600/10 hover:text-blue-400"
          >
            ⚙ Settings
          </button>
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={logout}
            className="w-full text-left px-4 py-3 rounded-lg text-red-400 hover:bg-red-500/10"
          >
            ↪ Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 min-w-0">

        <header className="min-h-20 border-b border-white/10 flex items-center justify-between px-5 md:px-8 py-4">
          <div>
            <h2 className="text-xl font-semibold">
              Profile Views
            </h2>
            <p className="text-gray-500 text-xs mt-1">
              Customer profile visit statistics
            </p>
          </div>

          <button
            onClick={() => router.push("/admin/dashboard")}
            className="text-sm text-blue-400 hover:text-blue-300"
          >
            ← Back to Dashboard
          </button>
        </header>

        <div className="p-5 md:p-8">

          <div className="mb-8">
            <h1 className="text-2xl font-bold">
              Profile Views Management
            </h1>
            <p className="text-gray-400 text-sm mt-2">
              Monitor public profile visits for every registered customer.
            </p>
          </div>

          {/* TOTAL VIEWS */}
          <div className="max-w-sm bg-[#101827] border border-white/10 rounded-2xl p-6 mb-8">
            <div className="flex justify-between items-center">
              <p className="text-gray-400 text-sm">
                Total Profile Views
              </p>
              <span className="text-2xl">👁️</span>
            </div>

            <h2 className="text-4xl font-bold text-purple-400 mt-4">
              {loading ? "..." : totalViews.toLocaleString()}
            </h2>

            <p className="text-xs text-gray-500 mt-2">
              Combined visits across all customer profiles
            </p>
          </div>

          {/* TABLE HEADER */}
          <section className="bg-[#101827] border border-white/10 rounded-2xl overflow-hidden">

            <div className="p-5 md:p-6 border-b border-white/10 flex flex-col sm:flex-row justify-between gap-4">

              <div>
                <h2 className="font-semibold text-lg">
                  Individual Customer Views
                </h2>
                <p className="text-gray-500 text-xs mt-1">
                  Total visits recorded for each public profile
                </p>
              </div>

              <div className="flex gap-2 flex-wrap">
                <input
                  type="search"
                  placeholder="Search customers..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="bg-[#080D18] border border-white/10 rounded-xl px-4 py-3 text-sm outline-none focus:border-blue-500 w-full sm:w-64"
                />

                <button
                  onClick={loadViews}
                  disabled={loading}
                  className="bg-blue-600 hover:bg-blue-500 px-4 py-3 rounded-xl text-sm disabled:opacity-50"
                >
                  ↻ Refresh
                </button>
              </div>
            </div>

            {error ? (
              <div className="p-8 text-center text-red-400">
                {error}
                <button
                  onClick={loadViews}
                  className="block mx-auto mt-3 text-blue-400"
                >
                  Try again
                </button>
              </div>
            ) : loading ? (
              <div className="p-12 text-center text-gray-400">
                Loading profile statistics...
              </div>
            ) : filteredProfiles.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                No customer profiles found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">

                  <thead className="bg-[#0B1220] text-gray-400">
                    <tr>
                      <th className="px-6 py-4">Customer</th>
                      <th className="px-6 py-4">Profile</th>
                      <th className="px-6 py-4">Publication</th>
                      <th className="px-6 py-4">Account</th>
                      <th className="px-6 py-4">Total Views</th>
                      <th className="px-6 py-4">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredProfiles.map((profile) => (
                      <tr
                        key={profile.id}
                        className="border-t border-white/5 hover:bg-white/[0.02]"
                      >
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            {profile.photoUrl ? (
                              <img
                                src={
                                  profile.photoUrl.startsWith("http")
                                    ? profile.photoUrl
                                    : `${API_ORIGIN}${profile.photoUrl}`
                                }
                                alt={profile.fullName}
                                className="w-10 h-10 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                                {profile.fullName.charAt(0)}
                              </div>
                            )}

                            <div>
                              <p className="font-medium">
                                {profile.fullName}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {profile.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-5 text-gray-300">
                          /p/{profile.slug}
                        </td>

                        <td className="px-6 py-5">
                          <span className={
                            profile.isPublished
                              ? "text-green-400"
                              : "text-yellow-400"
                          }>
                            {profile.isPublished ? "Published" : "Draft"}
                          </span>
                        </td>

                        <td className="px-6 py-5">
                          <span className={
                            profile.isActive
                              ? "text-green-400"
                              : "text-red-400"
                          }>
                            {profile.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="px-6 py-5">
                          <span className="text-purple-400 font-bold text-lg">
                            {profile.totalViews.toLocaleString()}
                          </span>
                        </td>

                        <td className="px-6 py-5">
                          {profile.isPublished && (
                            <button
                              onClick={() =>
                                window.open(
                                  `/p/${encodeURIComponent(profile.slug)}`,
                                  "_blank",
                                  "noopener,noreferrer"
                                )
                              }
                              className="text-blue-400 hover:text-blue-300"
                            >
                              View Profile ↗
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="px-6 py-4 border-t border-white/10 text-xs text-gray-500">
              Showing {filteredProfiles.length} of {profiles.length} profiles
            </div>

          </section>
        </div>
      </main>
    </div>
  );
}
