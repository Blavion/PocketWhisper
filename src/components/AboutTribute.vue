<script setup lang="ts">
type LibraryCredit = {
  name: string
  license: string
  note: string
  url: string
}

defineProps<{
  isOpen: boolean
  libraryCredits: LibraryCredit[]
}>()

defineEmits<{
  toggle: []
}>()
</script>

<template>
  <div class="about">
    <button class="ghost about-toggle" type="button" @click="$emit('toggle')">
      {{ isOpen ? 'Hide about us / tribute' : 'Show about us / tribute' }}
    </button>

    <section v-if="isOpen" class="about-panel">
      <p class="panel-kicker">About Us / Tribute</p>
      <h3>Why this app exists</h3>
      <p class="about-copy">
        Pocket Whisper is a small attempt to make private, local transcription feel simple and
        approachable. We care about tools that respect the device in your hand and the people using
        it.
      </p>
      <p class="about-copy">
        This app also exists because open-source communities keep building thoughtful things and
        sharing them. We are genuinely happy for what these people have made, and we want that
        gratitude to stay visible.
      </p>

      <div class="origin-note">
        <p>Original app: <strong>Pocket Whisper</strong></p>
        <p>Please keep reference to the original project in derivative redistributions.</p>
      </div>

      <h4>With gratitude to the tools behind it</h4>
      <ul class="tribute-list">
        <li v-for="library in libraryCredits" :key="library.name" class="tribute-item">
          <p>
            <a :href="library.url" target="_blank" rel="noreferrer">{{ library.name }}</a>
            <span class="license-pill">{{ library.license }}</span>
          </p>
          <p>{{ library.note }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.about {
  margin-top: 1.25rem;
}

.about-toggle {
  width: 100%;
}

.about-panel {
  margin-top: 0.85rem;
  padding: 1rem;
  border-radius: 20px;
  background: #f7f2e8;
  border: 1px solid rgba(16, 33, 22, 0.08);
}

.panel-kicker {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: #466a52;
}

h3,
h4 {
  margin: 0;
}

h4 {
  margin-top: 1rem;
}

.about-copy {
  margin: 0.6rem 0 0;
  color: #304836;
  line-height: 1.6;
}

.origin-note {
  margin-top: 1rem;
  padding: 0.9rem 1rem;
  border-radius: 16px;
  background: rgba(230, 240, 231, 0.9);
  color: #173123;
}

.origin-note p {
  margin: 0.2rem 0;
  line-height: 1.5;
}

.tribute-list {
  list-style: none;
  padding: 0;
  margin: 1rem 0 0;
  display: grid;
  gap: 0.85rem;
}

.tribute-item {
  padding-top: 0.85rem;
  border-top: 1px solid rgba(16, 33, 22, 0.08);
}

.tribute-item:first-child {
  padding-top: 0;
  border-top: 0;
}

.tribute-item p {
  margin: 0.2rem 0;
  line-height: 1.5;
}

.tribute-item a {
  color: #173123;
  font-weight: 600;
}

.license-pill {
  display: inline-flex;
  margin-left: 0.5rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: #e6f0e7;
  color: #173123;
  font-size: 0.82rem;
}

.ghost {
  border: 0;
  border-radius: 999px;
  padding: 0.9rem 1.25rem;
  cursor: pointer;
  background: #e6f0e7;
  color: #173123;
}
</style>
