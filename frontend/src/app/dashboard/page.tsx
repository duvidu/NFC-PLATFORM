
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

interface SocialLink {
  platform: string;
  url: string;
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
  nfcCards?: {
    id: string;
    cardNumber: string;
    status: string;
  }[];
}

interface Customer {
  id: string;
  email: string;
  username: string | null;
  role: string;
  profile: Profile;
}

const platforms = [
  "facebook",
  "instagram",
  "linkedin",
  "youtube",
  "tiktok",
  "x",
];

export default function CustomerDashboard() {
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [activeTab, setActiveTab] = useState("overview");

  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [description, setDescription] = useState("");

  const [phoneNumber, setPhoneNumber] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [website, setWebsite] = useState("");

  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);

  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [profileImage, setProfileImage] = useState<File | null>(null);

  const [coverPreview, setCoverPreview] = useState("");
  const [profilePreview, setProfilePreview] = useState("");

  const [profileLink, setProfileLink] = useState("");

  const getToken = () => sessionStorage.getItem("accessToken");

  const imageUrl = (url: string | null) => {
    if (!url) return "";
    if (url.startsWith("http")) return url;
    return `${API_ORIGIN}${url}`;
  };

  const loadProfile = useCallback(async () => {
    const token = getToken();
    const savedUser = sessionStorage.getItem("user");

    if (!token || !savedUser) {
      router.replace("/");
      return;
    }

    try {
      const user = JSON.parse(savedUser);

      if (user.role !== "CUSTOMER") {
        router.replace("/admin/dashboard");
        return;
      }

      const response = await fetch(
        `${API_URL}/customer-portal/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        sessionStorage.clear();
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load your profile"
        );
      }

      const profileData: Customer = data;

      if (!profileData.profile) {
        throw new Error("Your digital profile was not found");
      }

      setCustomer(profileData);

      const p = profileData.profile;

      setFullName(p.fullName || "");
      setJobTitle(p.jobTitle || "");
      setCompanyName(p.companyName || "");
      setDescription(p.description || "");

      setPhoneNumber(p.phoneNumber || "");
      setWhatsappNumber(p.whatsappNumber || "");
      setProfileEmail(p.email || "");
      setWebsite(p.website || "");

      setSocialLinks(p.socialLinks || []);

      setCoverPreview(imageUrl(p.coverImageUrl));
      setProfilePreview(imageUrl(p.photoUrl));

      setProfileLink(
        `${window.location.origin}/p/${p.slug}`
      );

      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  function logout() {
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");
    router.replace("/");
  }

  function handleCoverImage(file?: File) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Cover image must be smaller than 5 MB");
      return;
    }

    setCoverImage(file);
    setCoverPreview(URL.createObjectURL(file));
    setError("");
  }

  function handleProfileImage(file?: File) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Profile image must be smaller than 5 MB");
      return;
    }

    setProfileImage(file);
    setProfilePreview(URL.createObjectURL(file));
    setError("");
  }

  function addSocialLink() {
    setSocialLinks((previous) => [
      ...previous,
      { platform: "facebook", url: "" },
    ]);
  }

  function updateSocialLink(
    index: number,
    field: "platform" | "url",
    value: string
  ) {
    setSocialLinks((previous) =>
      previous.map((link, i) =>
        i === index ? { ...link, [field]: value } : link
      )
    );
  }

  function removeSocialLink(index: number) {
    setSocialLinks((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  async function saveProfile() {
    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    if (!fullName.trim()) {
      setError("Full name is required");
      return;
    }

    const cleanedLinks = socialLinks.filter(
      (link) => link.url.trim()
    );

    const platformsUsed = cleanedLinks.map(
      (link) => link.platform
    );

    if (new Set(platformsUsed).size !== platformsUsed.length) {
      setError("Each social media platform can only be added once");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();

      formData.append("fullName", fullName);
      formData.append("jobTitle", jobTitle);
      formData.append("companyName", companyName);
      formData.append("description", description);
      formData.append("phoneNumber", phoneNumber);
      formData.append("whatsappNumber", whatsappNumber);
      formData.append("profileEmail", profileEmail);
      formData.append("website", website);

      formData.append(
        "socialLinks",
        JSON.stringify(cleanedLinks)
      );

      if (coverImage) {
        formData.append("coverImage", coverImage);
      }

      if (profileImage) {
        formData.append("profileImage", profileImage);
      }

      const response = await fetch(
        `${API_URL}/customer-portal/me`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        sessionStorage.clear();
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update profile"
        );
      }

      setCoverImage(null);
      setProfileImage(null);

      await loadProfile();

      setSuccess("Your profile was updated successfully!");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your profile"
      );
    } finally {
      setSaving(false);
    }
  }

  function copyProfileLink() {
    navigator.clipboard.writeText(profileLink);
    setSuccess("Profile link copied successfully!");
  }

  function downloadQR() {
    const canvas = document.getElementById(
      "customer-profile-qr"
    ) as HTMLCanvasElement | null;

    if (!canvas) return;

    const link = document.createElement("a");
    link.download = `${customer?.profile.slug || "profile"}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080D18] flex items-center justify-center text-white">
        Loading your dashboard...
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="min-h-screen bg-[#080D18] flex items-center justify-center text-red-400">
        {error || "Unable to load your profile"}
      </div>
    );
  }

  const profile = customer.profile;

  const navigation = [
    { id: "overview", label: "Dashboard", icon: "◈" },
    { id: "profile", label: "My Profile", icon: "👤" },
    { id: "contact", label: "Contact Details", icon: "☎" },
    { id: "social", label: "Social Media", icon: "🔗" },
    { id: "qrcode", label: "My QR Code", icon: "▦" },
  ];

  return (
    <div className="min-h-screen bg-[#080D18] text-white flex">

      {/* Sidebar */}
      <aside className="w-64 bg-[#101827] border-r border-white/10 hidden md:flex flex-col">

        <div className="p-6 border-b border-white/10">
          <h1 className="font-bold text-xl tracking-wider">
            NFC PLATFORM
          </h1>
          <p className="text-xs text-blue-400 mt-1 tracking-widest">
            CUSTOMER PORTAL
          </p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {navigation.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full text-left px-4 py-3 rounded-xl transition ${
                activeTab === item.id
                  ? "bg-blue-600/20 text-blue-400"
                  : "text-gray-400 hover:bg-white/5"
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
            className="w-full text-left px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-xl"
          >
            ↪ Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0">

        <header className="min-h-20 border-b border-white/10 flex items-center justify-between px-5 md:px-8 py-4">
          <div>
            <h2 className="text-xl font-semibold">
              {navigation.find((n) => n.id === activeTab)?.label}
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Manage your digital business identity
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium">
                {customer.username || customer.email}
              </p>
              <p className="text-xs text-blue-400">Customer</p>
            </div>

            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold">
              {profile.fullName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="p-5 md:p-8 max-w-7xl mx-auto">

          {error && (
            <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400">
              {success}
              <button
                onClick={() => setSuccess("")}
                className="float-right"
              >
                ×
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === "overview" && (
            <>
              <div className="mb-8">
                <h1 className="text-2xl font-bold">
                  Welcome back, {profile.fullName}
                </h1>
                <p className="text-gray-400 mt-2">
                  Manage your digital business card and professional identity.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">

                <div className="bg-[#101827] border border-white/10 rounded-2xl p-6">
                  <p className="text-gray-400 text-sm">Profile Status</p>
                  <h3 className={`text-2xl font-bold mt-4 ${
                    profile.isPublished ? "text-green-400" : "text-yellow-400"
                  }`}>
                    {profile.isPublished ? "Published" : "Draft"}
                  </h3>
                </div>

                <div className="bg-[#101827] border border-white/10 rounded-2xl p-6">
                  <p className="text-gray-400 text-sm">Verification</p>
                  <h3 className="text-2xl font-bold mt-4">
                    {profile.isVerified ? "Verified ✓" : "Not Verified"}
                  </h3>
                </div>

                <div className="bg-[#101827] border border-white/10 rounded-2xl p-6">
                  <p className="text-gray-400 text-sm">Assigned NFC Cards</p>
                  <h3 className="text-2xl font-bold mt-4">
                    {profile.nfcCards?.filter(
                      (card) => card.status === "ASSIGNED"
                    ).length || 0}
                  </h3>
                </div>

              </div>

              <div className="mt-8 bg-[#101827] border border-white/10 rounded-2xl p-6">
                <h2 className="font-semibold text-lg mb-4">
                  Your Public Profile
                </h2>

                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-400 text-sm mb-2">
                      Your permanent profile link
                    </p>

                    <div className="bg-[#080D18] border border-white/10 rounded-xl p-4 break-all text-blue-400 text-sm">
                      {profileLink}
                    </div>

                    <div className="flex flex-wrap gap-3 mt-4">
                      <button
                        onClick={copyProfileLink}
                        className="bg-blue-600 hover:bg-blue-500 px-5 py-3 rounded-lg text-sm"
                      >
                        Copy Link
                      </button>

                      <button
                        onClick={() => setActiveTab("qrcode")}
                        className="border border-white/20 px-5 py-3 rounded-lg text-sm hover:bg-white/5"
                      >
                        View QR Code
                      </button>

                      <a
                        href={profileLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="border border-white/20 px-5 py-3 rounded-lg text-sm hover:bg-white/5"
                      >
                        Preview Profile ↗
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 bg-[#101827] border border-white/10 rounded-2xl p-6">
                <h2 className="font-semibold text-lg mb-4">
                  Quick Actions
                </h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <button
                    onClick={() => setActiveTab("profile")}
                    className="p-5 text-left rounded-xl bg-[#080D18] border border-white/10 hover:border-blue-500"
                  >
                    <div className="text-2xl mb-3">👤</div>
                    <h3 className="font-semibold">Edit My Profile</h3>
                    <p className="text-sm text-gray-400 mt-2">
                      Update your professional information and images.
                    </p>
                  </button>

                  <button
                    onClick={() => setActiveTab("social")}
                    className="p-5 text-left rounded-xl bg-[#080D18] border border-white/10 hover:border-blue-500"
                  >
                    <div className="text-2xl mb-3">🔗</div>
                    <h3 className="font-semibold">Manage Social Links</h3>
                    <p className="text-sm text-gray-400 mt-2">
                      Add or update your social media accounts.
                    </p>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* PROFILE EDITOR */}
          {activeTab === "profile" && (
            <div className="space-y-6">

              <div>
                <h1 className="text-2xl font-bold">My Digital Profile</h1>
                <p className="text-gray-400 text-sm mt-2">
                  Customize the appearance of your digital business card.
                </p>
              </div>

              {/* Cover image */}
              <section className="bg-[#101827] border border-white/10 rounded-2xl p-6">
                <h2 className="font-semibold text-lg mb-4">
                  Cover Image
                </h2>

                <div className="w-full h-48 bg-[#080D18] rounded-xl overflow-hidden border border-white/10">
                  {coverPreview ? (
                    <img
                      src={coverPreview}
                      alt="Cover"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-500">
                      No cover image uploaded
                    </div>
                  )}
                </div>

                <label className="inline-block mt-4 cursor-pointer bg-blue-600 hover:bg-blue-500 px-5 py-3 rounded-lg text-sm">
                  Upload Cover Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleCoverImage(e.target.files?.[0])}
                  />
                </label>
                <p className="text-gray-500 text-xs mt-2">
                  JPG, PNG or WEBP. Maximum 5 MB.
                </p>
              </section>

              {/* Profile image */}
              <section className="bg-[#101827] border border-white/10 rounded-2xl p-6">
                <h2 className="font-semibold text-lg mb-4">
                  Profile Photo
                </h2>

                {profilePreview ? (
                  <img
                    src={profilePreview}
                    alt="Profile"
                    className="w-32 h-32 rounded-full object-cover border-4 border-blue-500"
                  />
                ) : (
                  <div className="w-32 h-32 rounded-full bg-[#080D18] flex items-center justify-center text-gray-500">
                    No photo
                  </div>
                )}

                <label className="inline-block mt-4 cursor-pointer bg-blue-600 hover:bg-blue-500 px-5 py-3 rounded-lg text-sm">
                  Upload Profile Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleProfileImage(e.target.files?.[0])}
                  />
                </label>
                <p className="text-gray-500 text-xs mt-2">
                  JPG, PNG or WEBP. Maximum 5 MB.
                </p>
              </section>

              {/* Professional info */}
              <section className="bg-[#101827] border border-white/10 rounded-2xl p-6">
                <h2 className="font-semibold text-lg mb-5">
                  Professional Information
                </h2>

                <div className="grid md:grid-cols-2 gap-5">
                  <Field label="Full Name" value={fullName} onChange={setFullName} />
                  <Field label="Job Title" value={jobTitle} onChange={setJobTitle} />
                  <Field label="Company Name" value={companyName} onChange={setCompanyName} />
                  <Field label="Description" value={description} onChange={setDescription} />
                </div>
              </section>

              <button
                onClick={saveProfile}
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-8 py-4 rounded-xl font-semibold"
              >
                {saving ? "Saving..." : "Save Profile Changes"}
              </button>
            </div>
          )}

          {/* CONTACT DETAILS */}
          {activeTab === "contact" && (
            <section className="bg-[#101827] border border-white/10 rounded-2xl p-6">
              <h1 className="text-2xl font-bold mb-2">
                Contact Information
              </h1>
              <p className="text-gray-400 text-sm mb-6">
                Manage the contact details displayed on your digital card.
              </p>

              <div className="grid md:grid-cols-2 gap-5">
                <Field label="Phone Number" value={phoneNumber} onChange={setPhoneNumber} />
                <Field label="WhatsApp Number" value={whatsappNumber} onChange={setWhatsappNumber} />
                <Field label="Public Email" value={profileEmail} onChange={setProfileEmail} />
                <Field label="Website URL" value={website} onChange={setWebsite} />
              </div>

              <button
                onClick={saveProfile}
                disabled={saving}
                className="mt-7 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-8 py-4 rounded-xl font-semibold"
              >
                {saving ? "Saving..." : "Save Contact Details"}
              </button>
            </section>
          )}

          {/* SOCIAL MEDIA */}
          {activeTab === "social" && (
            <section className="bg-[#101827] border border-white/10 rounded-2xl p-6">
              <h1 className="text-2xl font-bold mb-2">
                Social Media Links
              </h1>

              <p className="text-gray-400 text-sm mb-6">
                Add your social media accounts to your public profile.
              </p>

              <div className="space-y-4">
                {socialLinks.map((link, index) => (
                  <div
                    key={index}
                    className="grid md:grid-cols-[180px_1fr_auto] gap-3 items-end bg-[#080D18] border border-white/10 p-4 rounded-xl"
                  >
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">
                        Platform
                      </label>

                      <select
                        value={link.platform}
                        onChange={(e) =>
                          updateSocialLink(index, "platform", e.target.value)
                        }
                        className="w-full bg-[#101827] border border-white/10 rounded-lg p-3 outline-none"
                      >
                        {platforms.map((platform) => (
                          <option key={platform} value={platform}>
                            {platform.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm text-gray-400 mb-2">
                        Profile URL
                      </label>

                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) =>
                          updateSocialLink(index, "url", e.target.value)
                        }
                        placeholder="https://..."
                        className="w-full bg-[#101827] border border-white/10 rounded-lg p-3 outline-none focus:border-blue-500"
                      />
                    </div>

                    <button
                      onClick={() => removeSocialLink(index)}
                      className="text-red-400 border border-red-500/20 px-4 py-3 rounded-lg hover:bg-red-500/10"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <button
                onClick={addSocialLink}
                className="mt-5 border border-blue-500/40 text-blue-400 px-5 py-3 rounded-lg hover:bg-blue-500/10"
              >
                + Add Social Link
              </button>

              <div>
                <button
                  onClick={saveProfile}
                  disabled={saving}
                  className="mt-6 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-8 py-4 rounded-xl font-semibold"
                >
                  {saving ? "Saving..." : "Save Social Links"}
                </button>
              </div>
            </section>
          )}

          {/* QR CODE */}
          {activeTab === "qrcode" && (
            <section className="bg-[#101827] border border-white/10 rounded-2xl p-8">
              <div className="text-center">
                <h1 className="text-2xl font-bold">
                  My QR Code
                </h1>

                <p className="text-gray-400 mt-2 mb-8">
                  Scan this code to access your digital business profile.
                </p>

                <div className="inline-block bg-white p-5 rounded-2xl">
                  <QRCodeCanvas
                    id="customer-profile-qr"
                    value={profileLink}
                    size={230}
                    level="H"
                    includeMargin
                  />
                </div>

                <div className="max-w-xl mx-auto mt-8">
                  <p className="text-gray-400 text-sm mb-3">
                    Your permanent profile URL
                  </p>

                  <div className="bg-[#080D18] border border-white/10 rounded-xl p-4 text-blue-400 break-all text-sm">
                    {profileLink}
                  </div>

                  <div className="flex flex-wrap justify-center gap-3 mt-6">
                    <button
                      onClick={downloadQR}
                      className="bg-blue-600 hover:bg-blue-500 px-6 py-3 rounded-xl"
                    >
                      Download QR Code
                    </button>

                    <button
                      onClick={copyProfileLink}
                      className="border border-white/20 hover:bg-white/5 px-6 py-3 rounded-xl"
                    >
                      Copy Profile Link
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

        </div>
      </main>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm text-gray-400 mb-2">
        {label}
      </label>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-[#080D18] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-blue-500"
      />
    </div>
  );
}
