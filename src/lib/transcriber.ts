import { pipeline } from '@huggingface/transformers'

export const DEFAULT_MODEL_ID = 'Xenova/whisper-tiny.en'
export const MODEL_OPTIONS = [
  {
    id: 'Xenova/whisper-tiny.en',
    label: 'Small model (English)',
    detail: 'Fastest and lightest for phones',
  },
  {
    id: 'Xenova/whisper-base.en',
    label: 'Big model (English)',
    detail: 'Better accuracy with a larger download',
  },
  {
    id: 'Xenova/whisper-small.en',
    label: 'Medium model (English)',
    detail: 'Highest quality here, but heavier on mobile',
  },
] as const

type ProgressCallback = (progressEvent: Record<string, unknown>) => void

type WhisperChunk = {
  text?: string
  timestamp?: [number | null, number | null]
}

type WhisperOutput = {
  chunks?: WhisperChunk[]
  text?: string
}

type WhisperResponse = WhisperOutput | WhisperOutput[]

export type TranscriptionSegment = {
  start: number
  end: number
  text: string
}

export type TranscriptionResult = {
  text: string
  segments: TranscriptionSegment[]
}

type TranscriptionOptions = {
  modelId?: string
  onProgress?: ProgressCallback
}

type AutomaticSpeechRecognitionPipeline = ((
  audio: string,
  options: Record<string, unknown>,
) => Promise<WhisperResponse>) & {
  dispose?: () => Promise<void>
}

let cachedPipelinePromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null
let cachedModelId: string | null = null

async function disposeTranscriber(
  transcriberPromise: Promise<AutomaticSpeechRecognitionPipeline> | null,
) {
  if (!transcriberPromise) return

  try {
    const transcriber = await transcriberPromise
    await transcriber.dispose?.()
  } catch {
    // Ignore disposal cleanup for failed or already released pipelines.
  }
}

async function getTranscriber(
  modelId: string,
  onProgress?: ProgressCallback,
): Promise<AutomaticSpeechRecognitionPipeline> {
  if (cachedPipelinePromise && cachedModelId === modelId) {
    return cachedPipelinePromise
  }

  const previousPipelinePromise = cachedPipelinePromise
  const nextTranscriberPromise = pipeline('automatic-speech-recognition', modelId, {
    progress_callback: onProgress,
  }) as unknown as Promise<AutomaticSpeechRecognitionPipeline>

  const guardedTranscriberPromise = nextTranscriberPromise.catch((error: unknown) => {
    if (cachedPipelinePromise === guardedTranscriberPromise) {
      cachedPipelinePromise = null
      cachedModelId = null
    }

    throw error
  })

  cachedModelId = modelId
  cachedPipelinePromise = guardedTranscriberPromise

  if (previousPipelinePromise) {
    await disposeTranscriber(previousPipelinePromise)
  }

  return guardedTranscriberPromise
}

export async function preloadTranscriber(onProgress?: ProgressCallback) {
  await getTranscriber(DEFAULT_MODEL_ID, onProgress)
}

export async function preloadSelectedTranscriber(modelId: string, onProgress?: ProgressCallback) {
  await getTranscriber(modelId, onProgress)
}

export function resetTranscriber() {
  const previousPipelinePromise = cachedPipelinePromise
  cachedPipelinePromise = null
  cachedModelId = null

  void disposeTranscriber(previousPipelinePromise)
}

export async function transcribeAudio(
  file: File,
  options: TranscriptionOptions = {},
): Promise<TranscriptionResult> {
  const modelId = options.modelId ?? DEFAULT_MODEL_ID
  const transcriber = await getTranscriber(modelId, options.onProgress)
  const objectUrl = URL.createObjectURL(file)

  try {
    const output = await transcriber(objectUrl, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
    })
    const timestampedResult = normalizeTranscriptionOutput(output)

    if (timestampedResult.text || timestampedResult.segments.length) {
      return timestampedResult
    }

    const fallbackOutput = await transcriber(objectUrl, {
      chunk_length_s: 30,
      stride_length_s: 5,
    })
    const fallbackResult = normalizeTranscriptionOutput(fallbackOutput)

    return {
      text: fallbackResult.text,
      segments: timestampedResult.segments.length ? timestampedResult.segments : fallbackResult.segments,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function normalizeTranscriptionOutput(output: WhisperResponse): TranscriptionResult {
  const outputs = Array.isArray(output) ? output : [output]
  const rawSegments = outputs.flatMap((entry) =>
    (entry.chunks ?? []).map((chunk) => {
      const [start, end] = chunk.timestamp ?? [0, 0]
      return {
        start: start ?? 0,
        end: end ?? start ?? 0,
        text: chunk.text?.trim() ?? '',
      }
    }),
  )
  const segments = rawSegments.filter((segment) => segment.text.length > 0)
  const combinedText = outputs
    .map((entry) => entry.text?.trim() ?? '')
    .filter((text) => text.length > 0)
    .join(' ')
    .trim()
  const textFromSegments = segments.map((segment) => segment.text).join(' ').trim()

  return {
    text: combinedText || textFromSegments,
    segments,
  }
}
