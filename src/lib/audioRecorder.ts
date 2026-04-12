type ActiveRecorder = {
  context: AudioContext
  destination: MediaStreamAudioDestinationNode
  processor: ScriptProcessorNode
  source: MediaStreamAudioSourceNode
  stream: MediaStream
  chunks: Float32Array[]
  startTime: number
}

type AudioContextConstructor = typeof AudioContext

let activeRecorder: ActiveRecorder | null = null

function encodeWav(samples: Float32Array, sampleRate: number) {
  const bytesPerSample = 2
  const blockAlign = bytesPerSample
  const buffer = new ArrayBuffer(44 + samples.length * bytesPerSample)
  const view = new DataView(buffer)

  writeString(view, 0, 'RIFF')
  view.setUint32(4, 36 + samples.length * bytesPerSample, true)
  writeString(view, 8, 'WAVE')
  writeString(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeString(view, 36, 'data')
  view.setUint32(40, samples.length * bytesPerSample, true)

  let offset = 44

  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index] ?? 0))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

function flattenChunks(chunks: Float32Array[]) {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const output = new Float32Array(totalLength)
  let offset = 0

  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }

  return output
}

function writeString(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index))
  }
}

export async function startAudioRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser does not support microphone recording.')
  }

  if (activeRecorder) {
    throw new Error('A recording is already in progress.')
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  })

  const AudioContextClass = window.AudioContext || (window as Window & {
    webkitAudioContext?: AudioContextConstructor
  }).webkitAudioContext

  if (!AudioContextClass) {
    stream.getTracks().forEach((track) => track.stop())
    throw new Error('This browser does not support the Web Audio API required for recording.')
  }

  const context = new AudioContextClass()
  await context.resume()

  const source = context.createMediaStreamSource(stream)
  const processor = context.createScriptProcessor(4096, 1, 1)
  const destination = context.createMediaStreamDestination()
  const chunks: Float32Array[] = []

  processor.onaudioprocess = (event) => {
    const channel = event.inputBuffer.getChannelData(0)
    chunks.push(new Float32Array(channel))
  }

  source.connect(processor)
  processor.connect(destination)

  activeRecorder = {
    context,
    destination,
    processor,
    source,
    stream,
    chunks,
    startTime: Date.now(),
  }
}

export async function stopAudioRecording() {
  if (!activeRecorder) {
    throw new Error('No recording is currently in progress.')
  }

  const { context, processor, source, stream, chunks, startTime } = activeRecorder
  activeRecorder = null

  processor.disconnect()
  source.disconnect()
  stream.getTracks().forEach((track) => track.stop())

  const wavBlob = encodeWav(flattenChunks(chunks), context.sampleRate)
  await context.close()

  return new File([wavBlob], `recording-${startTime}.wav`, { type: 'audio/wav' })
}

export async function cancelAudioRecording() {
  if (!activeRecorder) return

  const { context, processor, source, stream } = activeRecorder
  activeRecorder = null

  processor.disconnect()
  source.disconnect()
  stream.getTracks().forEach((track) => track.stop())
  await context.close()
}
