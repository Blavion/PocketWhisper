import { beforeEach, describe, expect, it, vi } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'

const {
  preloadSelectedTranscriber,
  resetTranscriber,
  transcribeAudio,
  cancelAudioRecording,
  startAudioRecording,
  stopAudioRecording,
} = vi.hoisted(() => ({
  preloadSelectedTranscriber: vi.fn(),
  resetTranscriber: vi.fn(),
  transcribeAudio: vi.fn(),
  cancelAudioRecording: vi.fn(),
  startAudioRecording: vi.fn(),
  stopAudioRecording: vi.fn(),
}))

vi.mock('@/lib/transcriber', () => ({
  DEFAULT_MODEL_ID: 'Xenova/whisper-tiny.en',
  MODEL_OPTIONS: [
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
  ],
  preloadSelectedTranscriber,
  resetTranscriber,
  transcribeAudio,
}))

vi.mock('@/lib/audioRecorder', () => ({
  cancelAudioRecording,
  startAudioRecording,
  stopAudioRecording,
}))

import App from '@/App.vue'

describe('App', () => {
  beforeEach(() => {
    preloadSelectedTranscriber.mockReset().mockResolvedValue(undefined)
    resetTranscriber.mockReset()
    transcribeAudio.mockReset().mockResolvedValue({
      text: 'Test transcript',
      segments: [{ start: 0, end: 3, text: 'Test transcript' }],
    })
    cancelAudioRecording.mockReset().mockResolvedValue(undefined)
    startAudioRecording.mockReset().mockResolvedValue(undefined)
    stopAudioRecording.mockReset().mockResolvedValue(
      new File(['audio'], 'recording.wav', { type: 'audio/wav' }),
    )

    vi.stubGlobal(
      'caches',
      {
        keys: vi.fn().mockResolvedValue([
          'pocket-whisper-models-v2',
          'huggingface-models',
          'some-other-cache',
        ]),
        delete: vi.fn().mockResolvedValue(true),
      } satisfies Partial<CacheStorage>,
    )

    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn().mockReturnValue('blob:mock-audio'),
        revokeObjectURL: vi.fn(),
      }),
    )

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        media: '(display-mode: standalone)',
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    })

    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    })
  })

  it('renders the main workflow', () => {
    const wrapper = mount(App)

    expect(wrapper.text()).toContain('Turn speech into text')
    expect(wrapper.text()).toContain('Record or upload audio')
    expect(wrapper.text()).toContain('Transcript')
  })

  it('updates the selected model from the model chips', async () => {
    const wrapper = mount(App)

    await wrapper.get('button.model-chip:nth-of-type(2)').trigger('click')

    expect(resetTranscriber).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Selected model changed. Cache or transcribe to load it.')
    expect(wrapper.text()).toContain('Xenova/whisper-base.en')
  })

  it('warms up the selected model', async () => {
    const wrapper = mount(App)

    await wrapper.get('button.model-chip:nth-of-type(3)').trigger('click')
    await wrapper.get('button.primary').trigger('click')
    await flushPromises()

    expect(preloadSelectedTranscriber).toHaveBeenCalledWith(
      'Xenova/whisper-small.en',
      expect.any(Function),
    )
    expect(wrapper.text()).toContain('Model cached and ready')
  })

  it('transcribes an uploaded file and renders the output', async () => {
    const wrapper = mount(App)
    const file = new File(['audio'], 'meeting.wav', { type: 'audio/wav' })
    const input = wrapper.get('input[type="file"]')

    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [file],
    })

    await input.trigger('change')
    await wrapper.get('button.primary:last-of-type').trigger('click')
    await flushPromises()

    expect(transcribeAudio).toHaveBeenCalledWith(
      file,
      expect.objectContaining({ modelId: 'Xenova/whisper-tiny.en' }),
    )
    expect(wrapper.text()).toContain('Test transcript')
  })

  it('clears model caches from the UI', async () => {
    const wrapper = mount(App)

    const clearCacheButton = wrapper
      .findAll('button')
      .find((button) => button.text() === 'Clear model cache')

    expect(clearCacheButton).toBeTruthy()

    await clearCacheButton!.trigger('click')
    await flushPromises()

    expect(resetTranscriber).toHaveBeenCalled()
    expect(caches.keys).toHaveBeenCalled()
    expect(caches.delete).toHaveBeenCalledWith('pocket-whisper-models-v2')
    expect(caches.delete).toHaveBeenCalledWith('huggingface-models')
    expect(wrapper.text()).toContain(
      'Model cache cleared. The selected model will download again next time.',
    )
  })

  it('reveals the about us / tribute section on demand', async () => {
    const wrapper = mount(App)

    expect(wrapper.text()).not.toContain('Why this app exists')

    const toggleButton = wrapper
      .findAll('button')
      .find((button) => button.text() === 'Show about us / tribute')

    expect(toggleButton).toBeTruthy()

    await toggleButton!.trigger('click')

    expect(wrapper.text()).toContain('Why this app exists')
    expect(wrapper.text()).toContain('With gratitude to the tools behind it')
  })
})
