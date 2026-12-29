export type EnvironmentType =
  | 'forest'
  | 'night_sky'
  | 'ocean'
  | 'space'
  | 'city'
  | 'lab'
  | 'desert'
  | 'body';

export type PropType =
  | 'tree'
  | 'planet'
  | 'brain'
  | 'heart'
  | 'atom'
  | 'cloud_server'
  | 'rocket'
  | 'whale'
  | 'robot'
  | 'human'
  | 'bulb'
  | 'book'
  | 'volcano'
  | 'cell'
  | 'sun'
  | 'moon'
  | 'battery'
  | 'mushroom'
  | 'mountain'
  | 'house'
  | 'dna'
  | 'microchip'
  | 'drop'
  | 'octopus'
  | 'clock'
  | 'magnet';

export type MoodType = 'happy' | 'wow' | 'sad' | 'focused' | 'none';

export type OverlayType =
  | 'none'
  | 'wifi'
  | 'messages'
  | 'bugs'
  | 'shields'
  | 'energy_up'
  | 'question_mark'
  | 'fireflies'
  | 'leaves'
  | 'lightning'
  | 'bubbles'
  | 'sparks'
  | 'snow'
  | 'arrows';

export type LayoutType =
  | 'hero_center'
  | 'duo_split'
  | 'duo_compare'
  | 'network_wide'
  | 'orbit_diagram';

export type CameraType =
  | 'zoom_out'
  | 'zoom_in'
  | 'pan_up'
  | 'pan_down'
  | 'gentle_drift';

export type VoiceId = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type ThemePresetId =
  | 'auto'
  | 'forest'
  | 'space'
  | 'ocean'
  | 'body'
  | 'city'
  | 'lab'
  | 'desert';

export interface ScenePalette {
  skyTop: string;
  skyBottom: string;
  groundTop: string;
  groundBottom: string;
  surfaceBand: string;
  accent: string;
  networkCore: string;
  networkGlow: string;
}

export interface SceneSpec {
  id: string;
  kind: 'content' | 'outro_brand' | 'outro_cta';
  text: string;
  /** Phonetic override passed to TTS if needed (like wood wide web -> gud guaid güeb) */
  ttsText?: string;
  environment: EnvironmentType;
  layout: LayoutType;
  primaryProp: PropType;
  secondaryProp?: PropType;
  primaryMood: MoodType;
  secondaryMood?: MoodType;
  showNetwork: boolean;
  networkColor: string;
  networkReverse?: boolean;
  networkDim?: boolean;
  overlay: OverlayType;
  camera: CameraType;
  palette?: Partial<ScenePalette>;
  /** Exact speech duration in seconds (from decoded WAV or estimated) */
  speechDuration: number;
  /** Total frame count at 30 FPS (speech + tail padding) */
  frames: number;
  /** Whether real TTS audio has been synthesized for this scene */
  hasAudio: boolean;
  /** In-memory base64 WAV audio (never stored directly inside localStorage JSON) */
  audioBase64?: string;
}

export interface VideoProject {
  id: string;
  title: string;
  topic: string;
  themePreset: ThemePresetId;
  voice: VoiceId;
  voiceStyle: string;
  fps: number;
  width: number;
  height: number;
  outroPrimaryColor: string;
  outroSecondaryColor: string;
  outroLogoDataUrl?: string | null;
  outroBrandText: string;
  outroCtaText: string;
  scenes: SceneSpec[];
  createdAt: number;
  updatedAt: number;
  isDefaultDemo?: boolean;
}

export interface SceneTiming {
  index: number;
  startFrame: number;
  endFrame: number;
  frames: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export type StudioView = 'studio' | 'scenes' | 'library';

export const FPS = 30;
export const BASE_WIDTH = 1080;
export const BASE_HEIGHT = 1920;
export const IRIS_TRANSITION_SEC = 0.45;
export const SCENE_TAIL_PAD_SEC = 0.65;
export const OUTRO_TAIL_PAD_SEC = 3.2;
export const LEAD_IN_PAD_SEC = 0.15;

export function computeTimings(scenes: SceneSpec[], fps = FPS): {
  timings: SceneTiming[];
  totalFrames: number;
  totalSec: number;
} {
  let cursor = 0;
  const timings: SceneTiming[] = scenes.map((scene, index) => {
    const frames = Math.max(15, Math.round(scene.frames));
    const startFrame = cursor;
    const endFrame = cursor + frames;
    cursor = endFrame;
    return {
      index,
      startFrame,
      endFrame,
      frames,
      startSec: startFrame / fps,
      endSec: endFrame / fps,
      durationSec: frames / fps,
    };
  });
  return {
    timings,
    totalFrames: cursor,
    totalSec: cursor / fps,
  };
}

export function estimateSpeechSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  // Spanish conversational narration ~2.55 words/sec + brief breath
  return Math.max(1.1, Math.min(8.5, words / 2.55 + 0.35));
}

export function computeFramesForScene(
  speechSec: number,
  kind: SceneSpec['kind'],
  fps = FPS
): number {
  const pad = kind === 'outro_cta' ? OUTRO_TAIL_PAD_SEC : SCENE_TAIL_PAD_SEC;
  return Math.max(Math.round(fps * 2.2), Math.ceil((speechSec + pad) * fps));
}
