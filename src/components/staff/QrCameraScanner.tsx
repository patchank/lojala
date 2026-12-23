"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Camera, CameraOff, Keyboard } from "lucide-react";
import { ERROR_KEYS, type ErrorKey } from "@/lib/domain/errors";
import { extractQrTokenFromInput } from "@/lib/domain/loyaltyEngine";

interface QrCameraScannerProps {
  onTokenDetected: (qrToken: string) => void;
}

type CameraErrorKind =
  | "httpsRequired"
  | "permissionDenied"
  | "notFound"
  | "generic";

export function QrCameraScanner({ onTokenDetected }: QrCameraScannerProps) {
  const t = useTranslations("scan");
  const tErrors = useTranslations();
  const rawId = useId();
  const containerId = `lojala-qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null
  );
  const detectedRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [cameraErrorKind, setCameraErrorKind] =
    useState<CameraErrorKind | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [manualValue, setManualValue] = useState("");
  const [manualErrorKey, setManualErrorKey] = useState<ErrorKey | null>(null);

  async function stopCamera() {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        await instance.stop();
      } catch {
        // Already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore DOM clear error
      }
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setCameraErrorKind(null);
    detectedRef.current = false;

    // Mobile browsers require HTTPS (or localhost) to expose camera APIs and show the prompt
    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraErrorKind("httpsRequired");
      setShowManual(true);
      return;
    }

    setRequesting(true);
    try {
      // Trigger the native browser camera permission prompt directly inside the tap gesture
      const probeStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      probeStream.getTracks().forEach((track) => track.stop());

      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode(containerId);
      scannerRef.current = qr;
      setCameraActive(true);

      const onDecoded = (decodedText: string) => {
        if (detectedRef.current) return;
        const token = extractQrTokenFromInput(decodedText);
        if (token) {
          detectedRef.current = true;
          stopCamera().finally(() => {
            onTokenDetected(token);
          });
        }
      };

      const scanConfig = {
        fps: 10,
        qrbox: { width: 220, height: 220 },
        aspectRatio: 1,
      };

      try {
        await qr.start(
          { facingMode: "environment" },
          scanConfig,
          onDecoded,
          () => {}
        );
      } catch {
        // Fallback to first available camera (e.g. front-only devices / laptops)
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras.length) {
          throw Object.assign(new Error("No cameras"), { name: "NotFoundError" });
        }
        await qr.start(cameras[0].id, scanConfig, onDecoded, () => {});
      }
    } catch (err) {
      await stopCamera();
      const errName =
        err && typeof err === "object" && "name" in err
          ? String((err as { name: unknown }).name)
          : "";

      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setCameraErrorKind("permissionDenied");
      } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
        setCameraErrorKind("notFound");
      } else {
        setCameraErrorKind("generic");
      }
      setShowManual(true);
    } finally {
      setRequesting(false);
    }
  }

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              instance.clear();
            } catch {
              // Ignore
            }
          });
      }
    };
  }, []);

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    setManualErrorKey(null);
    const token = extractQrTokenFromInput(manualValue);
    if (!token) {
      setManualErrorKey(ERROR_KEYS.invalidQrCode);
      return;
    }
    stopCamera().finally(() => {
      onTokenDetected(token);
    });
  }

  function renderCameraErrorMessage() {
    switch (cameraErrorKind) {
      case "httpsRequired":
        return t("cameraHttpsRequired");
      case "permissionDenied":
        return t("cameraPermissionDenied");
      case "notFound":
        return t("cameraNotFound");
      case "generic":
        return t("cameraPermissionError");
      default:
        return null;
    }
  }

  return (
    <div className="lojala-card space-y-4 p-5">
      <div className="text-center">
        <h2 className="font-display text-lg font-bold text-[var(--lojala-ink)]">
          {t("scannerTitle")}
        </h2>
        <p className="mt-1 text-sm text-[var(--lojala-ink-muted)]">
          {t("scannerSubtitle")}
        </p>
      </div>

      {/* Camera viewfinder */}
      <div className="overflow-hidden rounded-3xl border border-[var(--lojala-border)] bg-[var(--lojala-ink)]">
        <div
          id={containerId}
          className={`w-full ${cameraActive ? "min-h-[280px]" : "h-0"}`}
        />

        {!cameraActive && (
          <div className="flex flex-col items-center justify-center bg-[var(--lojala-canvas)] px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--lojala-surface-soft)] text-[var(--lojala-indigo)]">
              <Camera className="h-7 w-7" />
            </div>

            <button
              type="button"
              disabled={requesting}
              onClick={startCamera}
              className="lojala-gradient mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
              {requesting ? t("requestingCamera") : t("startCamera")}
            </button>
          </div>
        )}
      </div>

      {cameraActive && (
        <button
          type="button"
          onClick={stopCamera}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[var(--lojala-border)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--lojala-ink-muted)]"
        >
          <CameraOff className="h-4 w-4" />
          {t("stopCamera")}
        </button>
      )}

      {cameraErrorKind && (
        <p className="rounded-2xl bg-[rgba(255,112,82,0.12)] px-4 py-3 text-xs font-medium text-[var(--lojala-plum)]">
          {renderCameraErrorMessage()}
        </p>
      )}

      {/* Manual fallback (great for desktop testing or damaged screens) */}
      <div className="border-t border-[var(--lojala-border)] pt-3">
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-[var(--lojala-indigo)] hover:underline"
        >
          <Keyboard className="h-3.5 w-3.5" />
          {t("manualEntryToggle")}
        </button>

        {showManual && (
          <form onSubmit={handleManualSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder={t("manualEntryPlaceholder")}
              className="min-w-0 flex-1 rounded-2xl border border-[rgba(59,40,138,0.16)] bg-white px-3.5 py-2.5 text-xs text-[var(--lojala-ink)] outline-none focus:border-[var(--lojala-indigo)]"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[var(--lojala-indigo)] px-4 py-2.5 text-xs font-semibold text-white"
            >
              {t("manualLookupButton")}
            </button>
          </form>
        )}

        {manualErrorKey && (
          <p className="mt-2 text-center text-xs font-medium text-[var(--lojala-coral)]">
            {tErrors(manualErrorKey)}
          </p>
        )}
      </div>
    </div>
  );
}
