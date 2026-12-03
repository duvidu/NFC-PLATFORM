"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import {
  FaPhone,
  FaEnvelope,
  FaGlobe,
  FaShareNodes,
  FaFacebookF,
  FaLinkedinIn,
  FaWhatsapp,
  FaXTwitter,
  FaInstagram,
  FaYoutube,
  FaTiktok,
  FaLink,
} from "react-icons/fa6";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

const BACKEND_URL = API_URL.replace(/\/api\/?$/, "");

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
}

const socialIcons: Record<string, React.ElementType> = {
  facebook: FaFacebookF,
  linkedin: FaLinkedinIn,
  whatsapp: FaWhatsapp,
  twitter: FaXTwitter,
  x: FaXTwitter,
  instagram: FaInstagram,
  youtube: FaYoutube,
  tiktok: FaTiktok,
};

// ==========================================
// FULL-SCREEN BACKGROUND VIDEO
// IMPORTANT: Keep this outside PublicProfilePage
// ==========================================

function BackgroundVideo() {
  return (
    <>
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        className="fixed inset-0 z-0 h-full w-full object-cover pointer-events-none"
      >
        <source
          src="/videos/profile-bg.mp4"
          type="video/mp4"
        />
      </video>

      {/* Dark overlay */}
      <div className="fixed inset-0 z-[1] bg-black/30 pointer-events-none" />
    </>
  );
}

// ==========================================
// PUBLIC PROFILE PAGE
// ==========================================

export default function PublicProfilePage() {
  const params = useParams();
  const slug = params.slug as string;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [publicUrl, setPublicUrl] = useState("");
  const [copied, setCopied] = useState(false);

  // ==========================================
  // PUBLIC URL
  // ==========================================

  useEffect(() => {
    setPublicUrl(window.location.href);
  }, []);

  // ==========================================
  // LOAD PROFILE
  // ==========================================

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_URL}/public-profiles/${encodeURIComponent(slug)}`,
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? "This profile does not exist or has not been published."
              : "Unable to load profile."
          );
        }

        const data = await response.json();

        setProfile({
          ...data,
          socialLinks: data.socialLinks || [],
        });

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    if (slug) loadProfile();
  }, [slug]);

  // ==========================================
  // IMAGE URL
  // ==========================================

  const imageUrl = (url: string | null) => {
    if (!url) return "";

    return url.startsWith("http")
      ? url
      : `${BACKEND_URL}${url}`;
  };

  // ==========================================
  // WEBSITE URL
  // ==========================================

  const normalizedWebsite = (url: string) =>
    /^https?:\/\//i.test(url)
      ? url
      : `https://${url}`;

  // ==========================================
  // QR CODE
  // ==========================================

  const qrUrl = publicUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=${encodeURIComponent(publicUrl)}`
    : "";

  // ==========================================
  // SAVE CONTACT
  // ==========================================

  function saveContact() {
    if (!profile) return;

    const escapeVCard = (value: string) =>
      value
        .replace(/\\/g, "\\\\")
        .replace(/\n/g, "\\n")
        .replace(/,/g, "\\,")
        .replace(/;/g, "\\;");

    const vcard = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${escapeVCard(profile.fullName)}`,
      `ORG:${escapeVCard(profile.companyName || "")}`,
      `TITLE:${escapeVCard(profile.jobTitle || "")}`,
      `TEL;TYPE=CELL:${profile.phoneNumber || ""}`,
      `EMAIL:${profile.email || ""}`,
      `URL:${profile.website ? normalizedWebsite(profile.website) : ""}`,
      "END:VCARD",
    ].join("\r\n");

    const blob = new Blob([vcard], {
      type: "text/vcard;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${profile.slug}.vcf`;
    link.click();

    URL.revokeObjectURL(url);
  }

  // ==========================================
  // SHARE PROFILE
  // ==========================================

  async function shareProfile() {
    if (!profile || !publicUrl) return;

    try {
      if (navigator.share) {
        await navigator.share({
          title: profile.fullName,
          text: `Connect with ${profile.fullName}`,
          url: publicUrl,
        });
      } else {
        await navigator.clipboard.writeText(publicUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(publicUrl);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          alert("Unable to share profile.");
        }
      }
    }
  }

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <main className="relative isolate min-h-screen flex items-center justify-center overflow-hidden bg-slate-950">

        <BackgroundVideo />

        <p className="relative z-10 text-white">
          Loading profile...
        </p>

      </main>
    );
  }

  // ==========================================
  // PROFILE NOT AVAILABLE
  // ==========================================

  if (error || !profile) {
    return (
      <main className="relative isolate min-h-screen flex items-center justify-center overflow-hidden bg-slate-950 p-5">

        <BackgroundVideo />

        <div className="relative z-10 bg-white rounded-3xl p-8 text-center max-w-sm">

          <h1 className="text-2xl font-bold text-gray-900">
            Profile Unavailable
          </h1>

          <p className="text-gray-500 mt-3">
            {error}
          </p>

        </div>
      </main>
    );
  }

  // ==========================================
  // MAIN PUBLIC PROFILE
  // ==========================================

  return (
    <main
      className="
        relative
        isolate
        min-h-screen
        w-full
        flex
        items-center
        justify-center
        overflow-x-hidden
        bg-slate-950
        px-3
        py-6
      "
    >

      {/* ======================================
          FULL-SCREEN BACKGROUND VIDEO
          OUTSIDE THE WHITE PROFILE CARD
      ====================================== */}

      <BackgroundVideo />

      {/* ======================================
          WHITE PROFILE CARD
      ====================================== */}

      <div
        className="
          relative
          z-10
          w-full
          max-w-[360px]
          bg-white
          rounded-3xl
          shadow-2xl
          overflow-hidden
          border
          border-slate-200
        "
      >

        {/* ==================================
            COVER IMAGE
        ================================== */}

        <div className="relative h-40 bg-gradient-to-br from-[#252d65] to-[#5965ad]">

          {profile.coverImageUrl && (
            <img
              src={imageUrl(profile.coverImageUrl)}
              alt="Cover"
              className="w-full h-full object-cover"
            />
          )}

          {/* AVATAR */}

          <div className="absolute -bottom-10 left-6">

            {profile.photoUrl ? (
              <img
                src={imageUrl(profile.photoUrl)}
                alt={profile.fullName}
                className="w-24 h-24 rounded-full border-4 border-white object-cover"
              />
            ) : (
              <div className="w-24 h-24 rounded-full border-4 border-white bg-[#E8EAFF] flex items-center justify-center text-3xl font-bold text-[#393F86]">
                {profile.fullName.charAt(0).toUpperCase()}
              </div>
            )}

          </div>
        </div>

        {/* ==================================
            PROFILE CONTENT
        ================================== */}

        <div className="pt-12 px-6 pb-6">

          {/* NAME */}

          <div className="flex items-center gap-1 flex-wrap">

            <h1 className="text-xl font-semibold text-black">
              {profile.fullName}
            </h1>

            {profile.isVerified && (
              <span className="w-4 h-4 rounded-full bg-sky-500 flex items-center justify-center text-white text-[10px]">
                ✓
              </span>
            )}

          </div>

          {/* DESIGNATION AND COMPANY */}

          {(profile.jobTitle || profile.companyName) && (
            <p className="text-sm text-black mt-1">
              {profile.jobTitle}
              {profile.jobTitle && profile.companyName && " | "}
              {profile.companyName}
            </p>
          )}

          {/* DESCRIPTION */}

          {profile.description && (
            <p className="text-sm text-black mt-3 leading-relaxed">
              {profile.description}
            </p>
          )}

          {/* ==================================
              CONTACT ICONS
          ================================== */}

          <div className="flex justify-center gap-3 mt-4">

            {profile.phoneNumber && (
              <a
                href={`tel:${profile.phoneNumber}`}
                aria-label="Call"
                className="w-10 h-10 rounded-full bg-[#E8EAFF] flex items-center justify-center text-[#393F86] hover:bg-[#D7DBFF] transition"
              >
                <FaPhone className="text-[16px]" />
              </a>
            )}

            {profile.email && (
              <a
                href={`mailto:${profile.email}`}
                aria-label="Email"
                className="w-10 h-10 rounded-full bg-[#E8EAFF] flex items-center justify-center text-[#393F86] hover:bg-[#D7DBFF] transition"
              >
                <FaEnvelope className="text-[16px]" />
              </a>
            )}

            {profile.website && (
              <a
                href={normalizedWebsite(profile.website)}
                target="_blank"
                rel="noreferrer"
                aria-label="Website"
                className="w-10 h-10 rounded-full bg-[#E8EAFF] flex items-center justify-center text-[#393F86] hover:bg-[#D7DBFF] transition"
              >
                <FaGlobe className="text-[16px]" />
              </a>
            )}

            <button
              onClick={shareProfile}
              aria-label="Share profile"
              className="w-10 h-10 rounded-full bg-[#E8EAFF] flex items-center justify-center text-[#393F86] hover:bg-[#D7DBFF] transition"
            >
              <FaShareNodes className="text-[16px]" />
            </button>

          </div>

          {/* ==================================
              SAVE CONTACT
          ================================== */}

          <div className="mt-5">

            <button
              onClick={saveContact}
              className="w-full rounded-full bg-[#393F86] hover:bg-[#2E336E] transition text-white text-sm font-medium py-2.5 text-center"
            >
              Save Contact
            </button>

          </div>

          {/* ==================================
              SOCIAL MEDIA ICONS
          ================================== */}

          {profile.socialLinks.length > 0 && (
            <div className="flex justify-between gap-2 mt-5">

              {profile.socialLinks.map((social) => {
                const platform = social.platform.toLowerCase();
                const Icon = socialIcons[platform] || FaLink;

                return (
                  <a
                    key={social.platform}
                    href={social.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.platform}
                    title={social.platform}
                    className="w-11 h-11 rounded-full bg-[#E8EAFF] flex items-center justify-center text-[#393F86] hover:bg-[#D7DBFF] transition"
                  >
                    <Icon className="text-lg" />
                  </a>
                );
              })}

            </div>
          )}

          {/* ==================================
              QR CODE
          ================================== */}

          <div className="mt-5 rounded-2xl bg-[#F5F6FF] p-4">

            <div className="flex items-center gap-4">

              {qrUrl && (
                <img
                  src={qrUrl}
                  alt="Profile QR Code"
                  className="w-24 h-24 rounded-lg bg-white p-1"
                />
              )}

              <div className="flex-1 min-w-0">

                <h2 className="font-semibold text-sm text-[#252b60]">
                  My QR Code
                </h2>

                <p className="text-xs text-gray-500 mt-1">
                  Scan to view my digital profile
                </p>

                {qrUrl && (
                  <a
                    href={qrUrl}
                    download={`${profile.slug}-qr.png`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-3 text-xs font-semibold text-[#393F86] underline"
                  >
                    Download QR Code
                  </a>
                )}

              </div>
            </div>
          </div>

          {/* ==================================
              SHARE PROFILE
          ================================== */}

          <button
            onClick={shareProfile}
            className="w-full mt-5 rounded-full border border-[#393F86] text-[#393F86] hover:bg-[#E8EAFF] transition text-sm font-medium py-2.5 flex items-center justify-center gap-2"
          >
            <FaShareNodes />

            {copied ? "Link Copied!" : "Share Profile"}
          </button>

        </div>
      </div>
    </main>
  );
}