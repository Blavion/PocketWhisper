<script setup lang="ts">
type Segment = {
  start: number
  end: number
  text: string
}

type Transcript = {
  text: string
  segments: Segment[]
}

defineProps<{
  transcript: Transcript | null
  hasTranscript: boolean
}>()

defineEmits<{
  copy: []
  download: []
}>()

function formatTime(seconds: number) {
  const safeValue = Number.isFinite(seconds) ? seconds : 0
  const minutes = Math.floor(safeValue / 60)
  const remainingSeconds = Math.floor(safeValue % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
</script>

<template>
  <section class="panel output-panel">
    <div class="panel-header">
      <div>
        <p class="panel-kicker">Output</p>
        <h2>Transcript</h2>
      </div>
      <div class="actions">
        <button class="ghost" :disabled="!hasTranscript" type="button" @click="$emit('copy')">Copy</button>
        <button class="ghost" :disabled="!hasTranscript" type="button" @click="$emit('download')">
          Download
        </button>
      </div>
    </div>

    <div v-if="transcript" class="transcript-card">
      <p class="transcript-text">{{ transcript.text }}</p>

      <div v-if="transcript.segments.length" class="segments">
        <h3>Segments</h3>
        <ol>
          <li v-for="segment in transcript.segments" :key="`${segment.start}-${segment.end}`">
            <span>{{ formatTime(Math.round(segment.start)) }} - {{ formatTime(Math.round(segment.end)) }}</span>
            <p>{{ segment.text }}</p>
          </li>
        </ol>
      </div>
    </div>

    <div v-else class="empty-state">
      <p>Your transcript will appear here after the audio is processed locally.</p>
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
.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.panel-kicker,
span {
  letter-spacing: 0.02em;
}

.panel-kicker {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  color: #466a52;
}

h2,
h3,
.transcript-text {
  margin: 0;
}

button {
  border: 0;
  border-radius: 999px;
  padding: 0.9rem 1.25rem;
  cursor: pointer;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.ghost {
  background: #e6f0e7;
  color: #173123;
}

.transcript-card,
.empty-state {
  min-height: 18rem;
  padding: 1rem;
  border-radius: 22px;
  background: #fffdf8;
  border: 1px solid rgba(16, 33, 22, 0.08);
}

.transcript-text {
  font-size: 1.05rem;
  line-height: 1.75;
  white-space: pre-wrap;
}

.segments {
  margin-top: 1.5rem;
}

.segments ol {
  display: grid;
  gap: 0.9rem;
  padding: 0;
  margin: 1rem 0 0;
  list-style: none;
}

.segments li {
  padding-top: 0.9rem;
  border-top: 1px solid rgba(16, 33, 22, 0.08);
}

.segments span {
  color: #587260;
}

.segments p,
.empty-state p {
  margin: 0.35rem 0 0;
  line-height: 1.6;
}

@media (max-width: 640px) {
  .panel {
    border-radius: 22px;
    padding: 1rem;
  }

  .panel-header,
  .actions {
    flex-direction: column;
    align-items: stretch;
  }

  .actions button {
    width: 100%;
  }
}
</style>
