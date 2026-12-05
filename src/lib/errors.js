export class UserError extends Error {
  constructor(message, code = "USER_ERROR") {
    super(message);
    this.name = "UserError";
    this.code = code;
  }
}

const FALLBACK = "တစ်ခုခု မှားယွင်းသွားပါသည်။ ခဏနေပြီး ပြန်ကြိုးစားပါ။";

export function toUserMessage(err) {
  if (err instanceof UserError) return err.message;
  console.error("unhandled:", err?.stack || err);
  return FALLBACK;
}
