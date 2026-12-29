import { NextRequest, NextResponse } from 'next/server';
import { audioAi } from '@/lib/gemini';
import { VoiceId } from '@/lib/types';

const ALLOWED_VOICES: VoiceId[] = [
  'Puck',
  'Kore',
  'Charon',
  'Fenrir',
  'Zephyr',
];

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
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const voice: VoiceId = ALLOWED_VOICES.includes(body?.voice)
      ? body.voice
      : 'Puck';
    const style =
      typeof body?.style === 'string' && body.style.trim()
        ? body.style.trim().slice(0, 220)
        : 'Narrador español curioso, dinámico y claro, para video corto divulgativo';

    if (!text) {
      return NextResponse.json(
        { error: 'El texto de narración está vacío.' },
        { status: 400 }
      );
    }

    if (text.length > 600) {
      return NextResponse.json(
        { error: 'El texto de la escena es demasiado largo (máximo 600 caracteres).' },
        { status: 400 }
      );
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'es-ES',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return NextResponse.json(
        { error: 'El modelo de voz no devolvió audio.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (error) {
    console.error('generate-voice error:', error);
    const message =
      error instanceof Error ? error.message : 'Error generando la narración de voz.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
