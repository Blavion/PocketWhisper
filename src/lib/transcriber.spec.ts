import { beforeEach, describe, expect, it, vi } from 'vitest'

type MockTranscriber = ReturnType<typeof vi.fn> & {
  dispose: ReturnType<typeof vi.fn>
}

const { pipelineMock } = vi.hoisted(() => ({
  pipelineMock: vi.fn(),
}))

vi.mock('@huggingface/transformers', () => ({
  pipeline: pipelineMock,
}))

import {
  resetTranscriber,
  transcribeAudio,
} from '@/lib/transcriber'

function createMockPipeline(text: string) {
  const transcriber = vi.fn().mockResolvedValue({
    text,
    chunks: [{ text, timestamp: [0, 1] }],
  }) as MockTranscriber

  transcriber.dispose = vi.fn().mockResolvedValue(undefined)

  return transcriber
}

function createCustomPipeline(result: unknown) {
  const transcriber = vi.fn().mockResolvedValue(result) as MockTranscriber
  transcriber.dispose = vi.fn().mockResolvedValue(undefined)
  return transcriber
}

describe('transcriber cache', () => {
  beforeEach(() => {
    pipelineMock.mockReset()
    resetTranscriber()

    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn().mockReturnValue('blob:mock-audio'),
        revokeObjectURL: vi.fn(),
      }),
    )
  })

  it('disposes the previous pipeline when switching models', async () => {
    const tinyPipeline = createMockPipeline('tiny transcript')
    const basePipeline = createMockPipeline('base transcript')

    pipelineMock
      .mockResolvedValueOnce(tinyPipeline)
      .mockResolvedValueOnce(basePipeline)

    const file = new File(['audio'], 'meeting.wav', { type: 'audio/wav' })

    await transcribeAudio(file, { modelId: 'Xenova/whisper-tiny.en' })
    await transcribeAudio(file, { modelId: 'Xenova/whisper-base.en' })

    expect(tinyPipeline.dispose).toHaveBeenCalledTimes(1)
    expect(basePipeline.dispose).not.toHaveBeenCalled()
  })

  it('retries loading a model after an earlier load failure', async () => {
    const file = new File(['audio'], 'meeting.wav', { type: 'audio/wav' })
    const loadError = new Error('download failed')
    const recoveredPipeline = createMockPipeline('recovered transcript')

    pipelineMock.mockRejectedValueOnce(loadError).mockResolvedValueOnce(recoveredPipeline)

    await expect(transcribeAudio(file, { modelId: 'Xenova/whisper-small.en' })).rejects.toThrow(
      'download failed',
    )

    await expect(
      transcribeAudio(file, { modelId: 'Xenova/whisper-small.en' }),
    ).resolves.toMatchObject({
      text: 'recovered transcript',
    })

    expect(pipelineMock).toHaveBeenCalledTimes(2)
  })

  it('builds transcript text from chunks when the top-level text is empty', async () => {
    const file = new File(['audio'], 'meeting.wav', { type: 'audio/wav' })
    const chunkOnlyPipeline = createCustomPipeline({
      text: '',
      chunks: [
        { text: 'Hello there', timestamp: [0, 1.5] },
        { text: 'general Kenobi', timestamp: [1.5, 3] },
      ],
    })

    pipelineMock.mockResolvedValueOnce(chunkOnlyPipeline)

    await expect(transcribeAudio(file, { modelId: 'Xenova/whisper-small.en' })).resolves.toEqual({
      text: 'Hello there general Kenobi',
      segments: [
        { start: 0, end: 1.5, text: 'Hello there' },
        { start: 1.5, end: 3, text: 'general Kenobi' },
      ],
    })
  })

  it('retries without timestamps when the timestamped response is empty', async () => {
    const file = new File(['audio'], 'meeting.wav', { type: 'audio/wav' })
    const fallbackPipeline = createCustomPipeline(undefined)

    fallbackPipeline
      .mockResolvedValueOnce({
        text: '',
        chunks: [],
      })
      .mockResolvedValueOnce({
        text: 'Recovered without timestamps',
      })

    pipelineMock.mockResolvedValueOnce(fallbackPipeline)

    await expect(transcribeAudio(file, { modelId: 'Xenova/whisper-small.en' })).resolves.toEqual({
      text: 'Recovered without timestamps',
      segments: [],
    })

    expect(fallbackPipeline).toHaveBeenNthCalledWith(
      1,
      'blob:mock-audio',
      expect.objectContaining({
        return_timestamps: true,
      }),
    )
    expect(fallbackPipeline).toHaveBeenNthCalledWith(
      2,
      'blob:mock-audio',
      expect.not.objectContaining({
        return_timestamps: true,
      }),
    )
  })
})
