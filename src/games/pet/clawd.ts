export type Mood =
  | "idle"
  | "notice"
  | "relax"
  | "pet"
  | "pinch"
  | "cradle"
  | "drowsy"
  | "sleep"
  | "surprise"
  | "cry"
  | "dance"
  | "content";
export type Activity = "rest" | "invite" | "play";

export class Clawd {
  mood: Mood = "idle";
  activity: Activity = "rest";
  trust = 0;
  agitation = 0;
  lastInteraction: number;
  private until = 0;
  private heldSince: number | null = null;
  private cradledSince: number | null = null;
  private nextInvitation: number;
  private lastStroke = -Infinity;
  private lastTap = -Infinity;
  private lastNotice = -Infinity;
  private soothing = 0;
  private sleepyStrokes: number[] = [];
  private playCount = 0;

  constructor(now = 0) {
    this.lastInteraction = now;
    this.nextInvitation = now + 6000;
  }

  private react(mood: Mood, now: number, duration: number) {
    this.mood = mood;
    this.until = now + duration;
    this.lastInteraction = now;
    this.nextInvitation = now + 8000;
  }

  notice(now: number) {
    if (
      this.heldSince !== null ||
      this.cradledSince !== null ||
      this.mood !== "idle" ||
      now - this.lastNotice < 3000
    )
      return;
    this.lastNotice = now;
    // Noticing a hand does not count as affection or reset the sleep timer.
    this.mood = "notice";
    this.until = now + 650;
  }

  private soften(now: number) {
    this.soothing++;
    if (this.agitation > 0) {
      // Fear settles before affection grows, rather than flipping straight to love.
      if (this.soothing >= 2) {
        this.agitation--;
        this.soothing = 0;
      }
      this.activity = "rest";
      this.react(
        this.agitation >= 3 ? "cry" : this.agitation ? "notice" : "relax",
        now,
        1400,
      );
      return;
    }
    this.trust = Math.min(8, this.trust + 0.5);
    this.react(
      this.soothing === 1
        ? "notice"
        : this.soothing < 3
          ? "relax"
          : this.trust < 3
            ? "pet"
            : "content",
      now,
      1300,
    );
  }

  stroke(now: number, gentle = true) {
    if (
      this.heldSince !== null ||
      this.cradledSince !== null ||
      now - this.lastStroke < 280
    )
      return;
    const gap = now - this.lastStroke;
    this.lastStroke = now;
    if (gap > 3500) this.soothing = 0;
    if (!gentle) {
      this.soothing = 0;
      this.trust = Math.max(0, this.trust - 0.5);
      this.agitation = Math.min(4, this.agitation + 1);
      this.activity = "rest";
      this.react(this.agitation >= 3 ? "cry" : "surprise", now, 1600);
      return;
    }
    if (this.mood === "sleep" || this.mood === "drowsy") {
      this.sleepyStrokes = this.sleepyStrokes.filter(
        (time) => now - time < 2400,
      );
      this.sleepyStrokes.push(now);
      if (this.sleepyStrokes.length < 3) return;
      this.sleepyStrokes = [];
      this.react("notice", now, 900);
      return;
    }
    // Stroking remains soothing even when Clawd is inviting play; tapping answers play.
    this.activity = "rest";
    this.soften(now);
  }

  tap(now: number) {
    if (this.heldSince !== null || this.cradledSince !== null) return;
    if (this.activity === "invite" || this.activity === "play") {
      this.activity = "play";
      this.playCount++;
      if (this.playCount >= 4) {
        this.activity = "rest";
        this.playCount = 0;
        this.react("content", now, 2200);
      } else this.react("dance", now, 1600);
      return;
    }
    const repeated = now - this.lastTap < 1000;
    this.lastTap = now;
    this.soothing = 0;
    if (repeated) this.agitation = Math.min(4, this.agitation + 1);
    this.react(
      this.agitation >= 3 ? "cry" : repeated ? "surprise" : "notice",
      now,
      900,
    );
  }

  lift(now: number) {
    if (this.heldSince !== null || this.cradledSince !== null) return;
    this.heldSince = now;
    this.soothing = 0;
    this.activity = "rest";
    this.react("pinch", now, 0);
  }

  cradle(now: number) {
    if (this.heldSince !== null || this.cradledSince !== null) return;
    this.cradledSince = now;
    this.activity = "rest";
    this.react("cradle", now, 0);
  }

  release(now: number, gentle = true) {
    const held = this.heldSince,
      cradled = this.cradledSince;
    if (held === null && cradled === null) return;
    this.heldSince = this.cradledSince = null;
    if (cradled !== null && gentle && now - cradled >= 1200) {
      this.soften(now);
    } else if (held !== null && (now - held > 4500 || !gentle)) {
      this.soothing = 0;
      this.agitation = Math.min(4, this.agitation + 2);
      this.react("cry", now, 2600);
    } else this.react(this.agitation ? "notice" : "idle", now, 700);
  }

  cancel(now: number) {
    this.heldSince = this.cradledSince = null;
    this.activity = "rest";
    this.react(
      this.agitation >= 3 ? "cry" : this.agitation ? "notice" : "idle",
      now,
      0,
    );
  }

  tick(now: number): Mood {
    if (this.heldSince !== null) return (this.mood = "pinch");
    if (this.cradledSince !== null) return (this.mood = "cradle");
    if (now < this.until) return this.mood;
    const quiet = now - this.lastInteraction;
    this.activity = "rest";
    // Affection fades into a relaxed pose before returning to idle.
    if ((this.mood === "pet" || this.mood === "content") && quiet < 2800)
      return (this.mood = "relax");
    if (this.mood === "relax" && quiet < 2800) return this.mood;
    if (quiet >= 25000) this.mood = "sleep";
    else if (quiet >= 15000) this.mood = "drowsy";
    else if (now >= this.nextInvitation && this.agitation === 0) {
      this.activity = "invite";
      this.playCount = 0;
      this.mood = "dance";
      this.until = now + 2500;
      this.nextInvitation = now + 14000;
    } else this.mood = "idle";
    return this.mood;
  }
}
