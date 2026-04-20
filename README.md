# Pocket Whisper

Pocket Whisper is a Vue + Vite progressive web app for local speech-to-text transcription.
It uses Whisper through Transformers.js so audio can be transcribed directly in the browser.
This project is co-authored by Codex.

## What it does

- Records audio from the microphone or accepts uploaded audio files
- Runs Whisper on device with `@huggingface/transformers`
- Stores the app shell as a PWA for installability and offline reuse
- Caches Hugging Face model responses so the model can be reused after the first download
- Works on phones and desktop browsers with a single responsive interface

## Current model choice

The app currently defaults to `Xenova/whisper-tiny.en`.
That keeps downloads and inference lighter for mobile devices, but it is best suited for English.

## Project setup

```sh
npm install
```

```sh
npm run dev
```

```sh
npm run build
```

```sh
npm run test:unit
```

## Notes

- The first transcription run downloads the Whisper model into the browser cache.
- Full offline transcription depends on the browser having already cached the model files.
- The app registers a service worker and manifest so it can be installed like a PWA.
- Microphone recording uses the Web Audio API and depends on browser support for `getUserMedia`.

## License

Unless otherwise noted, this repository is licensed under `Apache-2.0`.
The original app is also identified in the repo `NOTICE` file for attribution in redistributions and derivative projects.
Third-party libraries, dependencies, models, and other bundled components remain under their own licenses.
