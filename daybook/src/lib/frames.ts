// A photo is shrunk on the phone before it leaves. A video never leaves:
// four moments are taken from it and sent as photos of one room.
// Either way it is redrawn and stripped, so no location or camera details go with it.

import { stripMetadata } from "./metadata";

const MAX_EDGE = 1280;
const MAX_VIDEO_SECONDS = 120;

/** Repainting the pixels on a canvas is what leaves the camera's location behind. */
export async function shrinkPhoto(file: File, edge = MAX_EDGE): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't a photo.");
  const bitmap = await createImageBitmap(file);
  try {
    return paint(
      bitmap.width,
      bitmap.height,
      (context, width, height) => {
        context.drawImage(bitmap, 0, 0, width, height);
      },
      edge,
    );
  } finally {
    bitmap.close();
  }
}

export async function framesFromVideo(file: File): Promise<string[]> {
  if (!file.type.startsWith("video/")) throw new Error("That file isn't a video.");
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await waitFor(video, "loadedmetadata");
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("That video didn't open.");
    if (duration > MAX_VIDEO_SECONDS) {
      throw new Error("Use a video under two minutes. Four moments from it are enough.");
    }
    const moments = [0.15, 0.4, 0.65, 0.9].map((part) => Math.min(Math.max(duration - 0.05, 0), duration * part));
    const frames: string[] = [];
    for (const moment of moments) {
      await seekTo(video, moment);
      if (video.videoWidth < 2 || video.videoHeight < 2) continue;
      frames.push(
        paint(video.videoWidth, video.videoHeight, (context, width, height) => {
          context.drawImage(video, 0, 0, width, height);
        }),
      );
    }
    if (frames.length === 0) throw new Error("That video didn't open.");
    return frames;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function paint(
  sourceWidth: number,
  sourceHeight: number,
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void,
  edge = MAX_EDGE,
): string {
  const scale = Math.min(1, edge / Math.max(sourceWidth, sourceHeight, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This picture didn't load.");
  draw(context, canvas.width, canvas.height);
  return stripMetadata(canvas.toDataURL("image/jpeg", 0.82));
}

function waitFor(video: HTMLVideoElement, event: "loadedmetadata"): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error("That video didn't open."));
    };
    const cleanup = () => {
      video.removeEventListener(event, done);
      video.removeEventListener("error", fail);
    };
    video.addEventListener(event, done);
    video.addEventListener("error", fail);
  });
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  if (Math.abs(video.currentTime - time) < 0.05 && video.readyState >= 2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error("That video didn't open."));
    };
    const cleanup = () => {
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", fail);
    };
    video.addEventListener("seeked", done);
    video.addEventListener("error", fail);
    video.currentTime = time;
  });
}
