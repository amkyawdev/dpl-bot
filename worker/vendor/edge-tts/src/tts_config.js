import { ValueError } from "./exceptions.js";
/**
 * Configuration class for TTS synthesis parameters.
 * Handles voice name normalization and parameter validation.
 * 
 * @example
 * ```typescript
 * const config = new TTSConfig({
 *   voice: 'en-US-EmmaMultilingualNeural',
 *   rate: '+20%',
 *   volume: '+10%',
 *   pitch: '+5Hz'
 * });
 * ```
 */ export class TTSConfig {
  voice;
  rate;
  volume;
  pitch;
  /**
   * Creates a new TTSConfig instance with the specified parameters.
   * 
   * @param options - Configuration options
   * @param options.voice - Voice name (supports both short and full formats)
   * @param options.rate - Speech rate adjustment (default: "+0%")
   * @param options.volume - Volume adjustment (default: "+0%") 
   * @param options.pitch - Pitch adjustment (default: "+0Hz")
   * @throws {ValueError} If any parameter has an invalid format
   */ constructor({ voice, rate = "+0%", volume = "+0%", pitch = "+0Hz" }){
    this.voice = voice;
    this.rate = rate;
    this.volume = volume;
    this.pitch = pitch;
    this.validate();
  }
  validate() {
    // Voice validation and transformation
    const match = /^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$/.exec(this.voice);
    if (match) {
      const [, lang] = match;
      let [, , region, name] = match;
      if (name.includes('-')) {
        const parts = name.split('-');
        region += `-${parts[0]}`;
        name = parts[1];
      }
      this.voice = `Microsoft Server Speech Text to Speech Voice (${lang}-${region}, ${name})`;
    }
    TTSConfig.validateStringParam("voice", this.voice, /^Microsoft Server Speech Text to Speech Voice \(.+,.+\)$/);
    TTSConfig.validateStringParam("rate", this.rate, /^[+-]\d+%$/);
    TTSConfig.validateStringParam("volume", this.volume, /^[+-]\d+%$/);
    TTSConfig.validateStringParam("pitch", this.pitch, /^[+-]\d+Hz$/);
  }
  static validateStringParam(paramName, paramValue, pattern) {
    if (typeof paramValue !== 'string') {
      throw new TypeError(`${paramName} must be a string`);
    }
    if (!pattern.test(paramValue)) {
      throw new ValueError(`Invalid ${paramName} '${paramValue}'.`);
    }
  }
}
//# sourceMappingURL=tts_config.js.map