import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BattleArena from "@/components/game/BattleArena";
import { ROSTER_AVVENTURA } from "@/lib/sognatoriData";

const pickCpuTeam = (pool, excluded = []) => {
  const available = pool.filter((s) => !excluded.includes(s.id));
  const shuffled = [...available].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 4);
};

export default function DreamClash() {
  const [selectedIds, setSelectedIds] = useState([]);
  const [battleTeams, setBattleTeams] = useState(null);
  const [result, setResult] = useState(null);

  const roster = useMemo(() => ROSTER_AVVENTURA || [], []);
  const selected = selectedIds.map((id) => roster.find((s) => s.id === id)).filter(Boolean);

  const toggle = (id) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < 4 ? [...current, id] : current);
  };

  const startBattle = () => {
    if (selected.length !== 4) return;
    const cpu = pickCpuTeam(roster, selectedIds);
    if (cpu.length !== 4) return;
    setResult(null);
    setBattleTeams({ player: selected, enemy: cpu });
  };

  if (battleTeams) {
    return (
      <div className="min-h-screen bg-slate-950">
        <BattleArena
          key={battleTeams.player.map((s) => s.id).join(":") + "-" + battleTeams.enemy.map((s) => s.id).join(":")}
          stage={0}
          playerTeam={battleTeams.player}
          enemyTeam={battleTeams.enemy}
          adventureMode
          opponentName="DREAM CLASH · CPU"
          onEnd={(outcome) => { setResult(outcome); setBattleTeams(null); }}
        />
      </div>
    );
  }

  return (
    <main className="min-h-[100dvh] bg-[radial-gradient(ellipse_at_50%_0%,#4c1d95_0%,transparent_45%),linear-gradient(160deg,#090b1d,#111827_55%,#090b1d)] text-white px-4 py-7">
      <div className="max-w-5xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-violet-200 hover:text-white mb-8">← Torna alla Home</Link>
        <header className="text-center mb-8">
          <div className="text-xs tracking-[.35em] font-black text-fuchsia-300">SOGNATORI · BATTLE MODE</div>
          <h1 className="mt-3 text-4xl sm:text-6xl font-black tracking-tight bg-gradient-to-r from-fuchsia-300 via-violet-200 to-cyan-200 bg-clip-text text-transparent">DREAM CLASH</h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto">Forma la tua squadra di quattro Sognatori. I primi due saranno titolari, gli altri due resteranno in panchina.</p>
        </header>

        {result && (
          <div role="status" className="mb-6 rounded-2xl border border-violet-300/30 bg-violet-950/60 p-4 text-center">
            <div className="text-2xl mb-1">{result === "win" ? "🏆" : "⚔️"}</div>
            <strong className="text-lg">{result === "win" ? "VITTORIA!" : "LA PROSSIMA SARÀ TUA"}</strong>
            <p className="text-xs text-slate-300 mt-1">La battaglia Dream Clash è terminata.</p>
          </div>
        )}

        <section className="rounded-3xl border border-violet-300/20 bg-slate-950/65 shadow-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-black text-xl">Scegli i tuoi 4 Sognatori</h2>
              <p className="text-xs text-slate-400 mt-1">Selezionati: {selected.length}/4 · I primi 2 saranno titolari</p>
            </div>
            <div className="rounded-full bg-violet-400/15 border border-violet-300/30 px-3 py-1.5 text-xs font-bold text-violet-200">2 TITOLARI · 2 RISERVE</div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {roster.map((s) => {
              const index = selectedIds.indexOf(s.id);
              const active = index >= 0;
              return (
                <button key={s.id} type="button" onClick={() => toggle(s.id)} className={`relative min-w-0 rounded-2xl border p-3 text-left transition ${active ? "border-fuchsia-300 bg-fuchsia-500/15 shadow-lg shadow-fuchsia-900/20" : "border-white/10 bg-white/5 hover:bg-white/10"}`}>
                  <div className="aspect-square rounded-xl bg-black/25 flex items-center justify-center overflow-hidden mb-2">
                    <img src={s.img} alt={s.nome} className="w-full h-full object-contain" loading="lazy" />
                  </div>
                  <div className="font-bold text-sm truncate">{s.nome}</div>
                  <div className="text-[10px] text-slate-400 truncate">{s.tipo || s.fazione || "Sognatore"}</div>
                  {active && <span className="absolute top-2 right-2 rounded-full bg-fuchsia-300 text-slate-950 text-[10px] font-black w-6 h-6 grid place-items-center">{index < 2 ? "T" : "R"}</span>}
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-300/20 bg-emerald-400/5 p-3">
              <div className="text-[10px] tracking-widest font-black text-emerald-300 mb-2">TITOLARI</div>
              <div className="text-sm font-bold">{selected.slice(0,2).map((s) => s.nome).join(" · ") || "Seleziona i primi due"}</div>
            </div>
            <div className="rounded-xl border border-sky-300/20 bg-sky-400/5 p-3">
              <div className="text-[10px] tracking-widest font-black text-sky-300 mb-2">RISERVE</div>
              <div className="text-sm font-bold">{selected.slice(2,4).map((s) => s.nome).join(" · ") || "Seleziona gli ultimi due"}</div>
            </div>
          </div>

          <button type="button" onClick={startBattle} disabled={selected.length !== 4} className="mt-5 w-full rounded-xl bg-gradient-to-r from-fuchsia-600 via-violet-600 to-indigo-600 py-4 font-black tracking-wide shadow-lg shadow-violet-900/40 disabled:opacity-35 disabled:cursor-not-allowed hover:brightness-110 transition">
            ⚡ INIZIA DREAM CLASH · VS CPU
          </button>
          <p className="text-center text-[11px] text-slate-500 mt-3">Modalità singolo giocatore · 4 contro 4 · motore di battaglia e arena 3D esistenti</p>
        </section>

        <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-400/5 p-4 text-xs leading-5 text-amber-100/80">
          La modalità contro CPU è attiva. Le stanze online 2–4 giocatori richiedono il backend dedicato Dream Clash: non vengono simulate né collegate alle stanze della Prova di Fiducia.
        </div>
      </div>
    </main>
  );
}
