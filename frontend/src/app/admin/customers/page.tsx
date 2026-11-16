
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { useRouter } from "next/navigation";
import QRCode from "qrcode";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

interface SocialLink {
  id?: string;
  platform: string;
  url: string;
  sortOrder?: number;
}

interface Profile {
  id: string;
  slug: string;
  fullName: string;
  jobTitle: string | null;
  companyName: string | null;
  description: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  email: string | null;
  website: string | null;
  photoUrl: string | null;
  coverImageUrl: string | null;
  isPublished: boolean;
  isVerified: boolean;
  socialLinks: SocialLink[];
}

interface Customer {
  id: string;
  email: string;
  username: string | null;
  isActive: boolean;
  createdAt: string;
  profile: Profile | null;
}

interface EditForm {
  email: string;
  username: string;
  fullName: string;
  jobTitle: string;
  companyName: string;
  description: string;
  phoneNumber: string;
  whatsappNumber: string;
  profileEmail: string;
  website: string;
  socialLinks: SocialLink[];
  isPublished: boolean;
  isVerified: boolean;
}

const emptyForm: EditForm = {
  email: "",
  username: "",
  fullName: "",
  jobTitle: "",
  companyName: "",
  description: "",
  phoneNumber: "",
  whatsappNumber: "",
  profileEmail: "",
  website: "",
  socialLinks: [],
  isPublished: false,
  isVerified: false,
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080D18] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500";

function imageUrl(path?: string | null) {
  if (!path) return "";

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${API_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
}

function getErrorMessage(data: any, fallback: string) {
  if (Array.isArray(data?.message)) {
    return data.message.join(", ");
  }

  return data?.message || fallback;
}

export default function CustomersPage() {
  const router = useRouter();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);

  const [viewLoading, setViewLoading] = useState(false);

  const [editingCustomer, setEditingCustomer] =
    useState<Customer | null>(null);

  const [editForm, setEditForm] = useState<EditForm>(emptyForm);

  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [profileFile, setProfileFile] = useState<File | null>(null);

  const [coverPreview, setCoverPreview] = useState("");
  const [profilePreview, setProfilePreview] = useState("");

  const [qrCodes, setQrCodes] = useState<Record<string, string>>({});

  // Authentication token
  function getToken() {
    return sessionStorage.getItem("accessToken");
  }

  // Get absolute public profile URL
  function getProfileUrl(customer: Customer) {
    if (!customer.profile?.slug) return "";

    if (typeof window === "undefined") return "";

    return `${window.location.origin}/p/${encodeURIComponent(
      customer.profile.slug
    )}`;
  }

  // Load customers
  const loadCustomers = useCallback(async () => {
    const token = getToken();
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

      const response = await fetch(`${API_URL}/customers`, {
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
        throw new Error(
          getErrorMessage(data, "Unable to load customers")
        );
      }

      setCustomers(data);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Generate QR codes
  useEffect(() => {
    let cancelled = false;

    async function generateQRCodes() {
      const results: Record<string, string> = {};

      for (const customer of customers) {
        if (!customer.profile?.slug) continue;

        const url = getProfileUrl(customer);

        if (!url) continue;

        try {
          results[customer.id] = await QRCode.toDataURL(url, {
            width: 300,
            margin: 2,
            errorCorrectionLevel: "H",
          });
        } catch (error) {
          console.error("QR generation failed:", error);
        }
      }

      if (!cancelled) {
        setQrCodes(results);
      }
    }

    generateQRCodes();

    return () => {
      cancelled = true;
    };
  }, [customers]);

  // Search
  const filteredCustomers = customers.filter((customer) => {
    const profile = customer.profile;
    const query = search.toLowerCase().trim();

    return (
      (profile?.fullName || "").toLowerCase().includes(query) ||
      (profile?.companyName || "").toLowerCase().includes(query) ||
      customer.email.toLowerCase().includes(query) ||
      (customer.username || "").toLowerCase().includes(query)
    );
  });

  // Fetch complete customer details
  async function fetchCustomerDetails(id: string): Promise<Customer> {
    const token = getToken();

    if (!token) {
      router.replace("/");
      throw new Error("Authentication required");
    }

    const response = await fetch(`${API_URL}/customers/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        getErrorMessage(data, "Unable to load customer details")
      );
    }

    return data;
  }

  // VIEW CUSTOMER
  async function openViewCustomer(customer: Customer) {
    setViewLoading(true);
    setSelectedCustomer(customer);

    try {
      const completeCustomer = await fetchCustomerDetails(customer.id);

      setSelectedCustomer(completeCustomer);
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Unable to load profile"
      );
      setSelectedCustomer(null);
    } finally {
      setViewLoading(false);
    }
  }

  // EDIT CUSTOMER
  async function openEditCustomer(customer: Customer) {
    setEditingCustomer(customer);
    setEditLoading(true);
    setEditError("");

    setEditForm(emptyForm);

    setCoverFile(null);
    setProfileFile(null);
    setCoverPreview("");
    setProfilePreview("");

    try {
      const completeCustomer = await fetchCustomerDetails(customer.id);
      const profile = completeCustomer.profile;

      if (!profile) {
        throw new Error("Customer profile not found");
      }

      setEditingCustomer(completeCustomer);

      setEditForm({
        email: completeCustomer.email || "",
        username: completeCustomer.username || "",
        fullName: profile.fullName || "",
        jobTitle: profile.jobTitle || "",
        companyName: profile.companyName || "",
        description: profile.description || "",
        phoneNumber: profile.phoneNumber || "",
        whatsappNumber: profile.whatsappNumber || "",
        profileEmail: profile.email || "",
        website: profile.website || "",
        socialLinks: profile.socialLinks || [],
        isPublished: profile.isPublished,
        isVerified: profile.isVerified,
      });
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to load customer"
      );
    } finally {
      setEditLoading(false);
    }
  }

  // Update text fields
  function updateField<K extends keyof EditForm>(
    field: K,
    value: EditForm[K]
  ) {
    setEditForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // Handle image selection
  function handleImageChange(
    type: "cover" | "profile",
    file?: File
  ) {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setEditError("Only JPG, PNG and WEBP images are allowed.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setEditError("Each image must be smaller than 5 MB.");
      return;
    }

    setEditError("");

    const preview = URL.createObjectURL(file);

    if (type === "cover") {
      setCoverFile(file);
      setCoverPreview(preview);
    } else {
      setProfileFile(file);
      setProfilePreview(preview);
    }
  }

  // Social links
  function addSocialLink() {
    updateField("socialLinks", [
      ...editForm.socialLinks,
      {
        platform: "facebook",
        url: "",
      },
    ]);
  }

  function updateSocialLink(
    index: number,
    field: "platform" | "url",
    value: string
  ) {
    const updated = [...editForm.socialLinks];

    updated[index] = {
      ...updated[index],
      [field]: value,
    };

    updateField("socialLinks", updated);
  }

  function removeSocialLink(index: number) {
    updateField(
      "socialLinks",
      editForm.socialLinks.filter((_, i) => i !== index)
    );
  }

  // SAVE CUSTOMER
  async function saveCustomerChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingCustomer) return;

    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    setEditSaving(true);
    setEditError("");

    try {
      const formData = new FormData();

      formData.append("email", editForm.email.trim());
      formData.append("username", editForm.username.trim());

      formData.append("fullName", editForm.fullName.trim());
      formData.append("jobTitle", editForm.jobTitle.trim());
      formData.append("companyName", editForm.companyName.trim());
      formData.append("description", editForm.description.trim());

      formData.append("phoneNumber", editForm.phoneNumber.trim());
      formData.append("whatsappNumber", editForm.whatsappNumber.trim());
      formData.append("profileEmail", editForm.profileEmail.trim());
      formData.append("website", editForm.website.trim());

      formData.append(
        "socialLinks",
        JSON.stringify(
          editForm.socialLinks.filter(
            (link) => link.url.trim() !== ""
          )
        )
      );

      formData.append("isPublished", String(editForm.isPublished));
      formData.append("isVerified", String(editForm.isVerified));

      if (coverFile) {
        formData.append("coverImage", coverFile);
      }

      if (profileFile) {
        formData.append("profileImage", profileFile);
      }

      const response = await fetch(
        `${API_URL}/customers/${editingCustomer.id}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Customer update failed")
        );
      }

      setEditingCustomer(null);
      setCoverFile(null);
      setProfileFile(null);

      await loadCustomers();

      alert("Customer profile updated successfully.");
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setEditSaving(false);
    }
  }

  // COPY PROFILE LINK
  async function copyProfileLink(customer: Customer) {
    const url = getProfileUrl(customer);

    if (!url) {
      alert("Profile URL is not available.");
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      alert("Profile link copied successfully!");
    } catch {
      alert("Unable to copy profile link.");
    }
  }

  // DOWNLOAD QR
  function downloadQRCode(customer: Customer) {
    const qrCode = qrCodes[customer.id];

    if (!qrCode) {
      alert("QR code is still generating.");
      return;
    }

    const link = document.createElement("a");

    link.href = qrCode;
    link.download = `${customer.profile?.fullName || "customer"}-qr.png`;

    link.click();
  }

  // OPEN PUBLIC PROFILE
  function openPublicProfile(customer: Customer) {
    const url = getProfileUrl(customer);

    if (!url) return;

    if (!customer.profile?.isPublished) {
      alert("Publish this profile before opening it publicly.");
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  }

  // ACTIVATE / DEACTIVATE
  async function toggleCustomerStatus(customer: Customer) {
    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    const newStatus = !customer.isActive;

    if (
      !window.confirm(
        `Are you sure you want to ${
          newStatus ? "activate" : "deactivate"
        } this customer?`
      )
    ) {
      return;
    }

    setActionLoading(customer.id);

    try {
      const response = await fetch(
        `${API_URL}/customers/${customer.id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            isActive: newStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Status update failed")
        );
      }

      await loadCustomers();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Status update failed"
      );
    } finally {
      setActionLoading(null);
    }
  }

  // DELETE CUSTOMER
  async function deleteCustomer(customer: Customer) {
    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    if (
      !window.confirm(
        `Permanently delete ${
          customer.profile?.fullName || customer.email
        }?\n\nThis action cannot be undone.`
      )
    ) {
      return;
    }

    setActionLoading(customer.id);

    try {
      const response = await fetch(
        `${API_URL}/customers/${customer.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Customer deletion failed")
        );
      }

      setSelectedCustomer(null);
      setEditingCustomer(null);

      await loadCustomers();

      alert("Customer deleted successfully.");
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Delete failed"
      );
    } finally {
      setActionLoading(null);
    }
  }

  // COMMON INPUT
  const renderField = (
    label: string,
    field: keyof EditForm,
    type = "text"
  ) => (
    <label className="block text-sm text-gray-300">
      {label}

      <input
        type={type}
        value={editForm[field] as string}
        onChange={(e) =>
          updateField(field, e.target.value as never)
        }
        className={`${inputClass} mt-2`}
      />
    </label>
  );

  return (
    <main className="min-h-screen bg-[#080D18] p-5 text-white md:p-8">
      <div className="mx-auto max-w-[1600px]">

        {/* HEADER */}
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <button
              onClick={() => router.push("/admin/dashboard")}
              className="mb-3 text-sm text-blue-400"
            >
              ← Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold">
              Customer Management
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              Manage customers, digital profiles and QR codes.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => loadCustomers()}
              className="rounded-xl border border-white/10 px-5 py-3"
            >
              ↻ Refresh
            </button>

            <button
              onClick={() => router.push("/admin/customers/create")}
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold"
            >
              + Create Customer
            </button>
          </div>
        </div>

        {/* STATISTICS */}
        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <StatCard
            title="Total Customers"
            value={customers.length}
          />

          <StatCard
            title="Active Customers"
            value={customers.filter((c) => c.isActive).length}
            color="text-green-400"
          />

          <StatCard
            title="Inactive Customers"
            value={customers.filter((c) => !c.isActive).length}
            color="text-red-400"
          />
        </div>

        {/* CUSTOMER TABLE */}
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#101827]">
          <div className="flex flex-col justify-between gap-4 border-b border-white/10 p-6 sm:flex-row">
            <div>
              <h2 className="text-lg font-semibold">
                Registered Customers
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Customer accounts, profile links and QR codes.
              </p>
            </div>

            <input
              type="search"
              placeholder="Search customers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={inputClass + " sm:w-72"}
            />
          </div>

          {loading ? (
            <div className="p-12 text-center text-gray-400">
              Loading customers...
            </div>
          ) : error ? (
            <div className="p-8 text-center text-red-400">
              {error}
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              No customers found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0B1220] text-gray-400">
                  <tr>
                    <th className="px-5 py-4">Customer</th>
                    <th className="px-5 py-4">Company</th>
                    <th className="px-5 py-4">Email</th>
                    <th className="px-5 py-4">Profile</th>
                    <th className="px-5 py-4">Profile Link</th>
                    <th className="px-5 py-4">QR Code</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCustomers.map((customer) => {
                    const profileUrl = getProfileUrl(customer);

                    return (
                      <tr
                        key={customer.id}
                        className="border-t border-white/5 hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-5">
                          <div className="font-medium">
                            {customer.profile?.fullName || "Unnamed"}
                          </div>

                          <div className="mt-1 text-xs text-gray-500">
                            @{customer.username || "No username"}
                          </div>
                        </td>

                        <td className="px-5 py-5">
                          {customer.profile?.companyName || "—"}
                        </td>

                        <td className="px-5 py-5 text-gray-400">
                          {customer.email}
                        </td>

                        <td className="px-5 py-5">
                          <span
                            className={
                              customer.profile?.isPublished
                                ? "text-green-400"
                                : "text-yellow-400"
                            }
                          >
                            {customer.profile?.isPublished
                              ? "Published"
                              : "Draft"}
                          </span>
                        </td>

                        <td className="px-5 py-5">
                          {profileUrl && (
                            <>
                              <a
                                href={profileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block max-w-[180px] truncate text-blue-400"
                              >
                                {profileUrl}
                              </a>

                              <button
                                onClick={() => copyProfileLink(customer)}
                                className="mt-2 text-xs text-cyan-400"
                              >
                                Copy Link
                              </button>
                            </>
                          )}
                        </td>

                        <td className="px-5 py-5">
                          {qrCodes[customer.id] ? (
                            <div className="flex flex-col items-center gap-2">
                              <img
                                src={qrCodes[customer.id]}
                                alt="QR Code"
                                className="h-20 w-20 rounded-lg bg-white p-1"
                              />

                              <button
                                onClick={() => downloadQRCode(customer)}
                                className="text-xs text-green-400"
                              >
                                Download PNG
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-500">
                              Generating...
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-5">
                          <span
                            className={
                              customer.isActive
                                ? "text-green-400"
                                : "text-red-400"
                            }
                          >
                            {customer.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="px-5 py-5">
                          <div className="flex min-w-[180px] flex-wrap gap-3">
                            <button
                              onClick={() => openViewCustomer(customer)}
                              className="text-blue-400"
                            >
                              View
                            </button>

                            <button
                              onClick={() => openEditCustomer(customer)}
                              className="text-cyan-400"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => toggleCustomerStatus(customer)}
                              disabled={actionLoading === customer.id}
                              className="text-yellow-400"
                            >
                              {customer.isActive ? "Deactivate" : "Activate"}
                            </button>

                            <button
                              onClick={() => deleteCustomer(customer)}
                              disabled={actionLoading === customer.id}
                              className="text-red-400"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-white/10 px-6 py-4 text-xs text-gray-500">
            Showing {filteredCustomers.length} of {customers.length} customers
          </div>
        </section>

        {/* VIEW CUSTOMER MODAL */}
        {selectedCustomer && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setSelectedCustomer(null)}
          >
            <div
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/10 bg-[#101827] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/10 p-6">
                <h2 className="text-xl font-bold">
                  Complete Customer Profile
                </h2>

                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="text-2xl text-gray-400"
                >
                  ×
                </button>
              </div>

              {viewLoading ? (
                <div className="p-12 text-center text-gray-400">
                  Loading complete profile...
                </div>
              ) : selectedCustomer.profile ? (
                <div className="space-y-6 p-6">
                  {/* COVER IMAGE */}
                  <div className="relative">
                    <img
                      src={imageUrl(
                        selectedCustomer.profile.coverImageUrl
                      )}
                      alt="Cover"
                      className="h-48 w-full rounded-xl bg-[#080D18] object-cover"
                    />

                    {/* PROFILE IMAGE */}
                    <div className="absolute -bottom-12 left-8">
                      <img
                        src={imageUrl(
                          selectedCustomer.profile.photoUrl
                        )}
                        alt="Profile"
                        className="h-28 w-28 rounded-full border-4 border-[#101827] bg-white object-cover"
                      />
                    </div>
                  </div>

                  <div className="pb-2 pt-10">
                    <h3 className="text-2xl font-bold">
                      {selectedCustomer.profile.fullName}
                      {selectedCustomer.profile.isVerified && (
                        <span className="ml-2 text-blue-400">
                          ✓
                        </span>
                      )}
                    </h3>

                    <p className="mt-1 text-gray-400">
                      {selectedCustomer.profile.jobTitle}
                    </p>

                    <p className="text-blue-400">
                      {selectedCustomer.profile.companyName}
                    </p>
                  </div>

                  <InfoSection title="Account Information">
                    <Info label="Login Email" value={selectedCustomer.email} />
                    <Info
                      label="Username"
                      value={selectedCustomer.username}
                    />
                    <Info
                      label="Account Status"
                      value={selectedCustomer.isActive ? "Active" : "Inactive"}
                    />
                  </InfoSection>

                  <InfoSection title="Professional Information">
                    <Info
                      label="Full Name"
                      value={selectedCustomer.profile.fullName}
                    />
                    <Info
                      label="Job Title"
                      value={selectedCustomer.profile.jobTitle}
                    />
                    <Info
                      label="Company"
                      value={selectedCustomer.profile.companyName}
                    />
                    <Info
                      label="Description"
                      value={selectedCustomer.profile.description}
                    />
                  </InfoSection>

                  <InfoSection title="Contact Information">
                    <Info
                      label="Phone Number"
                      value={selectedCustomer.profile.phoneNumber}
                    />
                    <Info
                      label="WhatsApp"
                      value={selectedCustomer.profile.whatsappNumber}
                    />
                    <Info
                      label="Profile Email"
                      value={selectedCustomer.profile.email}
                    />
                    <Info
                      label="Website"
                      value={selectedCustomer.profile.website}
                    />
                  </InfoSection>

                  <InfoSection title="Social Media Links">
                    {selectedCustomer.profile.socialLinks?.length ? (
                      selectedCustomer.profile.socialLinks.map((link) => (
                        <div
                          key={link.id || link.platform}
                          className="flex flex-col gap-1"
                        >
                          <span className="text-xs capitalize text-gray-500">
                            {link.platform}
                          </span>

                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all text-blue-400 hover:underline"
                          >
                            {link.url}
                          </a>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500">
                        No social media links added.
                      </p>
                    )}
                  </InfoSection>

                  <InfoSection title="Digital Profile">
                    <Info
                      label="Profile URL"
                      value={getProfileUrl(selectedCustomer)}
                    />
                    <Info
                      label="Publication"
                      value={
                        selectedCustomer.profile.isPublished
                          ? "Published"
                          : "Draft"
                      }
                    />
                    <Info
                      label="Verification"
                      value={
                        selectedCustomer.profile.isVerified
                          ? "Verified"
                          : "Not Verified"
                      }
                    />

                    <div className="flex flex-wrap gap-4">
                      <button
                        onClick={() => copyProfileLink(selectedCustomer)}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm"
                      >
                        Copy Profile Link
                      </button>

                      <button
                        onClick={() => downloadQRCode(selectedCustomer)}
                        className="rounded-lg border border-white/10 px-4 py-2 text-sm"
                      >
                        Download QR
                      </button>
                    </div>
                  </InfoSection>

                  {qrCodes[selectedCustomer.id] && (
                    <div className="flex justify-center rounded-xl bg-white p-4">
                      <img
                        src={qrCodes[selectedCustomer.id]}
                        alt="Profile QR"
                        className="h-44 w-44"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      onClick={() => {
                        const customer = selectedCustomer;
                        setSelectedCustomer(null);
                        openEditCustomer(customer);
                      }}
                      className="rounded-xl bg-blue-600 px-5 py-3"
                    >
                      Edit Profile
                    </button>

                    <button
                      onClick={() => openPublicProfile(selectedCustomer)}
                      disabled={!selectedCustomer.profile.isPublished}
                      className="rounded-xl border border-white/10 px-5 py-3 disabled:opacity-40"
                    >
                      Open Public Profile
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-red-400">
                  Profile information is unavailable.
                </div>
              )}
            </div>
          </div>
        )}

        {/* EDIT CUSTOMER MODAL */}
        {editingCustomer && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4">
            <div className="my-6 w-full max-w-4xl rounded-2xl border border-white/10 bg-[#101827] shadow-2xl">

              <div className="flex items-center justify-between border-b border-white/10 p-6">
                <div>
                  <h2 className="text-xl font-bold">
                    Edit Customer Profile
                  </h2>

                  <p className="mt-1 text-sm text-gray-400">
                    Update all digital business card information.
                  </p>
                </div>

                <button
                  onClick={() => setEditingCustomer(null)}
                  disabled={editSaving}
                  className="text-2xl text-gray-400"
                >
                  ×
                </button>
              </div>

              {editLoading ? (
                <div className="p-12 text-center text-gray-400">
                  Loading complete customer information...
                </div>
              ) : (
                <form
                  onSubmit={saveCustomerChanges}
                  className="max-h-[75vh] space-y-8 overflow-y-auto p-6"
                >
                  {editError && (
                    <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                      {editError}
                    </div>
                  )}

                  {/* ACCOUNT */}
                  <section>
                    <h3 className="mb-5 text-lg font-semibold">
                      01. Account Information
                    </h3>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {renderField("Login Email", "email", "email")}
                      {renderField("Username", "username")}
                    </div>
                  </section>

                  <hr className="border-white/10" />

                  {/* IMAGES */}
                  <section>
                    <h3 className="mb-5 text-lg font-semibold">
                      02. Profile Images
                    </h3>

                    <div className="grid gap-6 md:grid-cols-2">
                      <div>
                        <label className="mb-3 block text-sm text-gray-300">
                          Cover Image
                        </label>

                        <img
                          src={
                            coverPreview ||
                            imageUrl(editingCustomer.profile?.coverImageUrl)
                          }
                          alt="Cover preview"
                          className="mb-3 h-40 w-full rounded-xl bg-[#080D18] object-cover"
                        />

                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            handleImageChange(
                              "cover",
                              e.target.files?.[0]
                            )
                          }
                          className="w-full text-sm text-gray-400"
                        />

                        <p className="mt-2 text-xs text-gray-500">
                          JPG, PNG or WEBP. Maximum 5 MB.
                        </p>
                      </div>

                      <div>
                        <label className="mb-3 block text-sm text-gray-300">
                          Profile Image
                        </label>

                        <div className="mb-3 flex h-40 items-center justify-center rounded-xl bg-[#080D18]">
                          <img
                            src={
                              profilePreview ||
                              imageUrl(editingCustomer.profile?.photoUrl)
                            }
                            alt="Profile preview"
                            className="h-36 w-36 rounded-full border-4 border-white/10 object-cover"
                          />
                        </div>

                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            handleImageChange(
                              "profile",
                              e.target.files?.[0]
                            )
                          }
                          className="w-full text-sm text-gray-400"
                        />

                        <p className="mt-2 text-xs text-gray-500">
                          JPG, PNG or WEBP. Maximum 5 MB.
                        </p>
                      </div>
                    </div>
                  </section>

                  <hr className="border-white/10" />

                  {/* PROFESSIONAL */}
                  <section>
                    <h3 className="mb-5 text-lg font-semibold">
                      03. Professional Information
                    </h3>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {renderField("Full Name", "fullName")}
                      {renderField("Job Title", "jobTitle")}
                      {renderField("Company Name", "companyName")}

                      <label className="block text-sm text-gray-300 sm:col-span-2">
                        Short Description

                        <textarea
                          rows={4}
                          maxLength={160}
                          value={editForm.description}
                          onChange={(e) =>
                            updateField("description", e.target.value)
                          }
                          className={`${inputClass} mt-2 resize-y`}
                        />

                        <span className="mt-1 block text-right text-xs text-gray-500">
                          {editForm.description.length}/160
                        </span>
                      </label>
                    </div>
                  </section>

                  <hr className="border-white/10" />

                  {/* CONTACT */}
                  <section>
                    <h3 className="mb-5 text-lg font-semibold">
                      04. Contact Information
                    </h3>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {renderField("Phone Number", "phoneNumber", "tel")}
                      {renderField("WhatsApp Number", "whatsappNumber", "tel")}
                      {renderField("Profile Email", "profileEmail", "email")}

                      <label className="block text-sm text-gray-300">
                        Website

                        <input
                          type="url"
                          placeholder="https://example.com"
                          value={editForm.website}
                          onChange={(e) =>
                            updateField("website", e.target.value)
                          }
                          className={`${inputClass} mt-2`}
                        />
                      </label>
                    </div>
                  </section>

                  <hr className="border-white/10" />

                  {/* SOCIAL MEDIA */}
                  <section>
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-lg font-semibold">
                        05. Social Media Links
                      </h3>

                      <button
                        type="button"
                        onClick={addSocialLink}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm"
                      >
                        + Add Social Link
                      </button>
                    </div>

                    {editForm.socialLinks.length === 0 ? (
                      <p className="text-sm text-gray-500">
                        No social media links. Click Add Social Link.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {editForm.socialLinks.map((link, index) => (
                          <div
                            key={index}
                            className="grid gap-3 rounded-xl border border-white/10 bg-[#080D18] p-4 sm:grid-cols-[180px_1fr_auto]"
                          >
                            <select
                              value={link.platform}
                              onChange={(e) =>
                                updateSocialLink(
                                  index,
                                  "platform",
                                  e.target.value
                                )
                              }
                              className={inputClass}
                            >
                              <option value="facebook">Facebook</option>
                              <option value="instagram">Instagram</option>
                              <option value="linkedin">LinkedIn</option>
                              <option value="youtube">YouTube</option>
                              <option value="tiktok">TikTok</option>
                              <option value="x">X</option>
                              <option value="twitter">Twitter</option>
                            </select>

                            <input
                              type="url"
                              required
                              placeholder="https://..."
                              value={link.url}
                              onChange={(e) =>
                                updateSocialLink(
                                  index,
                                  "url",
                                  e.target.value
                                )
                              }
                              className={inputClass}
                            />

                            <button
                              type="button"
                              onClick={() => removeSocialLink(index)}
                              className="rounded-lg border border-red-500/20 px-4 py-2 text-sm text-red-400"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <hr className="border-white/10" />

                  {/* PUBLICATION */}
                  <section>
                    <h3 className="mb-5 text-lg font-semibold">
                      06. Profile Settings
                    </h3>

                    <div className="space-y-4">
                      <label className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={editForm.isPublished}
                          onChange={(e) =>
                            updateField("isPublished", e.target.checked)
                          }
                          className="h-5 w-5 accent-blue-500"
                        />

                        <span>
                          <span className="block font-medium">
                            Publish Profile
                          </span>

                          <span className="text-xs text-gray-500">
                            Allow the public to access this digital profile.
                          </span>
                        </span>
                      </label>

                      <label className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={editForm.isVerified}
                          onChange={(e) =>
                            updateField("isVerified", e.target.checked)
                          }
                          className="h-5 w-5 accent-blue-500"
                        />

                        <span>
                          <span className="block font-medium">
                            Verified Profile
                          </span>

                          <span className="text-xs text-gray-500">
                            Display the verification indicator.
                          </span>
                        </span>
                      </label>
                    </div>
                  </section>

                  {/* ACTION BUTTONS */}
                  <div className="flex flex-col-reverse justify-end gap-3 border-t border-white/10 pt-6 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setEditingCustomer(null)}
                      disabled={editSaving}
                      className="rounded-xl border border-white/10 px-6 py-3"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={editSaving}
                      className="rounded-xl bg-blue-600 px-8 py-3 font-semibold hover:bg-blue-500 disabled:opacity-50"
                    >
                      {editSaving
                        ? "Saving Changes..."
                        : "Save Customer Profile"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

// STATISTICS CARD
function StatCard({
  title,
  value,
  color = "text-white",
}: {
  title: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#101827] p-6">
      <p className="text-sm text-gray-400">{title}</p>

      <h2 className={`mt-3 text-3xl font-bold ${color}`}>
        {value}
      </h2>
    </div>
  );
}

// INFORMATION SECTION
function InfoSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-white/10 bg-[#080D18] p-5">
      <h3 className="border-b border-white/10 pb-3 font-semibold">
        {title}
      </h3>

      <div className="grid gap-4 sm:grid-cols-2">
        {children}
      </div>
    </section>
  );
}

// INFORMATION ITEM
function Info({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-500">{label}</p>

      <p className="mt-1 break-words text-sm text-gray-200">
        {value || "—"}
      </p>
    </div>
  );
}
