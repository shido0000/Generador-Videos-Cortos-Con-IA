import { NextRequest, NextResponse } from 'next/server';
import { ai } from '@/lib/gemini';
import {
  CameraType,
  EnvironmentType,
  FPS,
  LayoutType,
  MoodType,
  OverlayType,
  PropType,
  SceneSpec,
  ThemePresetId,
  computeFramesForScene,
  estimateSpeechSeconds,
} from '@/lib/types';

const ENVIRONMENTS: EnvironmentType[] = [
  'forest',
  'night_sky',
  'ocean',
  'space',
  'city',
  'lab',
  'desert',
  'body',
];

const LAYOUTS: LayoutType[] = [
  'hero_center',
  'duo_split',
  'duo_compare',
  'network_wide',
  'orbit_diagram',
];

const PROPS: PropType[] = [
  'tree',
  'planet',
  'brain',
  'heart',
  'atom',
  'cloud_server',
  'rocket',
  'whale',
  'robot',
  'human',
  'bulb',
  'book',
  'volcano',
  'cell',
  'sun',
  'moon',
  'battery',
  'mushroom',
  'mountain',
  'house',
  'dna',
  'microchip',
  'drop',
  'octopus',
  'clock',
  'magnet',
];

const MOODS: MoodType[] = ['happy', 'wow', 'sad', 'focused', 'none'];

const OVERLAYS: OverlayType[] = [
  'none',
  'wifi',
  'messages',
  'bugs',
  'shields',
  'energy_up',
  'question_mark',
  'fireflies',
  'leaves',
  'lightning',
  'bubbles',
  'sparks',
  'snow',
  'arrows',
];

const CAMERAS: CameraType[] = [
  'zoom_out',
  'zoom_in',
  'pan_up',
  'pan_down',
  'gentle_drift',
];

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Título corto y llamativo en español (máximo 6 palabras).',
    },
    outroBrandText: {
      type: 'string',
      description:
        'Frase breve de 2 líneas para el logo final (ej. "Datos\\nCuriosos" o "Ciencia en\\n1 Minuto").',
    },
    scenes: {
      type: 'array',
      description:
        'Lista ordenada de escenas de contenido (entre 6 y 8 escenas, SIN incluir las escenas finales de cierre/suscríbete).',
      items: {
        type: 'object',
        properties: {
          text: {
            type: 'string',
            description:
              'Frase corta de narración en español (8 a 18 palabras), natural, directa, con ritmo de video corto vertical.',
          },
          ttsText: {
            type: 'string',
            description:
              'Opcional. Si la frase tiene anglicismos difíciles de pronunciar en español, escribe su pronunciación fonética. Si no, déjalo igual a text.',
          },
          environment: { type: 'string', enum: ENVIRONMENTS },
          layout: { type: 'string', enum: LAYOUTS },
          primaryProp: { type: 'string', enum: PROPS },
          secondaryProp: { type: 'string', enum: PROPS },
          primaryMood: { type: 'string', enum: MOODS },
          secondaryMood: { type: 'string', enum: MOODS },
          showNetwork: {
            type: 'boolean',
            description:
              'True si la escena debe mostrar conexiones/cables/raíces/sinapsis brillantes bajo o entre los personajes.',
          },
          networkColor: {
            type: 'string',
            description: 'Color hexadecimal #RRGGBB brillante acorde al tono emocional de la escena (ej. #7DFFF0, #5EC8FF, #FF4040, #FFD84A, #9AAAB5, #FFE27A).',
          },
          networkReverse: { type: 'boolean' },
          networkDim: { type: 'boolean' },
          overlay: { type: 'string', enum: OVERLAYS },
          camera: { type: 'string', enum: CAMERAS },
        },
        required: [
          'text',
          'environment',
          'layout',
          'primaryProp',
          'primaryMood',
          'showNetwork',
          'networkColor',
          'overlay',
          'camera',
        ],
      },
    },
  },
  required: ['title', 'scenes'],
};

function sanitizeHex(hex: unknown, fallback = '#7DFFF0'): string {
  if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim().toUpperCase();
  }
  return fallback;
}

function clampEnum<T extends string>(
  val: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return allowed.includes(val as T) ? (val as T) : fallback;
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'Falta configurar GEMINI_API_KEY en el panel de Secrets del proyecto.',
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const topic = typeof body?.topic === 'string' ? body.topic.trim() : '';
    const sceneCount = Math.max(
      4,
      Math.min(10, Number(body?.sceneCount) || 8)
    );
    const themePreset: ThemePresetId =
      typeof body?.themePreset === 'string'
        ? (body.themePreset as ThemePresetId)
        : 'auto';
    const includeOutro = body?.includeOutro !== false;
    const outroLine =
      typeof body?.outroLine === 'string' && body.outroLine.trim()
        ? body.outroLine.trim().slice(0, 100)
        : 'Cosas que no sabías… y no necesitabas saber.';
    const ctaLine =
      typeof body?.ctaLine === 'string' && body.ctaLine.trim()
        ? body.ctaLine.trim().slice(0, 40)
        : '¡Suscríbete!';

    if (topic.length < 3) {
      return NextResponse.json(
        { error: 'Escribe un tema o idea de al menos 3 caracteres.' },
        { status: 400 }
      );
    }

    const themeInstruction =
      themePreset !== 'auto'
        ? `Usa preferentemente el escenario "${themePreset}" en las escenas para mantener cohesión visual (puedes variar ligeramente en alguna escena de contraste si ayuda a contar la historia).`
        : 'Elige el escenario (environment) que mejor represente visualmente el tema y mantenlo coherente a lo largo del video.';

    const systemInstruction = `Eres guionista y director de animación de videos cortos verticales (9:16, estilo divulgación ágil y divertida tipo cartoon vector plano).
Tu misión es escribir un guion de exactamente ${sceneCount} escenas de contenido sobre el tema que pida el usuario, en español natural, directo y con rigor científico/informativo (si algo es una hipótesis o mito, inclúyelo con honestidad).

Estructura narrativa ideal:
- Escena 1: Gancho irresistible en forma de pregunta o dato sorprendente ("¿Sabías que...?"). Layout hero_center, cámara zoom_out, mood wow.
- Escenas intermedias: Explicación visual clara en pasos cortos (1 sola idea por escena). Alterna entre duo_split, duo_compare, orbit_diagram, hero_center y network_wide. Varía overlays y colores de red según la emoción (turquesa = conexión, azul = comunicación, rojo = peligro/ataque, dorado = energía/aporte, gris apagado = duda/matiz).
- Penúltima o última escena de contenido: Cierre poético, asombroso o resumen memorable.

${themeInstruction}
Evita comillas excesivas, emojis y asteriscos en "text". Cada frase debe tener entre 8 y 18 palabras para leerse fluida en voz alta.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Crea el guion animado completo para un video corto sobre: "${topic}"`,
      system_instruction: systemInstruction,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return NextResponse.json(
        { error: 'No se pudo obtener el guion del modelo. Inténtalo de nuevo.' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(raw) as {
      title?: string;
      outroBrandText?: string;
      scenes?: Array<Record<string, unknown>>;
    };

    const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
    if (rawScenes.length === 0) {
      return NextResponse.json(
        { error: 'El guion generado no contiene escenas válidas.' },
        { status: 502 }
      );
    }

    const now = Date.now();
    const fallbackEnv: EnvironmentType =
      themePreset !== 'auto' ? (themePreset as EnvironmentType) : 'forest';

    const contentScenes: SceneSpec[] = rawScenes
      .slice(0, 10)
      .map((s, index) => {
        const text =
          typeof s.text === 'string' && s.text.trim()
            ? s.text.trim()
            : `Escena ${index + 1}`;
        const speechSec = estimateSpeechSeconds(text);
        const primaryProp = clampEnum(s.primaryProp, PROPS, 'bulb');
        return {
          id: `scene-${now}-${index}`,
          kind: 'content',
          text,
          ttsText:
            typeof s.ttsText === 'string' && s.ttsText.trim()
              ? s.ttsText.trim()
              : undefined,
          environment: clampEnum(s.environment, ENVIRONMENTS, fallbackEnv),
          layout: clampEnum(s.layout, LAYOUTS, 'hero_center'),
          primaryProp,
          secondaryProp: s.secondaryProp
            ? clampEnum(s.secondaryProp, PROPS, primaryProp)
            : primaryProp,
          primaryMood: clampEnum(s.primaryMood, MOODS, 'happy'),
          secondaryMood: s.secondaryMood
            ? clampEnum(s.secondaryMood, MOODS, 'happy')
            : 'happy',
          showNetwork: Boolean(s.showNetwork),
          networkColor: sanitizeHex(s.networkColor, '#7DFFF0'),
          networkReverse: Boolean(s.networkReverse),
          networkDim: Boolean(s.networkDim),
          overlay: clampEnum(s.overlay, OVERLAYS, 'none'),
          camera: clampEnum(s.camera, CAMERAS, 'zoom_in'),
          speechDuration: speechSec,
          frames: computeFramesForScene(speechSec, 'content', FPS),
          hasAudio: false,
        };
      });

    if (includeOutro) {
      const brandSpeech = estimateSpeechSeconds(outroLine);
      const ctaSpeech = estimateSpeechSeconds(ctaLine);
      const lastEnv = contentScenes[contentScenes.length - 1]?.environment || fallbackEnv;
      const lastProp = contentScenes[0]?.primaryProp || 'bulb';

      contentScenes.push({
        id: `scene-${now}-outro-brand`,
        kind: 'outro_brand',
        text: outroLine,
        environment: lastEnv,
        layout: 'hero_center',
        primaryProp: lastProp,
        primaryMood: 'happy',
        showNetwork: false,
        networkColor: '#FFE27A',
        overlay: 'none',
        camera: 'gentle_drift',
        speechDuration: brandSpeech,
        frames: computeFramesForScene(brandSpeech, 'outro_brand', FPS),
        hasAudio: false,
      });

      contentScenes.push({
        id: `scene-${now}-outro-cta`,
        kind: 'outro_cta',
        text: ctaLine,
        environment: lastEnv,
        layout: 'hero_center',
        primaryProp: lastProp,
        primaryMood: 'happy',
        showNetwork: false,
        networkColor: '#FFE27A',
        overlay: 'none',
        camera: 'gentle_drift',
        speechDuration: ctaSpeech,
        frames: computeFramesForScene(ctaSpeech, 'outro_cta', FPS),
        hasAudio: false,
      });
    }

    return NextResponse.json({
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : topic.slice(0, 48),
      outroBrandText:
        typeof parsed.outroBrandText === 'string' && parsed.outroBrandText.trim()
          ? parsed.outroBrandText.trim()
          : 'Datos\nCuriosos',
      scenes: contentScenes,
    });
  } catch (error) {
    console.error('generate-script error:', error);
    const message =
      error instanceof Error ? error.message : 'Error generando el guion.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
