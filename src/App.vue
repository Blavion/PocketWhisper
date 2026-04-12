<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import AboutTribute from '@/components/AboutTribute.vue'
import AppHero from '@/components/AppHero.vue'
import InputPanel from '@/components/InputPanel.vue'
import TranscriptPanel from '@/components/TranscriptPanel.vue'
import { cancelAudioRecording, startAudioRecording, stopAudioRecording } from '@/lib/audioRecorder'
import {
  DEFAULT_MODEL_ID,
  MODEL_OPTIONS,
  type TranscriptionResult,
  preloadSelectedTranscriber,
  resetTranscriber,
  transcribeAudio,
} from '@/lib/transcriber'

type ModelLoadState = {
  label: string
  progress: number | null
}

type DeferredInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type LibraryCredit = {
  name: string
  license: string
  note: string
  url: string
}

const libraryCredits: LibraryCredit[] = [
  {
    name: 'Vue',
    license: 'MIT',
    note: 'For the reactive UI foundation that makes the app feel lightweight and calm.',
    url: 'https://vuejs.org/',
  },
  {
    name: '@huggingface/transformers',
    license: 'Apache-2.0',
    note: 'For making on-device Whisper inference possible directly in the browser.',
    url: 'https://huggingface.co/docs/transformers.js',
  },
  {
    name: 'Vite',
    license: 'MIT',
    note: 'For the fast build tooling and smooth development workflow.',
    url: 'https://vite.dev/',
  },
  {
    name: 'Vitest',
    license: 'MIT',
    note: 'For the testing tools that help keep the app steady as it grows.',
    url: 'https://vitest.dev/',
  },
]

const selectedFile = ref<File | null>(null)
const selectedFileUrl = ref<string | null>(null)
const transcript = ref<TranscriptionResult | null>(null)
const errorMessage = ref('')
const isPreparingModel = ref(false)
const isTranscribing = ref(false)
const isRecording = ref(false)
const recordingSeconds = ref(0)
const audioCurrentTime = ref(0)
const audioDuration = ref(0)
const audioIsPlaying = ref(false)
const audioElement = ref<HTMLAudioElement | null>(null)
const deferredInstallPrompt = ref<DeferredInstallPromptEvent | null>(null)
const canInstall = ref(false)
const isInstalled = ref(false)
const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false)
const selectedModelId = ref(DEFAULT_MODEL_ID)
const isClearingModelCache = ref(false)
const showAbout = ref(false)
const modelState = ref<ModelLoadState>({
  label: 'Model not loaded yet',
  progress: null,
})

let recordingTimer: number | null = null

const fileLabel = computed(() => {
  if (!selectedFile.value) return 'No audio selected'
  const sizeInMb = (selectedFile.value.size / (1024 * 1024)).toFixed(1)
  return `${selectedFile.value.name} · ${sizeInMb} MB`
})

const hasTranscript = computed(() => Boolean(transcript.value?.text.trim()))
const hasSessionData = computed(() => Boolean(selectedFile.value || transcript.value))
const playbackProgress = computed(() => {
  if (!audioDuration.value) return 0
  return Math.min(100, (audioCurrentTime.value / audioDuration.value) * 100)
})

function updateModelState(progressEvent: Record<string, unknown>) {
  const label =
    typeof progressEvent.status === 'string'
      ? progressEvent.status.replace(/_/g, ' ')
      : 'Preparing Whisper model'

  let progress: number | null = null

  if (typeof progressEvent.progress === 'number' && Number.isFinite(progressEvent.progress)) {
    progress = Math.max(0, Math.min(100, progressEvent.progress))
  } else if (
    typeof progressEvent.loaded === 'number' &&
    typeof progressEvent.total === 'number' &&
    progressEvent.total > 0
  ) {
    progress = Math.max(0, Math.min(100, (progressEvent.loaded / progressEvent.total) * 100))
  }

  modelState.value = {
    label: label.charAt(0).toUpperCase() + label.slice(1),
    progress,
  }
}

async function warmupModel() {
  errorMessage.value = ''
  isPreparingModel.value = true

  try {
    await preloadSelectedTranscriber(selectedModelId.value, updateModelState)
    modelState.value = {
      label: 'Model cached and ready',
      progress: 100,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Model download failed.'
    errorMessage.value = message
    modelState.value = {
      label: 'Model failed to load',
      progress: null,
    }
  } finally {
    isPreparingModel.value = false
  }
}

function setSelectedModel(modelId: string) {
  selectedModelId.value = modelId
  transcript.value = null
  resetTranscriber()
  modelState.value = {
    label: 'Selected model changed. Cache or transcribe to load it.',
    progress: null,
  }
}

async function clearModelCache() {
  errorMessage.value = ''
  isClearingModelCache.value = true

  try {
    resetTranscriber()

    if ('caches' in window) {
      const cacheKeys = await caches.keys()
      await Promise.all(
        cacheKeys
          .filter((key) => key.includes('pocket-whisper-models') || key.includes('huggingface'))
          .map((key) => caches.delete(key)),
      )
    }

    modelState.value = {
      label: 'Model cache cleared. The selected model will download again next time.',
      progress: null,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not clear the model cache.'
    errorMessage.value = message
  } finally {
    isClearingModelCache.value = false
  }
}

async function promptInstall() {
  if (!deferredInstallPrompt.value) return

  await deferredInstallPrompt.value.prompt()
  const choice = await deferredInstallPrompt.value.userChoice

  if (choice.outcome === 'accepted') {
    isInstalled.value = true
  }

  deferredInstallPrompt.value = null
  canInstall.value = false
}

function resetPlayerState() {
  audioCurrentTime.value = 0
  audioDuration.value = 0
  audioIsPlaying.value = false

  if (audioElement.value) {
    audioElement.value.pause()
    audioElement.value.currentTime = 0
  }
}

function setSelectedFile(file: File | null) {
  selectedFile.value = file
  transcript.value = null
  errorMessage.value = ''
  resetPlayerState()

  if (selectedFileUrl.value) {
    URL.revokeObjectURL(selectedFileUrl.value)
    selectedFileUrl.value = null
  }

  if (file) {
    selectedFileUrl.value = URL.createObjectURL(file)
  }
}

async function startRecording() {
  errorMessage.value = ''

  try {
    await startAudioRecording()
    recordingSeconds.value = 0
    isRecording.value = true
    recordingTimer = window.setInterval(() => {
      recordingSeconds.value += 1
    }, 1000)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Could not access the microphone in this browser.'
    errorMessage.value = message
  }
}

async function stopRecording() {
  if (!isRecording.value) return

  try {
    const file = await stopAudioRecording()
    setSelectedFile(file)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Could not finish the microphone recording.'
    errorMessage.value = message
  } finally {
    cleanupRecordingTimer()
  }
}

function cleanupRecordingTimer() {
  if (recordingTimer) {
    window.clearInterval(recordingTimer)
    recordingTimer = null
  }

  isRecording.value = false
}

function clearSession() {
  resetPlayerState()
  setSelectedFile(null)
  transcript.value = null
  errorMessage.value = ''
}

async function runTranscription() {
  if (!selectedFile.value) {
    errorMessage.value = 'Choose an audio file or record something first.'
    return
  }

  errorMessage.value = ''
  isTranscribing.value = true

  try {
    transcript.value = await transcribeAudio(selectedFile.value, {
      modelId: selectedModelId.value,
      onProgress: updateModelState,
    })

    modelState.value = {
      label: 'Transcription finished on this device',
      progress: 100,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Transcription failed on this device.'
    errorMessage.value = message
  } finally {
    isTranscribing.value = false
  }
}

async function copyTranscript() {
  if (!transcript.value?.text || !navigator.clipboard?.writeText) return
  await navigator.clipboard.writeText(transcript.value.text)
}

function downloadTranscript() {
  if (!transcript.value?.text) return

  const blob = new Blob([transcript.value.text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'transcript.txt'
  anchor.click()
  URL.revokeObjectURL(url)
}

function onLoadedMetadata(event: Event) {
  audioElement.value = event.target as HTMLAudioElement
  audioDuration.value = Number.isFinite(audioElement.value.duration) ? audioElement.value.duration : 0
}

function onTimeUpdate(event: Event) {
  const target = event.target as HTMLAudioElement
  audioElement.value = target
  audioCurrentTime.value = target.currentTime
}

function onEnded() {
  audioIsPlaying.value = false
}

async function togglePlayback() {
  if (!audioElement.value) return

  if (audioIsPlaying.value) {
    audioElement.value.pause()
    audioIsPlaying.value = false
    return
  }

  await audioElement.value.play()
  audioIsPlaying.value = true
}

function seekAudio(nextTime: number) {
  if (!audioElement.value) return
  audioElement.value.currentTime = nextTime
  audioCurrentTime.value = nextTime
}

function updateConnectionState() {
  isOffline.value = !navigator.onLine
}

function detectInstalledState() {
  const displayModeStandalone =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false

  isInstalled.value =
    displayModeStandalone ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
}

function onBeforeInstallPrompt(event: Event) {
  event.preventDefault()
  deferredInstallPrompt.value = event as DeferredInstallPromptEvent
  canInstall.value = true
}

function onAppInstalled() {
  isInstalled.value = true
  canInstall.value = false
  deferredInstallPrompt.value = null
}

onMounted(() => {
  detectInstalledState()
  window.addEventListener('online', updateConnectionState)
  window.addEventListener('offline', updateConnectionState)
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.addEventListener('appinstalled', onAppInstalled)
})

onBeforeUnmount(async () => {
  cleanupRecordingTimer()
  await cancelAudioRecording()
  window.removeEventListener('online', updateConnectionState)
  window.removeEventListener('offline', updateConnectionState)
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.removeEventListener('appinstalled', onAppInstalled)

  if (selectedFileUrl.value) {
    URL.revokeObjectURL(selectedFileUrl.value)
  }
})
</script>

<template>
  <main class="shell">
    <AppHero
      :is-offline="isOffline"
      :is-installed="isInstalled"
      :can-install="canInstall"
      :is-preparing-model="isPreparingModel"
      :is-transcribing="isTranscribing"
      :is-clearing-model-cache="isClearingModelCache"
      :has-session-data="hasSessionData"
      :model-label="modelState.label"
      :model-progress="modelState.progress"
      @clear-model-cache="clearModelCache"
      @clear-session="clearSession"
      @prompt-install="promptInstall"
      @warmup-model="warmupModel"
    />

    <InputPanel
      :selected-model-id="selectedModelId"
      :model-options="MODEL_OPTIONS"
      :is-recording="isRecording"
      :recording-seconds="recordingSeconds"
      :is-transcribing="isTranscribing"
      :is-preparing-model="isPreparingModel"
      :file-label="fileLabel"
      :selected-file-url="selectedFileUrl"
      :error-message="errorMessage"
      :audio-is-playing="audioIsPlaying"
      :audio-current-time="audioCurrentTime"
      :audio-duration="audioDuration"
      :playback-progress="playbackProgress"
      @ended="onEnded"
      @file-selected="setSelectedFile"
      @loaded-metadata="onLoadedMetadata"
      @pause="audioIsPlaying = false"
      @play="audioIsPlaying = true"
      @seek="seekAudio"
      @select-model="setSelectedModel"
      @start-recording="startRecording"
      @stop-recording="stopRecording"
      @time-update="onTimeUpdate"
      @toggle-playback="togglePlayback"
      @transcribe="runTranscription"
    />

    <TranscriptPanel :transcript="transcript" :has-transcript="hasTranscript" @copy="copyTranscript" @download="downloadTranscript" />

    <section class="panel tribute-wrapper">
      <AboutTribute :is-open="showAbout" :library-credits="libraryCredits" @toggle="showAbout = !showAbout" />
    </section>
  </main>
</template>

<style scoped>
:global(*) {
  box-sizing: border-box;
}

:global(body) {
  margin: 0;
  min-width: 320px;
  font-family:
    'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
  background:
    radial-gradient(circle at top, rgba(19, 91, 76, 0.2), transparent 32%),
    linear-gradient(180deg, #f4efe7 0%, #efe7db 100%);
  color: #102116;
}

:global(button),
:global(input) {
  font: inherit;
}

.shell {
  width: min(1120px, calc(100vw - 2rem));
  margin: 0 auto;
  padding: 2rem 0 3rem;
  display: grid;
  gap: 1rem;
}

.panel {
  border: 1px solid rgba(16, 33, 22, 0.12);
  border-radius: 28px;
  background: rgba(255, 251, 245, 0.88);
  box-shadow: 0 20px 50px rgba(53, 53, 26, 0.08);
  backdrop-filter: blur(16px);
}

.tribute-wrapper {
  padding: 1.4rem;
}

@media (min-width: 900px) {
  .shell {
    grid-template-columns: 1.05fr 0.95fr;
  }

  :deep(.hero) {
    grid-column: 1 / -1;
  }

  .tribute-wrapper {
    grid-column: 1 / -1;
  }
}

@media (max-width: 640px) {
  .shell {
    width: min(100vw - 1rem, 1120px);
    padding-top: 0.5rem;
  }

  .tribute-wrapper {
    border-radius: 22px;
    padding: 1rem;
  }
}
</style>
