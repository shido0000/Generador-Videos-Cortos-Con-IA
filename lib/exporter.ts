import { buildMasterAudioBuffer, encodeWavBlob, getAudioContext } from './audio';
import { FPS, VideoProject, computeTimings } from './types';
import { loadFeatheredLogo, renderProjectFrame } from './vector-engine';

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Exports meta.json in the exact [[text, speechSec, frames], ...] format
 * consumed by 2_animacion_c94aa28f.py.
 */
export function exportMetaJson(project: VideoProject) {
  const rows = project.scenes.map((s) => [
    s.text,
    Number(s.speechDuration.toFixed(3)),
    Math.round(s.frames),
  ]);
  const blob = new Blob([JSON.stringify(rows, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, 'meta.json');
}

/**
 * Exports the merged master audio track as a normalized 24kHz mono WAV (`a.wav`).
 */
export async function exportMasterWav(
  project: VideoProject,
  includeSfx = false
): Promise<boolean> {
  const { pcm, sampleRate, hasAnyVoice } = await buildMasterAudioBuffer(
    project.scenes,
    { fps: project.fps || FPS, includeSfx }
  );
  const blob = encodeWavBlob(pcm, sampleRate);
  triggerDownload(blob, 'a.wav');
  return hasAnyVoice;
}

/**
 * Generates the exact contact sheet (`sheet.png`) capturing each scene at 72%
 * completion (matching `frame(int(starts[i] + m[2] * 0.72))` in 2_animacion_c94aa28f.py).
 */
export async function exportContactSheetPng(project: VideoProject) {
  const cols = 5;
  const rows = Math.max(1, Math.ceil(project.scenes.length / cols));
  const thumbW = 270;
  const thumbH = 480;

  const sheet = document.createElement('canvas');
  sheet.width = cols * thumbW;
  sheet.height = rows * thumbH;
  const sctx = sheet.getContext('2d');
  if (!sctx) return;

  sctx.fillStyle = '#0F172A';
  sctx.fillRect(0, 0, sheet.width, sheet.height);

  const cell = document.createElement('canvas');
  cell.width = thumbW;
  cell.height = thumbH;
  const cctx = cell.getContext('2d');
  if (!cctx) return;

  const logoImage = project.outroLogoDataUrl
    ? await loadFeatheredLogo(project.outroLogoDataUrl).catch(() => null)
    : null;

  const { timings } = computeTimings(project.scenes, project.fps || FPS);
  project.scenes.forEach((_, idx) => {
    const t = timings[idx];
    const targetFrame = Math.floor(t.startFrame + t.frames * 0.72);
    renderProjectFrame(cctx, project, targetFrame, {
      width: thumbW,
      height: thumbH,
      logoImage,
    });
    sctx.drawImage(cell, (idx % cols) * thumbW, Math.floor(idx / cols) * thumbH);
  });

  await new Promise<void>((resolve) => {
    sheet.toBlob((blob) => {
      if (blob) triggerDownload(blob, 'sheet.png');
      resolve();
    }, 'image/png');
  });
}

function pickSupportedMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (
      typeof MediaRecorder !== 'undefined' &&
      MediaRecorder.isTypeSupported(c.mimeType)
    ) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export interface VideoExportOptions {
  width: number;
  height: number;
  includeSfx: boolean;
  onProgress?: (info: {
    frame: number;
    totalFrames: number;
    sceneIndex: number;
    percent: number;
    elapsedSec: number;
  }) => void;
  signal?: AbortSignal;
}

export interface VideoExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  ext: string;
}

/**
 * Renders the animated 9:16 vector video in real time onto an offscreen Canvas,
 * muxes the synchronized Web Audio master track (voice + optional transition SFX),
 * and returns a downloadable MP4 or WebM Blob.
 */
export async function renderAndRecordVideo(
  project: VideoProject,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const fps = project.fps || FPS;
  const { timings, totalFrames, totalSec } = computeTimings(project.scenes, fps);

  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo de exportación.');

  const logoImage = project.outroLogoDataUrl
    ? await loadFeatheredLogo(project.outroLogoDataUrl).catch(() => null)
    : null;

  // Build synchronized audio master buffer
  const audioCtx = getAudioContext();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  const master = await buildMasterAudioBuffer(project.scenes, {
    fps,
    includeSfx: options.includeSfx,
  });

  // Paint initial frame before recorder starts
  renderProjectFrame(ctx, project, 0, {
    width: options.width,
    height: options.height,
    logoImage,
  });

  const videoStream = canvas.captureStream(fps);
  const dest = audioCtx.createMediaStreamDestination();
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const { mimeType, ext } = pickSupportedMimeType();
  const recorder = new MediaRecorder(combinedStream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: options.width >= 1080 ? 5_500_000 : 3_200_000,
    audioBitsPerSecond: 160_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    recorder.onerror = () => {
      reject(new Error('Error grabando el video en el navegador.'));
    };
  });

  const source = audioCtx.createBufferSource();
  source.buffer = master.buffer;
  source.connect(dest);

  const safeSlug = project.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 42);
  const filename = `${safeSlug || 'video-corto'}.${ext}`;

  return await new Promise<VideoExportResult>((resolve, reject) => {
    let rafId = 0;
    let finished = false;
    const startTime = performance.now();

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      try {
        source.stop();
      } catch {
        // already stopped
      }
      source.disconnect();
      videoStream.getTracks().forEach((tr) => tr.stop());
    };

    const onAbort = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (recorder.state !== 'inactive') recorder.stop();
      reject(new DOMException('Exportación cancelada', 'AbortError'));
    };

    if (options.signal) {
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    recorder.start(120);
    source.start(0);

    const tick = () => {
      if (finished) return;
      const elapsedSec = (performance.now() - startTime) / 1000;
      const frame = Math.min(totalFrames - 1, Math.floor(elapsedSec * fps));

      renderProjectFrame(ctx, project, frame, {
        width: options.width,
        height: options.height,
        logoImage,
      });

      let sceneIndex = 0;
      for (let i = 0; i < timings.length; i++) {
        if (frame >= timings[i].startFrame) sceneIndex = i;
      }

      options.onProgress?.({
        frame: frame + 1,
        totalFrames,
        sceneIndex,
        percent: Math.min(100, Math.round((elapsedSec / totalSec) * 100)),
        elapsedSec,
      });

      if (elapsedSec >= totalSec + 0.08) {
        finished = true;
        cleanup();
        if (recorder.state !== 'inactive') recorder.stop();
        stopPromise
          .then((blob) =>
            resolve({
              blob,
              filename,
              mimeType: mimeType || 'video/webm',
              ext,
            })
          )
          .catch(reject);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
