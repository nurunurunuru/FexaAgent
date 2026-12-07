import React, { useEffect, useRef, useState } from "react";
import { Bot, Mic2, Phone, Volume2, VolumeX, X } from "lucide-react";

/* ====== DEMO CONVERSATION (nijer moto change korben) ====== */
const SCRIPT = [
  { who: "ai", text: "Hello, I am the representative from Fexa Agent. How can I help you?" },
  { who: "user", text: "Hi, I want a hoodie. How much is the price?" },
  { who: "ai", text: "Sure! Our classic hoodie is 1,200 taka. It comes in black, grey and navy, in sizes small to extra large." },
  { who: "user", text: "Oh nice. Can I get it in black, size large?" },
  { who: "ai", text: "Yes, black in large is in stock. I can place the order right now. May I have your name and delivery address?" },
  { who: "user", text: "Sure, it's Rahim, and I live in Dhanmondi, Dhaka." },
  { who: "ai", text: "Thank you, Rahim! Your order is confirmed. You'll get it within two days, and I'll send the details on WhatsApp. Anything else?" },
  { who: "user", text: "No, that's all. Thanks!" },
  { who: "ai", text: "My pleasure! Have a wonderful day." },
];

const synth =
  typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : null;

let hasGreeted = false; // page e ek-ta widget-i auto demo cholabe
let widgetCounter = 0;

/* ---------- voice (agey jeta use korechhilen, ei-ta-i) ---------- */
let cachedVoice = null;
const pickVoice = () => {
  if (!synth) return null;
  if (cachedVoice) return cachedVoice;
  const voices = synth.getVoices();
  if (!voices.length) return null;
  const en = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
  const prefs = [
    /Natural|Neural/i,
    /Google US English/i,
    /Samantha|Ava|Allison|Serena/i,
    /Aria|Jenny|Zira/i,
  ];
  for (const p of prefs) {
    const v = en.find((x) => p.test(x.name));
    if (v) return (cachedVoice = v);
  }
  return (cachedVoice = en[0] || null);
};

// customer er jonno male voice (thakle), na thakle null -> same voice, deep pitch
const pickMaleVoice = () => {
  if (!synth) return null;
  const en = synth.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
  return (
    en.find((x) => /Natural.*(Guy|Davis|Ryan|Eric|Andrew|Brian)/i.test(x.name)) ||
    en.find((x) => /Guy|Davis|Ryan|Eric|Andrew|Brian|Daniel|Alex|Fred|Tom|David|Mark|Male/i.test(x.name)) ||
    null
  );
};

const fmt = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const waitForVoices = async () => {
  if (!synth) return;
  for (let i = 0; i < 10 && !synth.getVoices().length; i++) await wait(100);
};

const VoiceWidget = () => {
  const bars = Array.from({ length: 30 });
  const id = useRef(++widgetCounter);

  const rootRef = useRef(null);
  const ownsGreeting = useRef(false);
  const mutedRef = useRef(false);
  const callRef = useRef(false);
  const runRef = useRef(0); // protibar notun call = notun runId, purono ta ap-ni bondho

  const [speaker, setSpeaker] = useState("idle"); // idle | ai | user
  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [caption, setCaption] = useState(null);

  useEffect(() => {
    if (!inCall) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [inCall]);

  /* ---------- ekta line bola: sentence-by-sentence, ek-ta shesh hole arek-ta ---------- */
  const speakLine = (line, run) =>
    new Promise((resolve) => {
      const alive = () => run === runRef.current && callRef.current;

      // muted ba voice na thakle: text dekhabe, porar moto somoy dibe
      if (!synth || mutedRef.current) {
        return setTimeout(resolve, Math.min(5000, 800 + line.text.length * 50));
      }

      const parts = (line.text.match(/[^.!?]+[.!?]*/g) || [line.text])
        .map((p) => p.trim())
        .filter(Boolean);
      const isAi = line.who === "ai";
      const voice = isAi ? pickVoice() : pickMaleVoice() || pickVoice();
      const sameVoice = !isAi && voice === pickVoice();

      let i = 0;
      const next = () => {
        if (!alive()) return resolve();
        if (i >= parts.length) return resolve();
        const part = parts[i++];
        const u = new SpeechSynthesisUtterance(part);
        if (voice) u.voice = voice;
        u.lang = "en-US";
        const excited = part.endsWith("!");
        const question = part.endsWith("?");
        if (isAi) {
          u.rate = 1.02;
          u.pitch = 1.05 + (excited ? 0.08 : 0) + (question ? 0.06 : 0);
        } else {
          u.rate = 1.05;
          u.pitch = (sameVoice ? 0.7 : 0.95) + (question ? 0.06 : 0);
        }
        let done = false;
        const go = () => {
          if (done) return;
          done = true;
          setTimeout(next, 120);
        };
        u.onend = go;
        u.onerror = go;
        synth.speak(u);
      };

      synth.cancel(); // agey kono atke thakle porishkar
      setTimeout(next, 60); // cancel er por chhoto gap, noile Chrome e line hariye jay
    });

  /* ---------- pura demo ---------- */
  const runCall = async () => {
    const run = ++runRef.current;
    callRef.current = true;
    setSeconds(0);
    setInCall(true);
    setCaption(null);
    setSpeaker("idle");

    await waitForVoices();

    for (let i = 0; i < SCRIPT.length; i++) {
      if (run !== runRef.current || !callRef.current) return;
      const line = SCRIPT[i];
      setSpeaker(line.who);
      setCaption(line);
      await speakLine(line, run);
      if (run !== runRef.current || !callRef.current) return;
      setSpeaker("idle");
      await wait(line.who === "ai" ? 380 : 300); // manusher moto chhoto pause
    }
    if (run === runRef.current) finish(false);
  };

  function finish(clear = true) {
    callRef.current = false;
    runRef.current += 1;
    if (synth) synth.cancel();
    setInCall(false);
    setSpeaker("idle");
    if (clear) setCaption(null);
    setSeconds(0);
  }

  const startCall = () => {
    window.dispatchEvent(new CustomEvent("fexa-voice-start", { detail: id.current }));
    if (synth) synth.cancel();
    runCall();
  };

  /* mic button: demo abar shuru */
  const onMic = () => startCall();

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next && synth) synth.cancel(); // ei line er voice thambe, caption cholbe
  };

  /* ---------- section screen e ashle ekbar auto shuru ---------- */
  useEffect(() => {
    if (!rootRef.current) return undefined;
    synth?.getVoices();
    const onVoices = () => { cachedVoice = null; };
    synth?.addEventListener?.("voiceschanged", onVoices);

    const onOtherStart = (e) => {
      if (e.detail !== id.current && callRef.current) finish();
    };
    window.addEventListener("fexa-voice-start", onOtherStart);

    let visible = false;
    const tryGreet = () => {
      if (!visible || hasGreeted || callRef.current) return;
      hasGreeted = true;
      ownsGreeting.current = true;
      startCall();
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && navigator.userActivation?.hasBeenActive) tryGreet();
        if (!visible && callRef.current) finish(); // screen theke soriye gele thame
      },
      { threshold: 0.5 }
    );
    observer.observe(rootRef.current);

    // browser autoplay policy: prothom click/key er por
    const onFirst = () => tryGreet();
    window.addEventListener("pointerdown", onFirst, { once: true });
    window.addEventListener("keydown", onFirst, { once: true });

    return () => {
      observer.disconnect();
      synth?.removeEventListener?.("voiceschanged", onVoices);
      window.removeEventListener("fexa-voice-start", onOtherStart);
      window.removeEventListener("pointerdown", onFirst);
      window.removeEventListener("keydown", onFirst);
      callRef.current = false;
      runRef.current += 1;
      if (synth) synth.cancel();
      if (ownsGreeting.current) hasGreeted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ager CSS er class gulo-i use hocche: phase-speaking (shobuj), phase-listening (nil) */
  const phase = speaker === "ai" ? "speaking" : speaker === "user" ? "listening" : inCall ? "thinking" : "idle";
  const live = speaker !== "idle";

  const statusText =
    speaker === "ai"
      ? "Fexa AI is speaking..."
      : speaker === "user"
      ? "Customer is speaking..."
      : inCall
      ? "..."
      : "Tap the mic to hear a demo call";

  return (
    <div className="voice-widget" ref={rootRef}>
      <div className="voice-widget-header">
        <div className="voice-agent-info">
          <div className="voice-agent-avatar">
            <Bot size={22} />
          </div>
          <div>
            <strong>Fexa AI</strong>
            <span>{inCall ? "On call" : "Online"}</span>
          </div>
        </div>
        <button className="voice-close" aria-label="Close" onClick={() => finish()}>
          <X size={18} />
        </button>
      </div>

      <div className="voice-widget-body">
        <div className={`voice-avatar-large phase-${phase}`}>
          <Bot size={42} />
        </div>

        <div className="voice-agent-name">
          <h3>Fexa AI</h3>
          <span>AI Voice Assistant</span>
        </div>

        <div className="voice-timer">{fmt(seconds)}</div>

        <div className={`voice-waveform phase-${phase} ${live ? "is-live" : ""}`}>
          {bars.map((_, index) => (
            <span key={index} />
          ))}
        </div>

        <div className="voice-status">
          <Volume2 size={15} />
          <span>{statusText}</span>
        </div>

        <div className="voice-caption" aria-live="polite">
          {caption && (
            <p key={caption.text} className={`voice-line ${caption.who}`}>
              <b>{caption.who === "ai" ? "Fexa AI" : "Customer"}</b>
              {caption.text}
            </p>
          )}
        </div>
      </div>

      <div className="voice-widget-controls">
        <button className="voice-control" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>

        <button
          className={`voice-control voice-main-control ${speaker === "user" ? "is-listening" : ""}`}
          onClick={onMic}
          aria-label="Play demo call"
        >
          <Mic2 size={22} />
        </button>

        <button className="voice-control voice-end" onClick={() => finish()} aria-label="End call">
          <Phone size={18} />
        </button>
      </div>
    </div>
  );
};

export default VoiceWidget;