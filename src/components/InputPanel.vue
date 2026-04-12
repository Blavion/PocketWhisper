<script setup lang="ts">
import AudioPlayer from './AudioPlayer.vue'

type ModelOption = {
  id: string
  label: string
  detail: string
}

defineProps<{
  selectedModelId: string
  modelOptions: readonly ModelOption[]
  isRecording: boolean
  recordingSeconds: number
  isTranscribing: boolean
  isPreparingModel: boolean
  fileLabel: string
  selectedFileUrl: string | null
  errorMessage: string
  audioIsPlaying: boolean
  audioCurrentTime: number
  audioDuration: number
  playbackProgress: number
}>()

const emit = defineEmits<{
  selectModel: [modelId: string]
  fileSelected: [file: File | null]
  startRecording: []
  stopRecording: []
  transcribe: []
  loadedMetadata: [event: Event]
  timeUpdate: [event: Event]
  ended: []
  pause: []
  play: []
  togglePlayback: []
  seek: [value: number]
}>()

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const [file] = input.files ?? []
  emit('fileSelected', file ?? null)
}

function formatTime(seconds: number) {
  const safeValue = Number.isFinite(seconds) ? seconds : 0
  const minutes = Math.floor(safeValue / 60)
  const remainingSeconds = Math.floor(safeValue % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
</script>

<template>
  <section class="panel input-panel">
    <div class="panel-header">
      <div>
        <p class="panel-kicker">Input</p>
        <h2>Record or upload audio</h2>
      </div>
      <span class="badge">{{ selectedModelId }}</span>
    </div>

    <div class="input-actions">
      <div class="control-block">
        <p class="field-label">Whisper model</p>
        <div class="model-chips" role="list" aria-label="Whisper model options">
          <button
            v-for="model in modelOptions"
            :key="model.id"
            class="model-chip"
            :class="{ active: selectedModelId === model.id }"
            type="button"
            @click="emit('selectModel', model.id)"
          >
            {{ model.label }}
          </button>
        </div>
      </div>

      <label class="file-picker">
        <span>Choose audio</span>
        <input accept="audio/*" type="file" @change="onFileChange" />
      </label>

      <div class="record-row">
        <button v-if="!isRecording" class="secondary" type="button" @click="emit('startRecording')">
          Record audio
        </button>
        <button v-else class="danger" type="button" @click="emit('stopRecording')">
          Stop recording · {{ formatTime(recordingSeconds) }}
        </button>

        <button
          class="primary"
          :disabled="fileLabel === 'No audio selected' || isTranscribing || isPreparingModel"
          type="button"
          @click="emit('transcribe')"
        >
          {{ isTranscribing ? 'Transcribing locally...' : 'Transcribe on device' }}
        </button>
      </div>
    </div>

    <p class="muted">{{ fileLabel }}</p>

    <AudioPlayer
      v-if="selectedFileUrl"
      :src="selectedFileUrl"
      :is-playing="audioIsPlaying"
      :current-time="audioCurrentTime"
      :duration="audioDuration"
      :progress="playbackProgress"
      @ended="emit('ended')"
      @loaded-metadata="emit('loadedMetadata', $event)"
      @pause="emit('pause')"
      @play="emit('play')"
      @seek="emit('seek', $event)"
      @time-update="emit('timeUpdate', $event)"
      @toggle-playback="emit('togglePlayback')"
    />

    <p v-if="errorMessage" class="error">{{ errorMessage }}</p>

    <div class="notes">
      <p>Use Tiny for the quickest mobile experience, then move up to Base or Small if you want more accuracy.</p>
      <p>First use downloads the model. After that, the app shell and cached model can be reused offline.</p>
      <p>Recordings are saved as WAV to keep playback timing stable in the browser player.</p>
    </div>
  </section>
</template>

<style scoped>
.panel {
  padding: 1.4rem;
  border: 1px solid rgba(16, 33, 22, 0.12);
  border-radius: 28px;
  background: rgba(255, 251, 245, 0.88);
  box-shadow: 0 20px 50px rgba(53, 53, 26, 0.08);
  backdrop-filter: blur(16px);
}

.panel-header,
.record-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.panel-header {
  row-gap: 0.75rem;
}

.panel-kicker {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: #466a52;
}

h2 {
  margin: 0;
}

.badge {
  padding: 0.45rem 0.75rem;
  border-radius: 999px;
  background: #e1efe5;
  color: #234231;
  font-size: 0.88rem;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.input-actions,
.control-block,
.notes {
  display: grid;
  gap: 1rem;
}

.field-label,
.muted,
.notes {
  color: #304836;
}

.model-chips {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.model-chip,
button {
  border: 0;
  border-radius: 999px;
  padding: 0.9rem 1.25rem;
  cursor: pointer;
}

.model-chip {
  border: 1px solid rgba(24, 61, 47, 0.16);
  background: #fffdf9;
  color: #173123;
}

.model-chip.active,
.primary {
  background: #183d2f;
  color: #fbfff6;
}

.secondary {
  background: #e6f0e7;
  color: #173123;
}

.danger {
  background: #7b2d26;
  color: #fff4f0;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.file-picker {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  border: 1px dashed rgba(16, 33, 22, 0.24);
  border-radius: 20px;
  background: #fffdf9;
  cursor: pointer;
  width: 100%;
  justify-content: space-between;
  flex-wrap: wrap;
}

.file-picker input {
  width: min(100%, 18rem);
}

.muted {
  letter-spacing: 0.02em;
}

.error {
  color: #8c2217;
  font-weight: 600;
}

.notes {
  margin-top: 1rem;
  gap: 0.4rem;
  font-size: 0.94rem;
  color: #587260;
}

.record-row {
  margin-top: 0.25rem;
}

@media (max-width: 640px) {
  .panel {
    border-radius: 22px;
    padding: 1rem;
  }

  .panel-header,
  .record-row {
    flex-direction: column;
    align-items: stretch;
  }

  .record-row button {
    width: 100%;
  }
}
</style>
