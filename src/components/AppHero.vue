<script setup lang="ts">
defineProps<{
  isOffline: boolean
  isInstalled: boolean
  canInstall: boolean
  isPreparingModel: boolean
  isTranscribing: boolean
  isClearingModelCache: boolean
  hasSessionData: boolean
  modelLabel: string
  modelProgress: number | null
}>()

defineEmits<{
  promptInstall: []
  warmupModel: []
  clearModelCache: []
  clearSession: []
}>()
</script>

<template>
  <section class="hero">
    <p class="eyebrow">On-device Whisper transcription</p>
    <h1>Turn speech into text without sending audio away.</h1>
    <p class="lede">
      Record a note or upload audio, then transcribe it directly in the browser with Whisper and
      Transformers.js. The app is designed to stay lightweight enough for phones and laptops.
    </p>
    <div class="hero-meta">
      <span class="pill" :class="{ warn: isOffline }">
        {{ isOffline ? 'Offline mode' : 'Online and ready' }}
      </span>
      <span v-if="isInstalled" class="pill">Installed app</span>
      <button v-else-if="canInstall" class="ghost install" type="button" @click="$emit('promptInstall')">
        Install app
      </button>
    </div>
    <div class="hero-actions">
      <button class="primary" :disabled="isPreparingModel" type="button" @click="$emit('warmupModel')">
        {{ isPreparingModel ? 'Preparing model...' : 'Cache Whisper model' }}
      </button>
      <button
        class="ghost"
        :disabled="isPreparingModel || isTranscribing || isClearingModelCache"
        type="button"
        @click="$emit('clearModelCache')"
      >
        {{ isClearingModelCache ? 'Clearing model cache...' : 'Clear model cache' }}
      </button>
      <button class="ghost" :disabled="!hasSessionData" type="button" @click="$emit('clearSession')">
        Clear session
      </button>
    </div>
    <p class="status-copy">{{ modelLabel }}</p>
    <div v-if="modelProgress !== null" class="progress">
      <div class="progress-bar" :style="{ width: `${modelProgress}%` }"></div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  padding: 2rem;
  border: 1px solid rgba(16, 33, 22, 0.12);
  border-radius: 28px;
  background: rgba(255, 251, 245, 0.88);
  box-shadow: 0 20px 50px rgba(53, 53, 26, 0.08);
  backdrop-filter: blur(16px);
}

.eyebrow,
.status-copy {
  letter-spacing: 0.02em;
}

.eyebrow {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  color: #466a52;
}

h1 {
  margin: 0;
  max-width: 12ch;
  font-size: clamp(2.4rem, 6vw, 4.8rem);
  line-height: 0.95;
}

.lede {
  max-width: 56ch;
  font-size: 1.05rem;
  line-height: 1.6;
  color: #304836;
}

.hero-actions,
.hero-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.hero-actions {
  margin-top: 1.25rem;
}

.hero-meta {
  row-gap: 0.75rem;
}

.progress {
  width: 100%;
  height: 12px;
  margin-top: 1rem;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(16, 33, 22, 0.08);
}

.progress-bar {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #1f8f70, #84c477);
  transition: width 200ms ease;
}

.status-copy {
  color: #587260;
}

.pill {
  display: inline-flex;
  align-items: center;
  padding: 0.45rem 0.75rem;
  border-radius: 999px;
  background: #e6f0e7;
  color: #173123;
  font-size: 0.88rem;
}

.pill.warn {
  background: #f5e4c8;
  color: #6f4b0f;
}

button {
  border: 0;
  border-radius: 999px;
  padding: 0.9rem 1.25rem;
  cursor: pointer;
  transition:
    transform 160ms ease,
    opacity 160ms ease,
    background-color 160ms ease;
}

button:hover:enabled {
  transform: translateY(-1px);
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.primary {
  background: #183d2f;
  color: #fbfff6;
}

.ghost {
  background: #e6f0e7;
  color: #173123;
}

.install {
  padding-block: 0.55rem;
}

@media (max-width: 640px) {
  .hero {
    border-radius: 22px;
    padding: 1rem;
  }

  h1 {
    max-width: none;
  }

  .hero-actions,
  .hero-meta {
    flex-direction: column;
    align-items: stretch;
  }

  .hero-actions button,
  .hero-meta .pill,
  .hero-meta .install {
    width: 100%;
  }
}
</style>
