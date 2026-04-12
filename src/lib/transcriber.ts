import { pipeline } from '@huggingface/transformers'

export const DEFAULT_MODEL_ID = 'Xenova/whisper-tiny.en'
export const MODEL_OPTIONS = [
  {
    id: 'Xenova/whisper-tiny.en',
    label: 'Tiny English',
    detail: 'Fastest and lightest for phones',
  },
  {
    id: 'Xenova/whisper-base.en',
    label: 'Base English',
    detail: 'Better accuracy with a larger download',
  },
  {
    id: 'Xenova/whisper-small.en',
    label: 'Small English',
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

type AutomaticSpeechRecognitionPipeline = (
  audio: string,
  options: Record<string, unknown>,
) => Promise<WhisperOutput>

let cachedPipelinePromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null
let cachedModelId = DEFAULT_MODEL_ID

async function getTranscriber(
  modelId: string,
  onProgress?: ProgressCallback,
): Promise<AutomaticSpeechRecognitionPipeline> {
  if (!cachedPipelinePromise || cachedModelId !== modelId) {
    cachedModelId = modelId
    const transcriberPromise = pipeline('automatic-speech-recognition', modelId, {
      progress_callback: onProgress,
    })

    cachedPipelinePromise =
      transcriberPromise as unknown as Promise<AutomaticSpeechRecognitionPipeline>
  }

  return cachedPipelinePromise
}

export async function preloadTranscriber(onProgress?: ProgressCallback) {
  await getTranscriber(DEFAULT_MODEL_ID, onProgress)
}

export async function preloadSelectedTranscriber(
  modelId: string,
  onProgress?: ProgressCallback,
) {
  await getTranscriber(modelId, onProgress)
}

export function resetTranscriber() {
  cachedPipelinePromise = null
  cachedModelId = DEFAULT_MODEL_ID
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

    return {
      text: output.text?.trim() ?? '',
      segments: (output.chunks ?? [])
        .map((chunk) => {
          const [start, end] = chunk.timestamp ?? [0, 0]
          return {
            start: start ?? 0,
            end: end ?? start ?? 0,
            text: chunk.text?.trim() ?? '',
          }
        })
        .filter((segment) => segment.text.length > 0),
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
