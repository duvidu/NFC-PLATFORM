
"use client";

import {
  FormEvent,
  useState,
  ChangeEvent,
} from "react";

import { useRouter } from "next/navigation";
import QRCode from "qrcode";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3001/api";

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

interface CreatedCustomer {
  fullName: string;
  profileUrl: string;
  qrCode: string;
}

const socialPlatforms = [
  { name: "Facebook", key: "facebook" },
  { name: "Instagram", key: "instagram" },
  { name: "LinkedIn", key: "linkedin" },
  { name: "YouTube", key: "youtube" },
  { name: "TikTok", key: "tiktok" },
];

export default function CreateCustomerPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [createdCustomer, setCreatedCustomer] =
    useState<CreatedCustomer | null>(null);

  const [coverImage, setCoverImage] =
    useState<File | null>(null);

  const [profileImage, setProfileImage] =
    useState<File | null>(null);

  const [coverPreview, setCoverPreview] =
    useState("");

  const [profilePreview, setProfilePreview] =
    useState("");

  const [form, setForm] = useState({
    email: "",
    username: "",
    password: "",
    fullName: "",
    jobTitle: "",
    companyName: "",
    description: "",
    phoneNumber: "",
    whatsappNumber: "",
    profileEmail: "",
    website: "",
  });

  const [socialLinks, setSocialLinks] = useState({
    facebook: "",
    instagram: "",
    linkedin: "",
    youtube: "",
    tiktok: "",
  });

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    setForm((current) => ({
      ...current,
      [e.target.name]: e.target.value,
    }));
  }

  function handleSocialChange(
    e: ChangeEvent<HTMLInputElement>,
  ) {
    setSocialLinks((current) => ({
      ...current,
      [e.target.name]: e.target.value,
    }));
  }

  function handleImageChange(
    e: ChangeEvent<HTMLInputElement>,
    type: "cover" | "profile",
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Each image must be smaller than 5 MB.");
      e.target.value = "";
      return;
    }

    setError("");

    const preview = URL.createObjectURL(file);

    if (type === "cover") {
      setCoverImage(file);
      setCoverPreview(preview);
    } else {
      setProfileImage(file);
      setProfilePreview(preview);
    }
  }

  async function handleSubmit(
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setCreatedCustomer(null);

    try {
      const token = sessionStorage.getItem("accessToken");
      const savedUser = sessionStorage.getItem("user");

      if (!token || !savedUser) {
        router.replace("/");
        return;
      }

      const user = JSON.parse(savedUser);

      if (user.role !== "SUPER_ADMIN") {
        router.replace("/dashboard");
        return;
      }

      if (!coverImage || !profileImage) {
        throw new Error(
          "Please upload both cover image and profile image.",
        );
      }

      const payload = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        if (value.trim()) {
          payload.append(key, value.trim());
        }
      });

      payload.append("coverImage", coverImage);
      payload.append("profileImage", profileImage);

      const links = Object.entries(socialLinks)
        .filter(([, url]) => url.trim())
        .map(([platform, url]) => ({
          platform,
          url: url.trim(),
        }));

      payload.append(
        "socialLinks",
        JSON.stringify(links),
      );

      const response = await fetch(
        `${API_URL}/customers`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: payload,
        },
      );

      const data = await response.json();

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("user");
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message.join(", ")
            : data.message ||
                "Customer creation failed.",
        );
      }

      const slug =
        data.customer?.profile?.slug ||
        data.profileUrl?.split("/").filter(Boolean).pop();

      if (!slug) {
        throw new Error(
          "Customer created, but profile URL was not returned.",
        );
      }

      const profileUrl =
        `${window.location.origin}/p/${encodeURIComponent(slug)}`;

      const qrCode = await QRCode.toDataURL(
        profileUrl,
        {
          width: 500,
          margin: 2,
          errorCorrectionLevel: "H",
          color: {
            dark: "#000000",
            light: "#FFFFFF",
          },
        },
      );

      setCreatedCustomer({
        fullName:
          data.customer.profile.fullName || form.fullName,
        profileUrl,
        qrCode,
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function copyProfileLink() {
    if (!createdCustomer) return;

    try {
      await navigator.clipboard.writeText(
        createdCustomer.profileUrl,
      );

      alert("Profile link copied successfully.");
    } catch {
      alert("Unable to copy profile link.");
    }
  }

  function downloadQRCode() {
    if (!createdCustomer) return;

    const link = document.createElement("a");

    link.href = createdCustomer.qrCode;
    link.download = "customer-profile-qr.png";
    link.click();
  }

  function openProfile() {
    if (!createdCustomer) return;

    window.open(
      createdCustomer.profileUrl,
      "_blank",
      "noopener,noreferrer",
    );
  }

  const inputClass =
    "w-full bg-[#080D18] border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-blue-500 transition";

  const labelClass =
    "block text-sm text-gray-300 mb-2";

  return (
    <main className="min-h-screen bg-[#080D18] text-white p-5 md:p-8">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="mb-8">
          <button
            type="button"
            onClick={() => router.push("/admin/customers")}
            className="text-blue-400 text-sm mb-4 hover:text-blue-300"
          >
            ← Back to Customers
          </button>

          <h1 className="text-3xl font-bold">
            Create Customer
          </h1>

          <p className="text-gray-400 text-sm mt-2">
            Create a complete digital business identity.
          </p>
        </div>

        {/* Success section */}
        {createdCustomer && (
          <section className="mb-8 bg-[#101827] border border-green-500/30 rounded-2xl p-6">

            <p className="text-green-400 font-semibold mb-3">
              ✓ CUSTOMER CREATED SUCCESSFULLY
            </p>

            <h2 className="text-2xl font-bold">
              {createdCustomer.fullName}
            </h2>

            <div className="grid md:grid-cols-2 gap-8 mt-6 items-center">

              <div className="bg-white rounded-2xl p-5 flex flex-col items-center">
                <img
                  src={createdCustomer.qrCode}
                  alt="Customer QR Code"
                  className="w-64 h-64"
                />

                <button
                  type="button"
                  onClick={downloadQRCode}
                  className="mt-4 text-blue-700 font-semibold"
                >
                  Download QR Code
                </button>
              </div>

              <div>
                <p className="text-sm text-gray-400">
                  Permanent Profile Link
                </p>

                <div className="break-all bg-[#080D18] border border-white/10 rounded-xl p-4 mt-3 text-blue-400">
                  {createdCustomer.profileUrl}
                </div>

                <div className="flex flex-col gap-3 mt-5">
                  <button
                    type="button"
                    onClick={copyProfileLink}
                    className="bg-blue-600 rounded-xl p-3 font-semibold"
                  >
                    Copy Profile Link
                  </button>

                  <button
                    type="button"
                    onClick={openProfile}
                    className="border border-white/20 rounded-xl p-3"
                  >
                    Open Customer Profile ↗
                  </button>

                  <button
                    type="button"
                    onClick={() => router.push("/admin/customers")}
                    className="text-blue-400 p-3"
                  >
                    Go to Customer Management →
                  </button>
                </div>

                <p className="text-yellow-400 text-xs mt-4">
                  The profile is currently saved as a draft.
                  Publish it before making it publicly accessible.
                </p>
              </div>
            </div>
          </section>
        )}

        {error && (
          <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          encType="multipart/form-data"
          className="bg-[#101827] border border-white/10 rounded-2xl p-6 md:p-8 space-y-8"
        >

          {/* 01 Account */}
          <section>
            <h2 className="text-xl font-semibold mb-6">
              01. Account Information
            </h2>

            <div className="grid md:grid-cols-2 gap-5">

              <div>
                <label className={labelClass}>
                  Login Email *
                </label>
                <input
                  required
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="customer@example.com"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Username
                </label>
                <input
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="customername"
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>
                  Temporary Password *
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Minimum 8 characters"
                />
              </div>

            </div>
          </section>

          <div className="border-t border-white/10" />

          {/* 02 Brand and images */}
          <section>
            <h2 className="text-xl font-semibold mb-2">
              02. Brand and Profile Images
            </h2>

            <p className="text-gray-400 text-sm mb-6">
              Upload the images that will appear on the public digital business card.
            </p>

            <div className="grid md:grid-cols-2 gap-6">

              {/* Cover image */}
              <div>
                <label className={labelClass}>
                  Cover Image *
                </label>

                <label className="block cursor-pointer">
                  <div className="h-48 rounded-2xl border-2 border-dashed border-white/20 overflow-hidden flex items-center justify-center bg-[#080D18] hover:border-blue-500 transition">

                    {coverPreview ? (
                      <img
                        src={coverPreview}
                        alt="Cover preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center text-gray-400">
                        <div className="text-4xl mb-2">🖼️</div>
                        <p>Upload Cover Image</p>
                        <p className="text-xs mt-2">
                          JPG, PNG or WEBP · Max 5 MB
                        </p>
                      </div>
                    )}

                  </div>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    className="hidden"
                    onChange={(e) =>
                      handleImageChange(e, "cover")
                    }
                  />
                </label>
              </div>

              {/* Profile image */}
              <div>
                <label className={labelClass}>
                  Profile Picture *
                </label>

                <label className="block cursor-pointer">
                  <div className="h-48 rounded-2xl border-2 border-dashed border-white/20 flex items-center justify-center bg-[#080D18] hover:border-blue-500 transition">

                    {profilePreview ? (
                      <img
                        src={profilePreview}
                        alt="Profile preview"
                        className="w-40 h-40 rounded-full object-cover border-4 border-white"
                      />
                    ) : (
                      <div className="text-center text-gray-400">
                        <div className="text-4xl mb-2">👤</div>
                        <p>Upload Profile Picture</p>
                        <p className="text-xs mt-2">
                          JPG, PNG or WEBP · Max 5 MB
                        </p>
                      </div>
                    )}

                  </div>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    className="hidden"
                    onChange={(e) =>
                      handleImageChange(e, "profile")
                    }
                  />
                </label>
              </div>

            </div>
          </section>

          <div className="border-t border-white/10" />

          {/* 03 Professional */}
          <section>
            <h2 className="text-xl font-semibold mb-6">
              03. Professional Information
            </h2>

            <div className="grid md:grid-cols-2 gap-5">

              <div>
                <label className={labelClass}>
                  Full Name *
                </label>
                <input
                  required
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Sarah Johnson"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Job Title
                </label>
                <input
                  name="jobTitle"
                  value={form.jobTitle}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Marketing Manager"
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>
                  Company Name
                </label>
                <input
                  name="companyName"
                  value={form.companyName}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Acme Inc."
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>
                  Short Professional Description
                </label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  maxLength={160}
                  rows={4}
                  className={inputClass}
                  placeholder="Helping brands grow through creative marketing..."
                />
                <p className="text-xs text-gray-500 mt-2">
                  {form.description.length}/160 characters
                </p>
              </div>

            </div>
          </section>

          <div className="border-t border-white/10" />

          {/* 04 Contact */}
          <section>
            <h2 className="text-xl font-semibold mb-6">
              04. Contact Information
            </h2>

            <div className="grid md:grid-cols-2 gap-5">

              <div>
                <label className={labelClass}>
                  Phone Number
                </label>
                <input
                  name="phoneNumber"
                  value={form.phoneNumber}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="+94 77 123 4567"
                />
              </div>

              <div>
                <label className={labelClass}>
                  WhatsApp Number
                </label>
                <input
                  name="whatsappNumber"
                  value={form.whatsappNumber}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="+94 77 123 4567"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Public Profile Email
                </label>
                <input
                  type="email"
                  name="profileEmail"
                  value={form.profileEmail}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="contact@example.com"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Website
                </label>
                <input
                  type="url"
                  name="website"
                  value={form.website}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="https://example.com"
                />
              </div>

            </div>
          </section>

          <div className="border-t border-white/10" />

          {/* 05 Social media */}
          <section>
            <h2 className="text-xl font-semibold mb-2">
              05. Social Media Links
            </h2>

            <p className="text-gray-400 text-sm mb-6">
              Add the customer's social media accounts.
              Leave unused platforms empty.
            </p>

            <div className="grid md:grid-cols-2 gap-5">

              {socialPlatforms.map((platform) => (
                <div key={platform.key}>
                  <label className={labelClass}>
                    {platform.name}
                  </label>

                  <input
                    type="url"
                    name={platform.key}
                    value={
                      socialLinks[
                        platform.key as keyof typeof socialLinks
                      ]
                    }
                    onChange={handleSocialChange}
                    className={inputClass}
                    placeholder={`https://${platform.key}.com/username`}
                  />
                </div>
              ))}

            </div>
          </section>

          {/* Form buttons */}
          <div className="flex flex-col sm:flex-row justify-end gap-3 border-t border-white/10 pt-6">

            <button
              type="button"
              onClick={() => router.push("/admin/customers")}
              className="px-6 py-3 rounded-xl border border-white/10 text-gray-300 hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="px-7 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-semibold transition"
            >
              {loading
                ? "Creating Customer..."
                : "Create Customer →"}
            </button>

          </div>

        </form>
      </div>
    </main>
  );
}
