import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import axios from 'axios';

const TimeTrackerContext = createContext(null);

export function formatHMS(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatShortDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (safe === 0) return '0m';
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0) return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  return `${mins}m`;
}

async function captureFrameAndStop(stream) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  try {
    await new Promise((resolve, reject) => {
      if (video.readyState >= 1) {
        resolve();
        return;
      }
      const timer = setTimeout(() => reject(new Error('Snapshot frame timeout')), 4000);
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

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    video.pause();
    video.srcObject = null;
    // Immediately stop all tracks so the browser never stays recording video.
    stream.getTracks().forEach((track) => track.stop());
  }
}

export function TimeTrackerProvider({ children }) {
  const [activeTimer, setActiveTimer] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [captureEnabled, setCaptureEnabled] = useState(true);
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [captureStatus, setCaptureStatus] = useState('idle'); // idle | ready | denied | unsupported
  const [snapshotDue, setSnapshotDue] = useState(false);
  const [lastScreenshotAt, setLastScreenshotAt] = useState(null);
  const [nextCaptureInSeconds, setNextCaptureInSeconds] = useState(null);
  const [syncVersion, setSyncVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  const hasElectronDesktop =
    typeof window !== 'undefined' && Boolean(window.electronDesktop?.captureScreenshot);

  const activeTimerRef = useRef(null);
  const captureLoopRef = useRef(null);
  const captureBusyRef = useRef(false);

  useEffect(() => {
    activeTimerRef.current = activeTimer;
  }, [activeTimer]);

  const stopSchedule = useCallback(() => {
    if (captureLoopRef.current) {
      clearInterval(captureLoopRef.current);
      captureLoopRef.current = null;
    }
    setNextCaptureInSeconds(null);
    setSnapshotDue(false);
  }, []);

  const bumpSync = useCallback(() => setSyncVersion((v) => v + 1), []);

  const refreshActiveTimer = useCallback(async () => {
    try {
      const res = await axios.get('/api/time-tracker/active');
      const data = res.data?.data || null;
      setActiveTimer(data);
      setElapsedSeconds(data?.elapsed_seconds ?? 0);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    refreshActiveTimer();
    return () => {
      if (captureLoopRef.current) clearInterval(captureLoopRef.current);
    };
  }, [refreshActiveTimer]);

  useEffect(() => {
    if (!activeTimer?.is_running) {
      setElapsedSeconds(0);
      return undefined;
    }

    const baseElapsed = activeTimer.elapsed_seconds ?? 0;
    const syncedAt = Date.now();

    const tick = setInterval(() => {
      const delta = Math.floor((Date.now() - syncedAt) / 1000);
      setElapsedSeconds(baseElapsed + Math.max(0, delta));
    }, 1000);

    return () => clearInterval(tick);
  }, [activeTimer?.id, activeTimer?.is_running, activeTimer?.elapsed_seconds]);

  const uploadScreenshotForEntry = useCallback(
    async (entryId, base64, source) => {
      if (!entryId || !base64) return null;
      try {
        const res = await axios.post(`/api/time-entries/${entryId}/screenshots`, {
          image_base64: base64,
          capture_source: source,
          captured_at: new Date().toISOString(),
        });
        setLastScreenshotAt(new Date().toISOString());
        setSnapshotDue(false);
        setCaptureStatus('ready');
        bumpSync();
        return res.data?.data || null;
      } catch {
        return null;
      }
    },
    [bumpSync]
  );

  const uploadScreenshotFile = useCallback(
    async (file) => {
      const running = activeTimerRef.current;
      if (!running || !file) return null;
      const formData = new FormData();
      formData.append('file', file);
      formData.append('capture_source', 'manual');
      formData.append('captured_at', new Date().toISOString());

      const res = await axios.post(`/api/time-entries/${running.id}/screenshots`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setLastScreenshotAt(new Date().toISOString());
      setSnapshotDue(false);
      setCaptureStatus('ready');
      bumpSync();
      return res.data?.data || null;
    },
    [bumpSync]
  );

  const startSnapshotCountdown = useCallback(
    (intervalMins, onDue) => {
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
            onDue();
            return hasElectronDesktop ? periodSec : 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [hasElectronDesktop]
  );

  const resetSnapshotCountdown = useCallback(
    (intervalMins = intervalMinutes) => {
      const periodSec = Math.max(60, (intervalMins || 5) * 60);
      setSnapshotDue(false);
      setNextCaptureInSeconds(periodSec);
      startSnapshotCountdown(intervalMins, () => {
        if (hasElectronDesktop) {
          void captureElectronSnapshot();
        } else {
          setSnapshotDue(true);
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasElectronDesktop, intervalMinutes, startSnapshotCountdown]
  );

  const captureElectronSnapshot = useCallback(async () => {
    const running = activeTimerRef.current;
    if (!running || captureBusyRef.current) return null;
    if (!window.electronDesktop?.captureScreenshot) return null;

    captureBusyRef.current = true;
    try {
      const snap = await window.electronDesktop.captureScreenshot();
      if (snap?.ok && snap.base64) {
        return await uploadScreenshotForEntry(running.id, snap.base64, 'electron-desktop');
      }
      return null;
    } finally {
      captureBusyRef.current = false;
    }
  }, [uploadScreenshotForEntry]);

  const captureNow = useCallback(async () => {
    const running = activeTimerRef.current;
    if (!running || captureBusyRef.current) return null;
    captureBusyRef.current = true;

    try {
      // 1) Native single-frame Electron snapshot (Upwork desktop mode)
      if (typeof window !== 'undefined' && window.electronDesktop?.captureScreenshot) {
        const snap = await window.electronDesktop.captureScreenshot();
        if (snap?.ok && snap.base64) {
          const saved = await uploadScreenshotForEntry(running.id, snap.base64, 'electron-desktop');
          if (saved && captureEnabled) {
            resetSnapshotCountdown(intervalMinutes);
          }
          return saved;
        }
      }

      // 2) Single-frame Web Browser snapshot: pick screen -> snap 1 frame -> close stream immediately
      if (!navigator?.mediaDevices?.getDisplayMedia) {
        setCaptureStatus('unsupported');
        return null;
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor' },
        audio: false,
      });

      const dataUrl = await captureFrameAndStop(stream);
      const saved = await uploadScreenshotForEntry(running.id, dataUrl, 'browser-screen');
      if (saved && captureEnabled) {
        resetSnapshotCountdown(intervalMinutes);
      }
      return saved;
    } catch {
      setCaptureStatus('denied');
      return null;
    } finally {
      captureBusyRef.current = false;
    }
  }, [captureEnabled, intervalMinutes, resetSnapshotCountdown, uploadScreenshotForEntry]);

  const startTimer = useCallback(
    async (taskId, options = {}) => {
      const wantScreenshots = options.enableScreenshots ?? captureEnabled;
      const intervalMins = options.intervalMins ?? intervalMinutes;
      setBusy(true);
      try {
        stopSchedule();

        // Grab single desktop frame synchronously inside click gesture (browser immediately closes share banner after frame)
        let preCapturedDataUrl = null;
        if (wantScreenshots && !hasElectronDesktop) {
          if (navigator?.mediaDevices?.getDisplayMedia) {
            try {
              const stream = await navigator.mediaDevices.getDisplayMedia({
                video: { displaySurface: 'monitor' },
                audio: false,
              });
              preCapturedDataUrl = await captureFrameAndStop(stream);
              setCaptureStatus('ready');
            } catch {
              setCaptureStatus('denied');
            }
          } else {
            setCaptureStatus('unsupported');
          }
        }

        const res = await axios.post(`/api/tasks/${taskId}/time-entries/start`, {
          note: options.note || null,
        });
        const entry = res.data?.data || null;
        setActiveTimer(entry);
        activeTimerRef.current = entry;
        setElapsedSeconds(entry?.elapsed_seconds ?? 0);
        bumpSync();

        if (wantScreenshots && entry) {
          if (hasElectronDesktop) {
            void captureElectronSnapshot();
            startSnapshotCountdown(intervalMins, () => {
              void captureElectronSnapshot();
            });
          } else {
            if (preCapturedDataUrl) {
              void uploadScreenshotForEntry(entry.id, preCapturedDataUrl, 'browser-screen');
            }
            startSnapshotCountdown(intervalMins, () => {
              setSnapshotDue(true);
            });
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
    async (note) => {
      const running = activeTimerRef.current;
      if (!running) return null;
      setBusy(true);
      try {
        stopSchedule();
        const res = await axios.post(`/api/time-entries/${running.id}/stop`, note !== undefined ? { note } : {});
        setActiveTimer(null);
        activeTimerRef.current = null;
        setElapsedSeconds(0);
        setLastScreenshotAt(null);
        setCaptureStatus('idle');
        bumpSync();
        return res.data?.data || null;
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
        uploadScreenshotFile,
        bumpSync,
      }}
    >
      {children}
    </TimeTrackerContext.Provider>
  );
}

export function useTimeTracker() {
  const ctx = useContext(TimeTrackerContext);
  if (!ctx) {
    throw new Error('useTimeTracker must be used within TimeTrackerProvider');
  }
  return ctx;
}
