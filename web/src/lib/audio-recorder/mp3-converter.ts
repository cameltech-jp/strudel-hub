/**
 * WebM to MP3 conversion using mediabunny WASM encoder.
 */

import {
  Input,
  ALL_FORMATS,
  BlobSource,
  Output,
  BufferTarget,
  Mp3OutputFormat,
  canEncodeAudio,
  Conversion,
} from "mediabunny";
import { registerMp3Encoder } from "@mediabunny/mp3-encoder";

let mp3EncoderRegistered = false;

async function ensureMp3Encoder() {
  if (mp3EncoderRegistered) return;
  if (!(await canEncodeAudio("mp3"))) {
    registerMp3Encoder();
  }
  mp3EncoderRegistered = true;
}

/**
 * Convert a WebM audio data URL to an MP3 Blob.
 * @throws if conversion fails or produces no output
 */
export async function convertWebmToMp3(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  const webmBlob = await response.blob();

  if (webmBlob.size < 100) {
    throw new Error("Recording produced no audio");
  }

  await ensureMp3Encoder();

  const input = new Input({
    source: new BlobSource(webmBlob),
    formats: ALL_FORMATS,
  });
  const output = new Output({
    format: new Mp3OutputFormat(),
    target: new BufferTarget(),
  });

  const conversion = await Conversion.init({ input, output });
  await conversion.execute();

  const mp3Buffer = (output.target as BufferTarget).buffer;
  if (!mp3Buffer) {
    throw new Error("MP3 conversion produced no output");
  }

  return new Blob([mp3Buffer], { type: "audio/mpeg" });
}
