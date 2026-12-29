import {
  CameraType,
  EnvironmentType,
  FPS,
  LayoutType,
  MoodType,
  OverlayType,
  PropType,
  ScenePalette,
  ThemePresetId,
  VideoProject,
  VoiceId,
  computeFramesForScene,
  estimateSpeechSeconds,
} from './types';

export const ENVIRONMENT_PALETTES: Record<EnvironmentType, ScenePalette> = {
  forest: {
    skyTop: '#4FB3EE',
    skyBottom: '#FFE9C2',
    groundTop: '#7A4E34',
    groundBottom: '#2E1C18',
    surfaceBand: '#6FBE44',
    accent: '#1E6FE8',
    networkCore: '#8CFFF0',
    networkGlow: '#3CE8D0',
  },
  night_sky: {
    skyTop: '#161B4A',
    skyBottom: '#433878',
    groundTop: '#242C4F',
    groundBottom: '#10142B',
    surfaceBand: '#3B5E6F',
    accent: '#FFE27A',
    networkCore: '#FFEFA8',
    networkGlow: '#9C7BFF',
  },
  ocean: {
    skyTop: '#64C8F2',
    skyBottom: '#CBEFFF',
    groundTop: '#0E5D82',
    groundBottom: '#06263D',
    surfaceBand: '#1EA6D9',
    accent: '#FFE066',
    networkCore: '#9DF7FF',
    networkGlow: '#20D8E8',
  },
  space: {
    skyTop: '#0A0D2E',
    skyBottom: '#21195C',
    groundTop: '#1B1D3B',
    groundBottom: '#0B0C1D',
    surfaceBand: '#463F7A',
    accent: '#5EC8FF',
    networkCore: '#9DE4FF',
    networkGlow: '#7B3CFF',
  },
  city: {
    skyTop: '#63B8F2',
    skyBottom: '#FCE7CA',
    groundTop: '#475063',
    groundBottom: '#1F2430',
    surfaceBand: '#7C879C',
    accent: '#F59E0B',
    networkCore: '#FFE79A',
    networkGlow: '#38BDF8',
  },
  lab: {
    skyTop: '#E8F2FC',
    skyBottom: '#CFE5FA',
    groundTop: '#2E3B52',
    groundBottom: '#1A2233',
    surfaceBand: '#5E7294',
    accent: '#2E86F0',
    networkCore: '#8CFFF0',
    networkGlow: '#2E86F0',
  },
  desert: {
    skyTop: '#F7A960',
    skyBottom: '#FFF0C2',
    groundTop: '#B86A36',
    groundBottom: '#4E2918',
    surfaceBand: '#E59F52',
    accent: '#E8483C',
    networkCore: '#FFE79A',
    networkGlow: '#FF9A3C',
  },
  body: {
    skyTop: '#FFD6DA',
    skyBottom: '#FFEFEF',
    groundTop: '#9E3148',
    groundBottom: '#4A1525',
    surfaceBand: '#D4576E',
    accent: '#E8483C',
    networkCore: '#FFD1DC',
    networkGlow: '#FF5D7A',
  },
};

export const VOICE_OPTIONS: Array<{
  id: VoiceId;
  name: string;
  description: string;
  defaultStyle: string;
}> = [
  {
    id: 'Puck',
    name: 'Puck',
    description: 'Ágil y curioso, ideal para datos rápidos',
    defaultStyle:
      'Narrador español curioso, dinámico y expresivo, ritmo ágil para video corto divulgativo',
  },
  {
    id: 'Kore',
    name: 'Kore',
    description: 'Clara y cercana, tono editorial',
    defaultStyle:
      'Narradora española cálida, clara y entusiasta, con buena entonación en preguntas y giros',
  },
  {
    id: 'Charon',
    name: 'Charon',
    description: 'Grave y pausada, aire documental',
    defaultStyle:
      'Narrador español sereno y envolvente, estilo documental breve de ciencia y misterios',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    description: 'Enérgica y directa, estilo gancho viral',
    defaultStyle:
      'Narrador español con energía, tono conversacional y pausas claras para video vertical',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    description: 'Suave y ligera, tono amigable',
    defaultStyle:
      'Narradora española amigable y natural, ritmo claro y fácil de seguir',
  },
];

export const THEME_OPTIONS: Array<{
  id: ThemePresetId;
  label: string;
  swatch: string;
}> = [
  { id: 'auto', label: 'Automático', swatch: '#3704B2' },
  { id: 'forest', label: 'Bosque', swatch: '#52B560' },
  { id: 'space', label: 'Espacio', swatch: '#2B2273' },
  { id: 'ocean', label: 'Océano', swatch: '#1EA6D9' },
  { id: 'body', label: 'Cuerpo y ciencia', swatch: '#D4576E' },
  { id: 'city', label: 'Ciudad y tecnología', swatch: '#4F5D75' },
  { id: 'lab', label: 'Laboratorio', swatch: '#2E86F0' },
  { id: 'desert', label: 'Historia y desierto', swatch: '#D97B38' },
];

export const ENVIRONMENT_OPTIONS: Array<{ id: EnvironmentType; label: string }> = [
  { id: 'forest', label: 'Bosque y subsuelo' },
  { id: 'night_sky', label: 'Cielo nocturno' },
  { id: 'ocean', label: 'Océano profundo' },
  { id: 'space', label: 'Espacio exterior' },
  { id: 'city', label: 'Ciudad y túneles' },
  { id: 'lab', label: 'Laboratorio' },
  { id: 'desert', label: 'Desierto y dunas' },
  { id: 'body', label: 'Interior celular' },
];

export const LAYOUT_OPTIONS: Array<{ id: LayoutType; label: string }> = [
  { id: 'hero_center', label: 'Protagonista central' },
  { id: 'duo_split', label: 'Dúo conectado' },
  { id: 'duo_compare', label: 'Grande y pequeño' },
  { id: 'network_wide', label: 'Red panorámica (4)' },
  { id: 'orbit_diagram', label: 'Diagrama central' },
];

export const PROP_OPTIONS: Array<{ id: PropType; label: string }> = [
  { id: 'tree', label: 'Árbol' },
  { id: 'mushroom', label: 'Hongo' },
  { id: 'planet', label: 'Planeta' },
  { id: 'sun', label: 'Sol' },
  { id: 'moon', label: 'Luna' },
  { id: 'rocket', label: 'Cohete' },
  { id: 'brain', label: 'Cerebro' },
  { id: 'heart', label: 'Corazón' },
  { id: 'cell', label: 'Célula' },
  { id: 'dna', label: 'ADN' },
  { id: 'atom', label: 'Átomo' },
  { id: 'microchip', label: 'Microchip' },
  { id: 'cloud_server', label: 'Nube digital' },
  { id: 'robot', label: 'Robot' },
  { id: 'battery', label: 'Batería' },
  { id: 'magnet', label: 'Imán' },
  { id: 'bulb', label: 'Bombilla' },
  { id: 'whale', label: 'Ballena' },
  { id: 'octopus', label: 'Pulpo' },
  { id: 'drop', label: 'Gota' },
  { id: 'volcano', label: 'Volcán' },
  { id: 'mountain', label: 'Montaña' },
  { id: 'house', label: 'Casa' },
  { id: 'book', label: 'Libro' },
  { id: 'clock', label: 'Reloj' },
  { id: 'human', label: 'Persona' },
];

export const MOOD_OPTIONS: Array<{ id: MoodType; label: string }> = [
  { id: 'happy', label: 'Feliz' },
  { id: 'wow', label: 'Sorpresa' },
  { id: 'sad', label: 'Preocupado' },
  { id: 'focused', label: 'Atento' },
  { id: 'none', label: 'Sin rostro' },
];

export const OVERLAY_OPTIONS: Array<{ id: OverlayType; label: string }> = [
  { id: 'none', label: 'Ninguno' },
  { id: 'wifi', label: 'Señal WiFi' },
  { id: 'messages', label: 'Mensajes volando' },
  { id: 'bugs', label: 'Insectos atacando' },
  { id: 'shields', label: 'Escudos de defensa' },
  { id: 'energy_up', label: 'Energía subiendo' },
  { id: 'question_mark', label: 'Signo de pregunta' },
  { id: 'fireflies', label: 'Luciérnagas' },
  { id: 'leaves', label: 'Hojas cayendo' },
  { id: 'lightning', label: 'Rayos / alerta' },
  { id: 'bubbles', label: 'Burbujas' },
  { id: 'sparks', label: 'Chispas' },
  { id: 'snow', label: 'Nieve' },
  { id: 'arrows', label: 'Flechas de flujo' },
];

export const CAMERA_OPTIONS: Array<{ id: CameraType; label: string }> = [
  { id: 'zoom_out', label: 'Alejar (Zoom out)' },
  { id: 'zoom_in', label: 'Acercar (Zoom in)' },
  { id: 'pan_down', label: 'Bajar cámara' },
  { id: 'pan_up', label: 'Subir cámara' },
  { id: 'gentle_drift', label: 'Deriva suave' },
];

export const NETWORK_SWATCHES = [
  { hex: '#7DFFF0', label: 'Turquesa' },
  { hex: '#5EC8FF', label: 'Cielo' },
  { hex: '#FF4040', label: 'Alerta' },
  { hex: '#FFD84A', label: 'Energía' },
  { hex: '#9AAAB5', label: 'Gris duda' },
  { hex: '#FFE27A', label: 'Dorado' },
  { hex: '#C084FC', label: 'Violeta' },
];

export const TOPIC_SUGGESTIONS: string[] = [
  '¿Por qué los pulpos tienen tres corazones y sangre azul?',
  '¿Cómo se forma un rayo en una tormenta?',
  '¿Por qué el cielo se ve azul y el atardecer rojo?',
  '¿Qué pasa en tu cerebro mientras duermes y sueñas?',
  '¿Cómo viajan los mensajes por internet bajo el mar?',
  '¿De verdad los gatos siempre caen de pie?',
];

export function createDefaultDemoProject(): VideoProject {
  const now = Date.now();
  const rawScenes: Array<{
    text: string;
    ttsText?: string;
    kind: 'content' | 'outro_brand' | 'outro_cta';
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
    speechDuration: number;
  }> = [
    {
      text: '¿Sabías que los árboles tienen internet?',
      kind: 'content',
      layout: 'hero_center',
      primaryProp: 'tree',
      primaryMood: 'wow',
      showNetwork: false,
      networkColor: '#7DFFF0',
      overlay: 'wifi',
      camera: 'zoom_out',
      speechDuration: 2.35,
    },
    {
      text: 'Bajo el suelo hay redes de hongos que pueden conectar las raíces de varios árboles.',
      kind: 'content',
      layout: 'duo_split',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'happy',
      secondaryMood: 'happy',
      showNetwork: true,
      networkColor: '#7DFFF0',
      overlay: 'none',
      camera: 'pan_down',
      speechDuration: 4.35,
    },
    {
      text: 'La llaman la wood wide web. Y dicen que funciona como internet: los árboles se mandan mensajes.',
      ttsText:
        'La llaman la gud guaid güeb. Y dicen que funciona como internet: los árboles se mandan mensajes.',
      kind: 'content',
      layout: 'duo_split',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'happy',
      secondaryMood: 'happy',
      showNetwork: true,
      networkColor: '#5EC8FF',
      overlay: 'messages',
      camera: 'zoom_in',
      speechDuration: 5.0,
    },
    {
      text: 'Según esa idea, cuando los insectos atacan a un árbol, este envía una señal de alerta.',
      kind: 'content',
      layout: 'duo_split',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'sad',
      secondaryMood: 'wow',
      showNetwork: true,
      networkColor: '#FF4040',
      overlay: 'bugs',
      camera: 'zoom_in',
      speechDuration: 4.75,
    },
    {
      text: 'Y sus vecinos preparan defensas antes de que los bichos lleguen.',
      kind: 'content',
      layout: 'duo_split',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'happy',
      secondaryMood: 'happy',
      showNetwork: false,
      networkColor: '#7DFFF0',
      overlay: 'shields',
      camera: 'zoom_in',
      speechDuration: 3.45,
    },
    {
      text: 'También se dice que los árboles grandes alimentan a los más jóvenes.',
      kind: 'content',
      layout: 'duo_compare',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'happy',
      secondaryMood: 'happy',
      showNetwork: true,
      networkColor: '#FFD84A',
      networkReverse: true,
      overlay: 'energy_up',
      camera: 'zoom_in',
      speechDuration: 3.7,
    },
    {
      text: 'Pero ojo: en bosques reales, los científicos todavía no han podido demostrar todo eso.',
      kind: 'content',
      layout: 'duo_split',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'sad',
      secondaryMood: 'sad',
      showNetwork: true,
      networkColor: '#9AAAB5',
      networkDim: true,
      overlay: 'question_mark',
      camera: 'zoom_in',
      speechDuration: 4.5,
    },
    {
      text: 'Aun así, bajo tus pies hay un mundo entero. Como una ciudad invisible.',
      kind: 'content',
      layout: 'network_wide',
      primaryProp: 'tree',
      secondaryProp: 'tree',
      primaryMood: 'happy',
      secondaryMood: 'happy',
      showNetwork: true,
      networkColor: '#FFE27A',
      overlay: 'fireflies',
      camera: 'zoom_out',
      speechDuration: 3.9,
    },
    {
      text: 'Cosas que no sabías… y no necesitabas saber.',
      kind: 'outro_brand',
      layout: 'hero_center',
      primaryProp: 'tree',
      primaryMood: 'happy',
      showNetwork: false,
      networkColor: '#FFE27A',
      overlay: 'none',
      camera: 'gentle_drift',
      speechDuration: 2.65,
    },
    {
      text: '¡Suscríbete!',
      kind: 'outro_cta',
      layout: 'hero_center',
      primaryProp: 'tree',
      primaryMood: 'happy',
      showNetwork: false,
      networkColor: '#FFE27A',
      overlay: 'none',
      camera: 'gentle_drift',
      speechDuration: 1.05,
    },
  ];

  return {
    id: 'demo-wood-wide-web',
    title: '¿Los árboles tienen internet?',
    topic: '¿Sabías que los árboles tienen internet? La red subterránea de hongos (Wood Wide Web)',
    themePreset: 'forest',
    voice: 'Puck',
    voiceStyle: VOICE_OPTIONS[0].defaultStyle,
    fps: FPS,
    width: 1080,
    height: 1920,
    outroPrimaryColor: '#3704B2',
    outroSecondaryColor: '#3A06B6',
    outroLogoDataUrl: null,
    outroBrandText: 'Cosas que\nno sabías',
    outroCtaText: '¡Suscríbete!',
    isDefaultDemo: true,
    createdAt: now,
    updatedAt: now,
    scenes: rawScenes.map((s, idx) => ({
      id: `scene-demo-${idx + 1}`,
      kind: s.kind,
      text: s.text,
      ttsText: s.ttsText,
      environment: 'forest',
      layout: s.layout,
      primaryProp: s.primaryProp,
      secondaryProp: s.secondaryProp,
      primaryMood: s.primaryMood,
      secondaryMood: s.secondaryMood,
      showNetwork: s.showNetwork,
      networkColor: s.networkColor,
      networkReverse: s.networkReverse,
      networkDim: s.networkDim,
      overlay: s.overlay,
      camera: s.camera,
      speechDuration: s.speechDuration ?? estimateSpeechSeconds(s.text),
      frames: computeFramesForScene(s.speechDuration, s.kind, FPS),
      hasAudio: false,
    })),
  };
}
