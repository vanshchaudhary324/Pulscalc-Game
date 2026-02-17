import { useEffect, useRef, useState } from "react";

type Mode = "Chill" | "Ranked";

type Level = {
  name: string;
  targetScore: number;
  timeLimit: number;
  difficulty: "Easy" | "Medium" | "Hard";
  color: string;
  modifier: string;
};

type Equation = {
  prompt: string;
  answer: number;
};

const levels: Level[] = [
  {
    name: "Orbit Warmup",
    targetScore: 500,
    timeLimit: 45,
    difficulty: "Easy",
    color: "from-emerald-400 to-teal-500",
    modifier: "+/- under 20; bonus for accuracy streaks.",
  },
  {
    name: "Nebula Blitz",
    targetScore: 900,
    timeLimit: 40,
    difficulty: "Medium",
    color: "from-indigo-500 to-purple-600",
    modifier: "x and / gauntlet; speed bonus <1.5 s.",
  },
  {
    name: "Quantum Surge",
    targetScore: 1400,
    timeLimit: 35,
    difficulty: "Hard",
    color: "from-rose-500 to-amber-500",
    modifier: "Parentheses and multi-step combos.",
  },
];

const tips = [
  "Chunk the expression into two-step bursts to avoid stalls.",
  "Hold a 1.5s rhythm - tempo beats panic for combos.",
  "Bank five perfect answers to earn bonus time and glow effects.",
];

const roadmap = [
  { title: "Prototype", detail: "Equation generator, HUD, and timer loop." },
  { title: "Systems", detail: "Combo streaks, sound cues, persistent scores." },
  { title: "Arenas", detail: "Animated gradients, particle feedback, announcer VO." },
  { title: "Polish", detail: "Accessibility options, ghost replays, daily challenges." },
];

const optimization = [
  "Pre-generate a queue of equations to prevent hitches mid-run.",
  "Throttle localStorage writes - persist runs only when they end.",
  "Use requestAnimationFrame for combo glow pulses, not intervals.",
];

const randomInt = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const buildEquation = (level: Level): Equation => {
  if (level.difficulty === "Easy") {
    const a = randomInt(1, 20);
    const b = randomInt(1, 20);
    const op = Math.random() > 0.5 ? "+" : "-";
    return { prompt: `${a} ${op} ${b}`, answer: op === "+" ? a + b : a - b };
  }

  if (level.difficulty === "Medium") {
    const op = Math.random() > 0.5 ? "*" : "/";
    if (op === "*") {
      const a = randomInt(3, 14);
      const b = randomInt(3, 12);
      return { prompt: `${a} * ${b}`, answer: a * b };
    }
    const divisor = randomInt(2, 12);
    const quotient = randomInt(2, 12);
    return { prompt: `${divisor * quotient} / ${divisor}`, answer: quotient };
  }

  const ops = ["+", "-", "*"] as const;
  const pick = () => ops[randomInt(0, ops.length - 1)];
  const a = randomInt(10, 40);
  const b = randomInt(2, 15);
  const c = randomInt(2, 9);
  const op1 = pick();
  const op2 = pick();
  const calc = (x: number, op: (typeof ops)[number], y: number) => {
    if (op === "+") return x + y;
    if (op === "-") return x - y;
    return x * y;
  };
  return {
    prompt: `(${a} ${op1} ${b}) ${op2} ${c}`,
    answer: calc(calc(a, op1, b), op2, c),
  };
};

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = Math.max(0, seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
};

export function App() {
  const [mode, setMode] = useState<Mode>("Chill");
  const [levelIndex, setLevelIndex] = useState(0);
  const [equation, setEquation] = useState<Equation>(() => buildEquation(levels[0]));
  const [input, setInput] = useState("");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(levels[0].timeLimit);
  const [status, setStatus] = useState<"ready" | "running" | "victory" | "gameover">("ready");
  const [log, setLog] = useState<string[]>([]);
  const [streakSeconds, setStreakSeconds] = useState(0);
  const [records, setRecords] = useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem("pulsecalc-records") ?? "[]");
    } catch {
      return [];
    }
  });

  const timerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const level = levels[levelIndex];

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("pulsecalc-records", JSON.stringify(records));
  }, [records]);

  useEffect(() => {
    const nextLevel = levels[levelIndex];
    setEquation(buildEquation(nextLevel));
    setInput("");
    setScore(0);
    setCombo(0);
    setTimeLeft(nextLevel.timeLimit);
    setStatus("ready");
    setLog([]);
    setStreakSeconds(0);
  }, [levelIndex]);

  useEffect(() => {
    if (status !== "running") {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerRef.current!);
          setStatus("gameover");
          return 0;
        }
        return prev - 1;
      });
      setStreakSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [status]);

  const startRun = () => {
    setScore(0);
    setCombo(0);
    setLog([]);
    setStatus("running");
    setTimeLeft(level.timeLimit);
    setEquation(buildEquation(level));
    setInput("");
    setStreakSeconds(0);
    inputRef.current?.focus();
  };

  const submitAnswer = () => {
    if (status !== "running") return;

    const trimmed = input.trim();
    if (!trimmed) return;

    const numeric = Number(trimmed);
    const correct = numeric === equation.answer;
    let nextScore = score;

    if (correct) {
      const newCombo = combo + 1;
      const base = 100;
      const timeBonus = Math.max(0, 3 - streakSeconds) * 25;
      const comboBonus = newCombo * 15;
      const levelBoost =
        level.difficulty === "Medium" ? 1.15 : level.difficulty === "Hard" ? 1.35 : 1;
      const modeBoost = mode === "Ranked" ? 1.2 : 1;
      const gain = Math.round((base + timeBonus + comboBonus) * levelBoost * modeBoost);

      nextScore = score + gain;
      setScore(nextScore);
      setCombo(newCombo);
      setLog((prev) => [`[OK] ${equation.prompt} (+${gain})`, ...prev].slice(0, 6));

      if (newCombo % 5 === 0) {
        setTimeLeft((prev) => prev + 5);
        setLog((prev) => ["[STREAK] Hyper streak! +5s", ...prev].slice(0, 6));
      }
    } else {
      const penalty = 150;
      nextScore = Math.max(0, score - penalty);
      setScore(nextScore);
      setCombo(0);
      setLog((prev) => [`[MISS] ${equation.prompt} (-${penalty})`, ...prev].slice(0, 6));

      if (mode === "Ranked") {
        setTimeLeft((prev) => Math.max(0, prev - 3));
        setLog((prev) => ["[TIME] Focus! -3s", ...prev].slice(0, 6));
      }
    }

    setInput("");
    setStreakSeconds(0);

    if (correct && nextScore >= level.targetScore) {
      setStatus("victory");
      setLog((prev) => [`[WIN] Cleared ${level.name}!`, ...prev].slice(0, 6));
      if (mode === "Ranked") {
        setRecords((prev) => [...prev, nextScore].sort((a, b) => b - a).slice(0, 5));
      }
      return;
    }

    setEquation(buildEquation(level));
  };

  const comboGlow = combo >= 4 && status === "running";

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10 lg:px-12">
        <header className="rounded-[2.75rem] border border-white/10 bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 p-10 shadow-2xl">
          <p className="text-xs uppercase tracking-[0.5em] text-indigo-300">PulseCalc</p>
          <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-4xl font-semibold text-white sm:text-5xl">Calculation Arena</h1>
              <p className="mt-4 max-w-2xl text-sm text-slate-300">
                Snap through neon-lit equations, chain combos, and unlock ranked tiers in this
                rapid-fire mental math gauntlet.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {(["Chill", "Ranked"] as Mode[]).map((label) => (
                <button
                  key={label}
                  onClick={() => {
                    setMode(label);
                    setStatus("ready");
                    setCombo(0);
                    setScore(0);
                  }}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                    mode === label
                      ? "bg-white text-slate-900"
                      : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                onClick={startRun}
                className="rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:bg-indigo-400"
              >
                {status === "running" ? "Restart" : "Start"}
              </button>
            </div>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-white/5 bg-black/40 p-4 text-sm">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Status</p>
              <p className="mt-2 text-2xl font-semibold text-white capitalize">{status}</p>
            </div>
            <div className="rounded-2xl border border-white/5 bg-black/40 p-4 text-sm">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Timer</p>
              <p className="mt-2 text-2xl font-semibold text-white">{formatTime(timeLeft)}</p>
            </div>
            <div className="rounded-2xl border border-white/5 bg-black/40 p-4 text-sm">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Score</p>
              <p className="mt-2 text-2xl font-semibold text-white">{score}</p>
            </div>
            <div className="rounded-2xl border border-white/5 bg-black/40 p-4 text-sm">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Combo</p>
              <p className={`mt-2 text-2xl font-semibold ${comboGlow ? "text-emerald-300" : "text-white"}`}>
                {combo}x
              </p>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <article className="rounded-[2.5rem] border border-white/10 bg-slate-900/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Current Level</p>
                <h2 className="text-3xl font-semibold text-white">{level.name}</h2>
                <p className="mt-2 text-sm text-slate-300">{level.modifier}</p>
              </div>
              <div className="text-right text-xs text-white/80">
                <p className="rounded-full border border-white/10 px-4 py-1">
                  Goal {level.targetScore} pts
                </p>
                <p className="mt-2 rounded-full border border-white/10 px-4 py-1">
                  {level.difficulty}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-[1.75rem] border border-white/10 bg-slate-950/60 p-6">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Equation</p>
              <div
                className={`mt-4 flex flex-col gap-4 rounded-2xl border border-indigo-400/40 bg-indigo-400/10 p-6 text-center ${
                  comboGlow ? "ring-2 ring-emerald-400/50" : ""
                }`}
              >
                <p className="text-4xl font-semibold text-white">{equation.prompt}</p>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => event.key === "Enter" && submitAnswer()}
                  placeholder="Type your answer"
                  className="rounded-2xl border border-white/10 bg-black/50 p-4 text-center text-2xl font-semibold text-white outline-none focus:border-white/40"
                />
                <button
                  onClick={submitAnswer}
                  className="rounded-full bg-emerald-400/90 px-6 py-3 text-sm font-semibold text-slate-900 shadow-lg shadow-emerald-900/40 transition hover:bg-emerald-300"
                >
                  Submit
                </button>
                {status === "victory" && (
                  <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-100">
                    <p className="text-lg font-semibold text-white">Level Cleared!</p>
                    <p>
                      {score} pts - peak combo {combo}x
                    </p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button
                        onClick={startRun}
                        className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white"
                      >
                        Replay Level
                      </button>
                      <button
                        onClick={() => setLevelIndex((prev) => (prev + 1) % levels.length)}
                        className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-900"
                      >
                        Next Level
                      </button>
                    </div>
                  </div>
                )}
                {status === "gameover" && (
                  <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-sm text-rose-100">
                    <p className="text-lg font-semibold text-white">Time Up!</p>
                    <p>Recalibrate and relaunch the level.</p>
                    <button
                      onClick={startRun}
                      className="mt-3 rounded-full border border-white/30 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Try Again
                    </button>
                  </div>
                )}
              </div>
            </div>
          </article>

          <article className="space-y-6">
            <div className="rounded-[2rem] border border-white/10 bg-slate-900/70 p-6">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Battle Log</p>
              <ul className="mt-4 space-y-2 text-sm text-slate-200">
                {log.length === 0 && <li className="text-slate-500">Start a run to populate events.</li>}
                {log.map((entry, idx) => (
                  <li
                    key={`${entry}-${idx}`}
                    className="rounded-xl border border-white/5 bg-black/40 px-4 py-2"
                  >
                    {entry}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[2rem] border border-white/10 bg-slate-900/70 p-6">
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">High Scores</p>
              <ol className="mt-4 space-y-2 text-sm text-slate-200">
                {records.length === 0 && <li className="text-slate-500">No ranked runs logged yet.</li>}
                {records.map((value, idx) => (
                  <li
                    key={`${value}-${idx}`}
                    className="flex justify-between rounded-xl border border-white/5 bg-black/40 px-4 py-2"
                  >
                    <span>#{idx + 1}</span>
                    <span>{value} pts</span>
                  </li>
                ))}
              </ol>
            </div>
          </article>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <article className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-900 to-indigo-950 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Scoring Model</p>
            <h3 className="mt-2 text-2xl font-semibold text-white">Combo Mathematics</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-200">
              <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
                Base 100 pts + time bonus (max 75) + combo bonus (15 x streak).
              </li>
              <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
                Every 5th correct answer grants +5 s and neon bloom feedback.
              </li>
              <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
                Ranked mode runs a x1.2 multiplier but mistakes cut 3 s.
              </li>
              <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
                Reach the target before time zero to unlock the next arena.
              </li>
            </ul>
          </article>
          <article className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-900 to-purple-950 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Level Select</p>
            <h3 className="mt-2 text-2xl font-semibold text-white">Difficulty Ladder</h3>
            <div className="mt-4 space-y-3">
              {levels.map((lvl, idx) => (
                <button
                  key={lvl.name}
                  onClick={() => setLevelIndex(idx)}
                  className={`w-full rounded-2xl border border-white/10 bg-gradient-to-r ${lvl.color} p-4 text-left transition hover:scale-[1.01] ${
                    idx === levelIndex ? "ring-2 ring-white/60" : ""
                  }`}
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-white">{lvl.name}</span>
                    <span className="text-white/80">{lvl.difficulty}</span>
                  </div>
                  <p className="mt-2 text-xs text-white/80">
                    Goal {lvl.targetScore} pts - {lvl.timeLimit}s
                  </p>
                </button>
              ))}
            </div>
          </article>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <article className="rounded-[2rem] border border-white/10 bg-slate-900/70 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Combo Clinic</p>
            <h3 className="mt-2 text-2xl font-semibold text-white">Quick Tips</h3>
            <div className="mt-4 space-y-3">
              {tips.map((tip) => (
                <div
                  key={tip}
                  className="rounded-2xl border border-white/5 bg-black/30 p-4 text-sm text-slate-200"
                >
                  {tip}
                </div>
              ))}
            </div>
          </article>
          <article className="rounded-[2rem] border border-white/10 bg-slate-900/70 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Roadmap</p>
            <h3 className="mt-2 text-2xl font-semibold text-white">Build Plan</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-200">
              {roadmap.map((step, idx) => (
                <li key={step.title} className="rounded-2xl border border-white/5 bg-black/30 p-4">
                  <p className="font-semibold text-white">
                    {idx + 1}. {step.title}
                  </p>
                  <p className="text-xs text-slate-400">{step.detail}</p>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-900/70 p-6">
          <p className="text-xs uppercase tracking-[0.4em] text-indigo-300">Optimization Lab</p>
          <h3 className="mt-2 text-2xl font-semibold text-white">Performance Tuning</h3>
          <ul className="mt-4 space-y-3 text-sm text-slate-200">
            {optimization.map((note) => (
              <li key={note} className="rounded-2xl border border-white/5 bg-black/30 p-4">
                {note}
              </li>
            ))}
          </ul>
        </section>

        <footer className="rounded-[2rem] border border-white/10 bg-gradient-to-r from-indigo-950 to-purple-950 p-6 text-center text-sm text-slate-200">
          <p>Stay calm, trust your mental math, and keep the streak alive.</p>
        </footer>
      </div>
    </main>
  );
}
