import { editMessage } from "./telegram.js";
import { progressBar } from "./text.js";

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

export const PHASES = [
  { key: "link", icon: "🔗", label: "I got your link.", pct: 6 },
  { key: "study", icon: "🎬", label: "I'm starting to study that movie.", pct: 22 },
  { key: "recap", icon: "✍️", label: "I am writing a Recap.", pct: 55 },
  { key: "srt", icon: "📄", label: "{title} recap.srt", pct: 70 },
  { key: "tts", icon: "🔊", label: "Text to speech conversion", pct: 84 },
  { key: "mp3", icon: "🎵", label: "{title} tts.mp3", pct: 95 },
];

export function renderProgress({ frame = 0, phaseIndex = 0, elapsedSec = 0, title = "" } = {}) {
  const phase = PHASES[Math.max(0, Math.min(PHASES.length - 1, phaseIndex))];
  const spin = SPINNER[Math.abs(frame) % SPINNER.length];
  const name = title || "movie";
  const label = phase.label.replace("{title}", name);
  return [
    "<b>🎬 Processing your movie</b>",
    "",
    `${spin} ${phase.icon} ${label}`,
    `${progressBar(phase.pct)} ${phase.pct}%`,
    `⏱ ${elapsedSec}s`,
  ].join("\n");
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class Progress {
  constructor(env, chatId, messageId, { intervalMs = 4000, now = () => Date.now() } = {}) {
    this.env = env;
    this.chatId = chatId;
    this.messageId = messageId;
    this.intervalMs = intervalMs;
    this.now = now;
    this.startedAt = now();
    this.frame = 0;
    this.phaseIndex = 0;
    this.title = "";
    this.running = false;
  }

  setTitle(title) {
    if (title) this.title = title;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.loop().catch((err) => console.error("progress loop failed:", err?.message || err));
  }

  setPhase(key) {
    const index = PHASES.findIndex((p) => p.key === key);
    if (index >= 0) this.phaseIndex = index;
  }

  async loop() {
    while (this.running) {
      await this.tick();
      if (!this.running) break;
      await sleep(this.intervalMs);
    }
  }

  async tick() {
    if (!this.running) return;
    this.frame += 1;
    const elapsedSec = Math.round((this.now() - this.startedAt) / 1000);
    const text = renderProgress({
      frame: this.frame,
      phaseIndex: this.phaseIndex,
      elapsedSec,
      title: this.title,
    });
    try {
      await editMessage(this.env, this.chatId, this.messageId, text);
    } catch (err) {
      console.error("progress edit failed:", err?.description || err?.message);
    }
  }

  async stop(finalText) {
    this.running = false;
    try {
      await editMessage(this.env, this.chatId, this.messageId, finalText);
    } catch (err) {
      console.error("progress stop failed:", err?.description || err?.message);
    }
  }
}

