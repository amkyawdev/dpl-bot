/**
 * Main entry point for edge-tts-universal (Node.js optimized).
 * 
 * This module provides the complete API surface for text-to-speech functionality
 * using Microsoft Edge's TTS service. It includes both Node.js-specific optimized
 * implementations and universal/isomorphic APIs for cross-platform compatibility.
 * 
 * Key features:
 * - Node.js optimized implementations with full feature set
 * - Proxy support for enterprise environments
 * - Comprehensive voice management
 * - Streaming and simple APIs
 * - Subtitle generation utilities
 * - Cross-platform compatibility layers
 * 
 * @example
 * ```typescript
 * import { EdgeTTS, listVoices, Communicate } from 'edge-tts-universal';
 * 
 * // Simple API
 * const tts = new EdgeTTS('Hello, world!', 'en-US-EmmaMultilingualNeural');
 * const result = await tts.synthesize();
 * 
 * // Streaming API
 * const communicate = new Communicate('Hello, world!');
 * for await (const chunk of communicate.stream()) {
 *   if (chunk.type === 'audio') {
 *     // Handle audio data
 *   }
 * }
 * 
 * // Voice management
 * const voices = await listVoices();
 * ```
 * 
 * @module MainEntry
 */

// Node.js-specific API (uses axios, Node.js crypto, etc.)
export { Communicate, CommunicateOptions } from './communicate.ts';
export { SubMaker } from './submaker.ts';
export { VoicesManager, listVoices } from './voices.ts';

// Simple API (works in both Node.js and browsers when using appropriate exports)
export { EdgeTTS, ProsodyOptions, WordBoundary, SynthesisResult, createVTT, createSRT, UniversalEdgeTTS } from './simple.ts';

// Universal/Isomorphic API (works in both Node.js and browsers)
export {
  IsomorphicCommunicate,
  IsomorphicCommunicateOptions
} from './isomorphic-communicate.ts';
export {
  IsomorphicVoicesManager,
  listVoices as listVoicesIsomorphic,
  FetchError
} from './isomorphic-voices.ts';
export { IsomorphicDRM } from './isomorphic-drm.ts';

// Simple isomorphic API
export {
  IsomorphicEdgeTTS,
  ProsodyOptions as IsomorphicProsodyOptions,
  WordBoundary as IsomorphicWordBoundary,
  SynthesisResult as IsomorphicSynthesisResult,
  createVTT as createVTTIsomorphic,
  createSRT as createSRTIsomorphic
} from './isomorphic-simple.ts';

// Universal aliases (preferred naming)
export {
  IsomorphicCommunicate as UniversalCommunicate,
  IsomorphicCommunicateOptions as UniversalCommunicateOptions
} from './isomorphic-communicate.ts';
export {
  IsomorphicVoicesManager as UniversalVoicesManager,
  listVoices as listVoicesUniversal,
  FetchError as UniversalFetchError
} from './isomorphic-voices.ts';
export { IsomorphicDRM as UniversalDRM } from './isomorphic-drm.ts';
export {
  IsomorphicEdgeTTS as UniversalEdgeTTS_Isomorphic,
  ProsodyOptions as UniversalProsodyOptions_Isomorphic,
  WordBoundary as UniversalWordBoundary_Isomorphic,
  SynthesisResult as UniversalSynthesisResult_Isomorphic,
  createVTT as createVTTUniversal_Isomorphic,
  createSRT as createSRTUniversal_Isomorphic
} from './isomorphic-simple.ts';

// Browser-specific API (uses native browser APIs only)
export {
  EdgeTTSBrowser,
  ProsodyOptions as BrowserProsodyOptions,
  WordBoundary as BrowserWordBoundary,
  SynthesisResult as BrowserSynthesisResult,
  createVTT as createVTTBrowser,
  createSRT as createSRTBrowser
} from './browser.ts';

// Common types and exceptions
export * from './exceptions.ts';
export * from './types.ts'; 