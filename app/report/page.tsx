
"use client";

import { useState } from "react";
import {
  Camera,
  MapPin,
  Upload,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

const options = [
  "Garbage",
  "Overflowing drain",
  "Water leakage",
  "Pothole",
  "Broken street light",
  "Damaged public property",
];

export default function Report() {
  const [location, setLocation] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState("Garbage");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [description, setDescription] = useState("");

  const [suggestion, setSuggestion] = useState<{
    description: string;
    confidence: number;
    reason: string;
  } | null>(null);

  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [error, setError] = useState("");

  // Detect user's location
  const locate = () => {
    navigator.geolocation?.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(5);
        const longitude = position.coords.longitude.toFixed(5);

        setLocation(`${latitude}, ${longitude}`);
      },
      () => {
        setError(
          "Please allow location access or enter coordinates manually."
        );
      }
    );
  };

  // Handle photo selection and preview
  const handlePhotoChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFile = event.target.files?.[0] || null;

    setFile(selectedFile);
    setSuggestion(null);
    setError("");

    if (selectedFile) {
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  // AI category analysis
  const analyse = async () => {
    if (!file) {
      setError("Choose a photo before using AI assist.");
      return;
    }
    setAnalysing(true);
    setError("");

    try {
      const body = new FormData();

      body.append("image", file);
      body.append("hint", description);

      const response = await fetch("/api/classify", {
        method: "POST",
        body,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setType(
        options.includes(result.category)
          ? result.category
          : "Garbage"
      );

      setDescription(result.description || description);

      setSuggestion({
        description: result.description,
        confidence: result.confidence,
        reason: result.reason,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI assist is unavailable. Please select a category manually."
      );
    } finally {
      setAnalysing(false);
    }
  };

  // Submit complaint
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    setLoading(true);
    setError("");

    try {
      if (!supabase) {
        throw new Error(
          "Connect Supabase before submitting a report."
        );
      }

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      console.log("AUTH USER ID:", user?.id);
      console.log("AUTH USER ERROR:", userError);

      if (!user) {
        throw new Error(
          "User session not found. Please login again."
        );
      }

      const [lat, lng] = location
        .split(",")
        .map((value) => value?.trim());

      // Create complaint
      const {
        data: created,
        error: insertError,
      } = await supabase
        .from("complaints")
        .insert({
          user_id: user.id,
          waste_type: type,
          ai_confidence: suggestion?.confidence || null,
          status: "pending",
          location_lat: lat ? Number(lat) : null,
          location_lng: lng ? Number(lng) : null,
        })
        .select("id")
        .single();

      if (insertError || !created) {
        throw (
          insertError ||
          new Error("Could not create complaint.")
        );
      }

      // Upload photo
      if (file) {
        const path = `complaints/${created.id}/original-${Date.now()}-${file.name}`;

        const uploadResult = await supabase.storage
          .from("complaint-photos")
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadResult.error) {
          throw uploadResult.error;
        }

        // Save photo path in complaints table
        const { error: pathError } = await supabase
          .from("complaints")
          .update({
            photo_path: path,
          })
          .eq("id", created.id);

        if (pathError) {
          throw pathError;
        }
      }

      setSent(true);
    } catch (err) {
      console.error("REPORT SUBMIT ERROR:", err);

      setError(
        err instanceof Error
          ? err.message
          : JSON.stringify(err)
      );
    } finally {
      setLoading(false);
    }
  };

  // Success screen
  if (sent) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16 lg:px-10">
        <div className="glass rounded-3xl p-12 text-center shadow-luxury">
          <CheckCircle2
            className="mx-auto text-gold"
            size={48}
          />

          <h2 className="mt-6 text-4xl">
            Report received.
          </h2>

          <p className="mx-auto mt-3 max-w-md text-navy/55">
            Your private evidence is secured. Track progress
            from your account.
          </p>

          <a
            href="/account"
            className="mt-8 inline-block rounded-full bg-navy px-6 py-3 text-sm text-ivory"
          >
            View my reports
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 lg:px-10">

      {/* Page heading */}
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">
          Make an impact
        </p>

        <h1 className="mt-4 text-6xl">
          Report waste.
        </h1>

        <p className="mt-5 max-w-xl leading-7 text-navy/55">
          Your evidence is stored privately. Authorized people
          can view it only through temporary links.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="glass rounded-3xl p-6 shadow-luxury md:p-10"
      >

        {/* Photo evidence */}
        <label className="block text-sm font-semibold">
          Photo evidence

          <div className="mt-3">

            {!previewUrl ? (
              <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gold/50 bg-white/30 text-center">
                <Upload
                  className="text-gold"
                  size={28}
                />

                <span className="mt-3 text-sm text-navy/60">
                  Choose a private photo
                </span>

                <input
                  required
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
              </label>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-gold/30 bg-white/30">

                {/* Selected photo preview */}
                <img
                  src={previewUrl}
                  alt="Selected complaint photo"
                  className="h-72 w-full object-cover"
                />

                {/* File name + change button */}
                <div className="flex items-center justify-between gap-3 px-4 py-3">

                  <span className="min-w-0 truncate text-sm font-normal text-navy/60">
                    {file?.name}
                  </span>

                  <label className="cursor-pointer rounded-full border border-gold/50 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-navy">
                    Change photo

                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoChange}
                    />
                  </label>

                </div>
              </div>
            )}

          </div>
        </label>

        {/* Description */}
        <div className="mt-6">
          <label className="text-sm font-semibold">
            What did you notice?{" "}
            <span className="font-normal text-navy/45">
              (optional)
            </span>

            <textarea
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              rows={3}
              placeholder="For example: waste has been piling up near the market for three days"
              className="mt-3 w-full rounded-xl border border-gold/30 bg-ivory p-4 font-normal outline-none focus:border-gold"
            />
          </label>

          {/* AI Assist button */}
          <button
            type="button"
            onClick={analyse}
            disabled={analysing || !file}
            className="mt-3 flex items-center gap-2 rounded-full border border-gold/50 px-5 py-3 text-xs font-semibold uppercase tracking-widest text-navy disabled:opacity-40"
          >
            <Sparkles
              size={15}
              className="text-gold"
            />

            {analysing
              ? "Analysing…"
              : "Suggest category with AI"}
          </button>

          {/* AI suggestion */}
          {suggestion && (
            <div className="mt-4 rounded-xl bg-gold/10 p-4 text-sm">
              <p className="font-semibold text-navy">
                AI suggestion reviewed before submission
              </p>

              <p className="mt-1 text-navy/60">
                {suggestion.reason} Confidence:{" "}
                {Math.round(
                  suggestion.confidence * 100
                )}
                %.
              </p>
            </div>
          )}
        </div>

        {/* Category + Location */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">

          {/* Issue category */}
          <label className="text-sm font-semibold">
            Issue category

            <select
              value={type}
              onChange={(event) =>
                setType(event.target.value)
              }
              className="mt-3 w-full rounded-xl border border-gold/30 bg-ivory p-4 font-normal outline-none"
            >
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          {/* Location */}
          <div>
            <label className="text-sm font-semibold">
              Location
            </label>

            <div className="mt-3 flex gap-2">

              <input
                required
                value={location}
                onChange={(event) =>
                  setLocation(event.target.value)
                }
                placeholder="Latitude, longitude"
                className="min-w-0 flex-1 rounded-xl border border-gold/30 bg-ivory p-4 outline-none"
              />

              <button
                type="button"
                onClick={locate}
                className="rounded-xl bg-navy px-4 text-ivory"
                title="Detect location"
              >
                <MapPin size={18} />
              </button>

            </div>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <p className="mt-5 text-sm text-red-700">
            {error}
          </p>
        )}

        {/* Submit button */}
        <button
          type="submit"
          disabled={loading}
          className="mt-10 flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-4 text-sm font-semibold uppercase tracking-[.15em] text-ivory disabled:opacity-60"
        >
          {loading ? (
            <Loader2
              size={17}
              className="animate-spin"
            />
          ) : (
            <Camera size={17} />
          )}

          {loading
            ? "Submitting…"
            : "Submit report"}
        </button>

      </form>
    </div>
  );
}
