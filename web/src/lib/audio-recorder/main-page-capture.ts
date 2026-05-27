/**
 * Capture audio from the main page's Strudel AudioContext using a
 * ScriptProcessorNode as a transparent audio tap.
 *
 * Approach (from strudel-claude):
 *   destinationGain → ScriptProcessorNode → audioContext.destination
 * The ScriptProcessorNode captures raw PCM data AND passes it through
 * to speakers, so audio is never interrupted.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

let processorNode: ScriptProcessorNode | null = null;
let destinationGainNode: GainNode | null = null;
let chunks: Float32Array[][] = [[], []]; // [left, right]
let capturedSampleRate = 44100;

/**
 * Install the audio tap and start capturing PCM data.
 * Requires Strudel to have been played at least once (so AudioContext exists).
 * Returns true on success.
 */
export function installCapture(): string | null {
  if (processorNode) return null; // already installed

  // Get AudioContext from Strudel globals
  const getAudioContextFn = (window as any).getAudioContext;
  if (typeof getAudioContextFn !== "function") {
    return "Play audio first so the audio context is available";
  }

  const audioContext = getAudioContextFn() as AudioContext;
  if (!audioContext) {
    return "No audio context available";
  }

  // Get Superdough audio controller
  const getController = (window as any).getSuperdoughAudioController;
  if (typeof getController !== "function") {
    return "Audio controller not found";
  }

  const controller = getController();
  if (!controller?.output?.destinationGain) {
    return "destinationGain not found";
  }

  const destinationGain = controller.output.destinationGain as GainNode;
  destinationGainNode = destinationGain;
  capturedSampleRate = audioContext.sampleRate;

  // Reset chunks
  chunks = [[], []];

  // Create ScriptProcessorNode to capture raw PCM data
  const bufferSize = 4096;
  const processor = audioContext.createScriptProcessor(bufferSize, 2, 2);

  processor.onaudioprocess = (e) => {
    const left = new Float32Array(e.inputBuffer.getChannelData(0));
    const right = new Float32Array(e.inputBuffer.getChannelData(1));
    chunks[0].push(left);
    chunks[1].push(right);

    // Pass through to output (transparent — audio keeps playing)
    e.outputBuffer.getChannelData(0).set(left);
    e.outputBuffer.getChannelData(1).set(right);
  };

  // Insert processor in the audio chain:
  // destinationGain → processor → audioContext.destination
  try {
    destinationGain.disconnect();
    destinationGain.connect(processor);
    processor.connect(audioContext.destination);
  } catch {
    // Restore audio chain on failure so playback isn't broken
    try {
      processor.disconnect();
      destinationGain.disconnect();
      destinationGain.connect(audioContext.destination);
    } catch { /* ignore */ }
    destinationGainNode = null;
    return "Failed to connect recording chain";
  }

  processorNode = processor;
  return null; // success
}

/**
 * Stop capturing and return the raw PCM channels + sample rate.
 * Returns null if nothing was captured.
 */
export function stopCapture(): { left: Float32Array; right: Float32Array; sampleRate: number } | null {
  // Restore audio routing
  const getAudioContextFn = (window as any).getAudioContext;
  const audioContext = getAudioContextFn?.() as AudioContext | undefined;

  if (processorNode && destinationGainNode && audioContext) {
    try {
      processorNode.onaudioprocess = null;
      processorNode.disconnect();
      destinationGainNode.disconnect();
      destinationGainNode.connect(audioContext.destination);
    } catch {
      // Best-effort restore
    }
  }

  processorNode = null;

  // Merge chunks
  const mergeChunks = (ch: Float32Array[]): Float32Array => {
    const totalLength = ch.reduce((acc, c) => acc + c.length, 0);
    const result = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of ch) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  };

  const left = mergeChunks(chunks[0]);
  const right = mergeChunks(chunks[1]);
  chunks = [[], []];
  destinationGainNode = null;

  if (left.length === 0) return null;

  return { left, right, sampleRate: capturedSampleRate };
}

/**
 * Remove the processor and release resources without returning data.
 * Safe to call multiple times.
 */
export function uninstallCapture(): void {
  const getAudioContextFn = (window as any).getAudioContext;
  const audioContext = getAudioContextFn?.() as AudioContext | undefined;

  if (processorNode && destinationGainNode && audioContext) {
    try {
      processorNode.onaudioprocess = null;
      processorNode.disconnect();
      destinationGainNode.disconnect();
      destinationGainNode.connect(audioContext.destination);
    } catch { /* ignore */ }
  }

  processorNode = null;
  destinationGainNode = null;
  chunks = [[], []];
}
