import { editMessage } from "./telegram.js";
import { progressBar } from "./text.js";

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

export const PHASES = [
  { key: "check", icon: "🔗", label: "လင့်ခ် စစ်ဆေးနေသည်", pct: 8 },
  { key: "resolve", icon: "🌐", label: "မီဒီယာ ရင်းမြစ် ရှာဖွေနေသည်", pct: 20 },
  { key: "download", icon: "⬇️", label: "ဗီဒီယို ဒေါင်းလုဒ်လုပ်နေသည်", pct: 36 },
  { key: "transcribe", icon: "📝", label: "အသံမှ စာသား ပြောင်းနေသည်", pct: 62 },
  { key: "recap", icon: "🤖", label: "မြန်မာ Recap ရေးနေသည်", pct: 80 },
  { key: "voice", icon: "🔊", label: "မြန်မာသံ ဖန်တီးနေသည်", pct: 90 },
  { key: "finish", icon: "✨", label: "အပြီးသတ် ပြင်ဆင်နေသည်", pct: 97 },
];

export function renderProgress({ frame = 0, phaseIndex = 0, elapsedSec = 0 } = {}) {
  const phase = PHASES[Math.max(0, Math.min(PHASES.length - 1, phaseIndex))];
  const spin = SPINNER[Math.abs(frame) % SPINNER.length];
  return [
    "<b>🎬 မြန်မာ Recap ပြင်ဆင်နေသည်</b>",
    "",
    `${spin} ${phase.icon} ${phase.label}…`,
    `${progressBar(phase.pct)} ${phase.pct}%`,
    `⏱ ${elapsedSec}s`,
    "",
    "<i>ဗီဒီယို အရှည်ပေါ် မူတည်ပြီး ၁–၃ မိနစ် ကြာနိုင်သည်။</i>",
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
    this.running = false;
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

