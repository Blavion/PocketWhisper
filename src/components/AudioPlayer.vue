<script setup lang="ts">
defineProps<{
  src: string
  isPlaying: boolean
  currentTime: number
  duration: number
  progress: number
}>()

const emit = defineEmits<{
  loadedMetadata: [event: Event]
  timeUpdate: [event: Event]
  ended: []
  pause: []
  play: []
  togglePlayback: []
  seek: [value: number]
}>()

function onSeek(event: Event) {
  const input = event.target as HTMLInputElement
  const nextTime = Number(input.value)
  if (!Number.isNaN(nextTime)) {
    emit('seek', nextTime)
  }
}

function formatTime(seconds: number) {
  const safeValue = Number.isFinite(seconds) ? seconds : 0
  const minutes = Math.floor(safeValue / 60)
  const remainingSeconds = Math.floor(safeValue % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
</script>

<template>
  <div class="player-shell">
    <audio
      class="native-audio"
      :src="src"
      preload="metadata"
      @ended="emit('ended')"
      @loadedmetadata="emit('loadedMetadata', $event)"
      @pause="emit('pause')"
      @play="emit('play')"
      @timeupdate="emit('timeUpdate', $event)"
    ></audio>

    <div class="player-bar">
      <button class="play-toggle" type="button" @click="emit('togglePlayback')">
        {{ isPlaying ? 'Pause' : 'Play' }}
      </button>
      <div class="timeline">
        <input
          class="scrubber"
          type="range"
          min="0"
          :max="duration || 0"
          step="0.01"
          :value="currentTime"
          @input="onSeek"
        />
        <div class="timeline-track">
          <div class="timeline-progress" :style="{ width: `${progress}%` }"></div>
        </div>
      </div>
      <p class="timecode">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</p>
    </div>
  </div>
</template>

<style scoped>
.player-shell {
  margin-top: 0.75rem;
  padding: 1rem;
  border-radius: 20px;
  background: #fffdf8;
  border: 1px solid rgba(16, 33, 22, 0.08);
  overflow: hidden;
}

.native-audio {
  display: none;
}

.player-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.timeline {
  position: relative;
  flex: 1;
  min-width: 12rem;
}

.timeline-track {
  position: absolute;
  inset: 50% 0 auto;
  height: 6px;
  border-radius: 999px;
  background: rgba(16, 33, 22, 0.1);
  transform: translateY(-50%);
  pointer-events: none;
}

.timeline-progress {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #1f8f70, #84c477);
}

.scrubber {
  position: relative;
  z-index: 1;
  width: 100%;
  margin: 0;
  appearance: none;
  background: transparent;
}

.scrubber::-webkit-slider-runnable-track {
  height: 6px;
  background: transparent;
}

.scrubber::-webkit-slider-thumb {
  appearance: none;
  width: 18px;
  height: 18px;
  margin-top: -6px;
  border-radius: 50%;
  border: 2px solid #fbfff6;
  background: #183d2f;
}

.scrubber::-moz-range-track {
  height: 6px;
  background: transparent;
}

.scrubber::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border: 2px solid #fbfff6;
  border-radius: 50%;
  background: #183d2f;
}

.play-toggle {
  border: 0;
  border-radius: 999px;
  padding: 0.9rem 1.25rem;
  cursor: pointer;
  background: #e6f0e7;
  color: #173123;
}

.timecode {
  min-width: 6.5rem;
  text-align: right;
  letter-spacing: 0.02em;
  color: #587260;
}

@media (max-width: 640px) {
  .player-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .play-toggle {
    width: 100%;
  }

  .timeline {
    min-width: 0;
    width: 100%;
  }

  .timecode {
    min-width: 0;
    text-align: left;
  }
}
</style>
