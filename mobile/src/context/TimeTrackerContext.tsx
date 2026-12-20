"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { taskTimeApi } from "@/lib/api";
import type { TaskTimeEntry, TaskTimeScreenshot } from "@/lib/types";

declare global {
  interface Window {
    electronDesktop?: {
      isElectron: boolean;
      captureScreenshot: () => Promise<{
        ok: boolean;
        base64?: string;
        mimeType?: string;
        displayName?: string;
        capturedAt?: string;
        error?: string;
      }>;
    };
  }
}

export function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export function formatShortDuration(totalSeconds?: number | null): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (safe === 0) return "0m";
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0) return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  return `${mins}m`;
}

async function captureFrameAndStop(stream: MediaStream): Promise<string> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  try {
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= 1) {
        resolve();
        return;
      }
      const timer = setTimeout(() => reject(new Error("Snapshot frame timeout")), 4000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
    });

    await video.play();
    await new Promise((r) => setTimeout(r, 150));

    const srcWidth = video.videoWidth || 1280;
    const srcHeight = video.videoHeight || 720;
    const scale = Math.min(1, 1440 / srcWidth);
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");

    ctx.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    video.pause();
    video.srcObject = null;
    // Immediately stop all tracks so no continuous screen video recording occurs.
    stream.getTracks().forEach((track) => track.stop());
  }
}

interface TimeTrackerContextValue {
  activeTimer: TaskTimeEntry | null;
  elapsedSeconds: number;
  captureEnabled: boolean;
  setCaptureEnabled: (val: boolean) => void;
  intervalMinutes: number;
  setIntervalMinutes: (mins: number) => void;
  captureStatus: "idle" | "ready" | "denied" | "unsupported";
  snapshotDue: boolean;
  lastScreenshotAt: string | null;
  nextCaptureInSeconds: number | null;
  syncVersion: number;
  busy: boolean;
  hasElectronDesktop: boolean;
  refreshActiveTimer: () => Promise<TaskTimeEntry | null>;
  startTimer: (
    taskId: number,
    options?: { note?: string; enableScreenshots?: boolean; intervalMins?: number }
  ) => Promise<TaskTimeEntry | null>;
  stopTimer: (note?: string) => Promise<TaskTimeEntry | null>;
  captureNow: () => Promise<TaskTimeScreenshot | null>;
  bumpSync: () => void;
}

const TimeTrackerContext = createContext<TimeTrackerContextValue | null>(null);

export function TimeTrackerProvider({ children }: { children: React.ReactNode }) {
  const [activeTimer, setActiveTimer] = useState<TaskTimeEntry | null>(null);
  const [elapsedTick, setElapsedTick] = useState<{ entryId: number; elapsed: number }>({
    entryId: 0,
    elapsed: 0,
  });
  const [captureEnabled, setCaptureEnabled] = useState(true);
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [captureStatus, setCaptureStatus] = useState<"idle" | "ready" | "denied" | "unsupported">(
    "idle"
  );
  const [snapshotDue, setSnapshotDue] = useState(false);
  const [lastScreenshotAt, setLastScreenshotAt] = useState<string | null>(null);
  const [nextCaptureInSeconds, setNextCaptureInSeconds] = useState<number | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  const hasElectronDesktop =
    typeof window !== "undefined" && Boolean(window.electronDesktop?.captureScreenshot);

  const activeTimerRef = useRef<TaskTimeEntry | null>(null);
  const captureLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureBusyRef = useRef(false);

  useEffect(() => {
    activeTimerRef.current = activeTimer;
  }, [activeTimer]);

  const bumpSync = useCallback(() => setSyncVersion((v) => v + 1), []);

  const stopSchedule = useCallback(() => {
    if (captureLoopRef.current) {
      clearInterval(captureLoopRef.current);
      captureLoopRef.current = null;
    }
    setNextCaptureInSeconds(null);
    setSnapshotDue(false);
  }, []);

  const refreshActiveTimer = useCallback(async () => {
    try {
      const res = await taskTimeApi.active();
      const data = res.data || null;
      setActiveTimer(data);
      if (data) {
        setElapsedTick({ entryId: data.id, elapsed: data.elapsed_seconds ?? 0 });
      }
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    taskTimeApi
      .active()
      .then((res) => {
        if (cancelled) return;
        const data = res.data || null;
        setActiveTimer(data);
        if (data) {
          setElapsedTick({ entryId: data.id, elapsed: data.elapsed_seconds ?? 0 });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (captureLoopRef.current) clearInterval(captureLoopRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeTimer?.is_running) return undefined;
    const entryId = activeTimer.id;
    const baseElapsed = activeTimer.elapsed_seconds ?? 0;
    const syncedAt = Date.now();

    const timer = setInterval(() => {
      const delta = Math.floor((Date.now() - syncedAt) / 1000);
      setElapsedTick({ entryId, elapsed: baseElapsed + Math.max(0, delta) });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeTimer?.id, activeTimer?.is_running, activeTimer?.elapsed_seconds]);

  const elapsedSeconds =
    activeTimer?.is_running
      ? elapsedTick.entryId === activeTimer.id
        ? elapsedTick.elapsed
        : activeTimer.elapsed_seconds ?? 0
      : 0;

  const uploadScreenshotForEntry = useCallback(
    async (
      entryId: number,
      base64: string,
      source: "electron-desktop" | "browser-screen" | "manual"
    ) => {
      try {
        const res = await taskTimeApi.uploadScreenshot(entryId, {
          image_base64: base64,
          capture_source: source,
          captured_at: new Date().toISOString(),
        });
        setLastScreenshotAt(new Date().toISOString());
        setSnapshotDue(false);
        setCaptureStatus("ready");
        bumpSync();
        return res.data || null;
      } catch {
        return null;
      }
    },
    [bumpSync]
  );

  const captureElectronSnapshot = useCallback(async () => {
    const running = activeTimerRef.current;
    if (!running || captureBusyRef.current) return null;
    if (!window.electronDesktop?.captureScreenshot) return null;

    captureBusyRef.current = true;
    try {
      const snap = await window.electronDesktop.captureScreenshot();
      if (snap?.ok && snap.base64) {
        return await uploadScreenshotForEntry(running.id, snap.base64, "electron-desktop");
      }
      return null;
    } finally {
      captureBusyRef.current = false;
    }
  }, [uploadScreenshotForEntry]);

  const startSnapshotCountdown = useCallback(
    (intervalMins: number) => {
      if (captureLoopRef.current) {
        clearInterval(captureLoopRef.current);
      }
      const periodSec = Math.max(60, (intervalMins || 5) * 60);
      setNextCaptureInSeconds(periodSec);
      setSnapshotDue(false);

      captureLoopRef.current = setInterval(() => {
        setNextCaptureInSeconds((prev) => {
          if (prev === null) return periodSec;
          if (prev <= 1) {
            if (window.electronDesktop?.captureScreenshot) {
              void captureElectronSnapshot();
              return periodSec;
            }
            setSnapshotDue(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [captureElectronSnapshot]
  );

  const captureNow = useCallback(async () => {
    const running = activeTimerRef.current;
    if (!running || captureBusyRef.current) return null;
    captureBusyRef.current = true;

    try {
      if (typeof window !== "undefined" && window.electronDesktop?.captureScreenshot) {
        const snap = await window.electronDesktop.captureScreenshot();
        if (snap?.ok && snap.base64) {
          const saved = await uploadScreenshotForEntry(running.id, snap.base64, "electron-desktop");
          if (saved && captureEnabled) startSnapshotCountdown(intervalMinutes);
          return saved;
        }
      }

      if (!navigator?.mediaDevices?.getDisplayMedia) {
        setCaptureStatus("unsupported");
        return null;
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" },
        audio: false,
      });

      const dataUrl = await captureFrameAndStop(stream);
      const saved = await uploadScreenshotForEntry(running.id, dataUrl, "browser-screen");
      if (saved && captureEnabled) startSnapshotCountdown(intervalMinutes);
      return saved;
    } catch {
      setCaptureStatus("denied");
      return null;
    } finally {
      captureBusyRef.current = false;
    }
  }, [captureEnabled, intervalMinutes, startSnapshotCountdown, uploadScreenshotForEntry]);

  const startTimer = useCallback(
    async (
      taskId: number,
      options: { note?: string; enableScreenshots?: boolean; intervalMins?: number } = {}
    ) => {
      const wantScreenshots = options.enableScreenshots ?? captureEnabled;
      const intervalMins = options.intervalMins ?? intervalMinutes;
      setBusy(true);
      try {
        stopSchedule();

        let preCapturedDataUrl: string | null = null;
        if (wantScreenshots && !hasElectronDesktop) {
          if (navigator?.mediaDevices?.getDisplayMedia) {
            try {
              const stream = await navigator.mediaDevices.getDisplayMedia({
                video: { displaySurface: "monitor" },
                audio: false,
              });
              preCapturedDataUrl = await captureFrameAndStop(stream);
              setCaptureStatus("ready");
            } catch {
              setCaptureStatus("denied");
            }
          } else {
            setCaptureStatus("unsupported");
          }
        }

        const res = await taskTimeApi.start(taskId, options.note);
        const entry = res.data || null;
        setActiveTimer(entry);
        activeTimerRef.current = entry;
        if (entry) {
          setElapsedTick({ entryId: entry.id, elapsed: entry.elapsed_seconds ?? 0 });
        }
        bumpSync();

        if (wantScreenshots && entry) {
          if (hasElectronDesktop) {
            void captureElectronSnapshot();
            startSnapshotCountdown(intervalMins);
          } else {
            if (preCapturedDataUrl) {
              void uploadScreenshotForEntry(entry.id, preCapturedDataUrl, "browser-screen");
            }
            startSnapshotCountdown(intervalMins);
          }
        }
        return entry;
      } finally {
        setBusy(false);
      }
    },
    [
      bumpSync,
      captureElectronSnapshot,
      captureEnabled,
      hasElectronDesktop,
      intervalMinutes,
      startSnapshotCountdown,
      stopSchedule,
      uploadScreenshotForEntry,
    ]
  );

  const stopTimer = useCallback(
    async (note?: string) => {
      const running = activeTimerRef.current;
      if (!running) return null;
      setBusy(true);
      try {
        stopSchedule();
        const res = await taskTimeApi.stop(running.id, note);
        setActiveTimer(null);
        activeTimerRef.current = null;
        setElapsedTick({ entryId: 0, elapsed: 0 });
        setLastScreenshotAt(null);
        setCaptureStatus("idle");
        bumpSync();
        return res.data || null;
      } finally {
        setBusy(false);
      }
    },
    [bumpSync, stopSchedule]
  );

  return (
    <TimeTrackerContext.Provider
      value={{
        activeTimer,
        elapsedSeconds,
        captureEnabled,
        setCaptureEnabled,
        intervalMinutes,
        setIntervalMinutes,
        captureStatus,
        snapshotDue,
        lastScreenshotAt,
        nextCaptureInSeconds,
        syncVersion,
        busy,
        hasElectronDesktop,
        refreshActiveTimer,
        startTimer,
        stopTimer,
        captureNow,
        bumpSync,
      }}
    >
      {children}
    </TimeTrackerContext.Provider>
  );
}

export function useTimeTracker(): TimeTrackerContextValue {
  const ctx = useContext(TimeTrackerContext);
  if (!ctx) {
    throw new Error("useTimeTracker must be used within TimeTrackerProvider");
  }
  return ctx;
}
