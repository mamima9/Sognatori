import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  applyEndOfTurn,
  aiChooseActions,
  onEntry,
  initBattleSognatore,
  calcDamage,
  orderActions,
  reorderActions,
  processAction,
  resetStatsOnBench
} from "@/lib/battleEngine";
import BattlePokemon from "./BattlePokemon";
import AdventureTravelerSprite from "./AdventureTravelerSprite";
import { setMusicMode } from "./GlobalMusicPlayer";
import BenchCard from "./BenchCard";
import { SognatoreImage } from "./HealthBar";
import TypeChartTable from "./TypeChartTable";
import { useCountdown, TimerBar } from "./Timer";
import AbandonButton from "./AbandonButton";
import { useLanguage } from "@/lib/i18n";
import { bm } from "@/lib/battleMessages";
import {
  getAbilityName,
  getAbilityDesc,
  getAbility2Name,
  getAbility2Desc,
} from "@/lib/abilityI18n";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/AuthContext";

const TURN_SECONDS = 60;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function actionLabel(act, enemyActive, playerBench, m) {
  if (!act) return "";

  if (act.type === "attack") {
    const t = enemyActive.find((e) => e && e.id === act.targetId);
    return `⚔️ ${m.attacksLabel} ${t ? t.nome : "?"}`;
  }

  if (act.type === "protect") {
    return `🛡️ ${m.protectLabel}`;
  }

  if (act.type === "switch") {
    const b = playerBench[act.benchIdx];
    return `🔄 → ${b ? b.nome : "?"}`;
  }

  return "";
}

export default function AdventureBattleArena({
  stage,
  playerTeam,
  enemyTeam,
  onEnd,
  onMissionComplete,
  adventureMode = false,
  opponentName,
  opponentTraveler,
  opponentFaction,
  dungeonBossId = null,
}) {
  useEffect(() => {
    setMusicMode("battle");

    return () => {
      // Le lotte dei Capi fazione tornano alla musica della città
      // e conservano il lato d'ingresso (nord/sud).
      setMusicMode(adventureMode ? "adventure" : "main");
    };
  }, [adventureMode]);
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const m = bm(lang);

  const updateArcadeStreak = async (result) => {
    if (!user) return;

    try {
      const { data: profile, error: fetchError } = await supabase
        .from("profiles")
.select(
  "arcade_wins, arcade_current_streak, arcade_best_streak, arcade_completed"
)
        .eq("id", user.id)
        .single();

      if (fetchError) throw fetchError;

      if (result === "win") {
        const newStreak = (profile.arcade_current_streak || 0) + 1;
        const newWins = (profile.arcade_wins || 0) + 1;
        const newBest = Math.max(
          profile.arcade_best_streak || 0,
          newStreak
        );
        const completedNow =
  stage === 10 && !profile.arcade_completed;

        const { error } = await supabase
          .from("profiles")
          .update({
            arcade_wins: newWins,
arcade_current_streak: newStreak,
arcade_best_streak: newBest,
...(completedNow
  ? {
      arcade_completed: true,
      arcade_completed_at: new Date().toISOString(),
    }
  : {}),
          })
          .eq("id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("profiles")
          .update({
            arcade_current_streak: 0,
          })
          .eq("id", user.id);

        if (error) throw error;
      }
    } catch (error) {
      console.error("Arcade streak update failed:", error);
    }

    // Missione 1: tre vittorie Arcade consecutive con Pepe nella squadra.
    try {
      const hasPepe = playerTeam.some(
        (s) => String(s?.id || "").toLowerCase() === "pepe"
      );
      const previousStreak = Number(user.user_metadata?.pepe_arcade_streak || 0);
      const alreadyUnlocked = Boolean(user.user_metadata?.pepe_lore_unlocked);
      const nextStreak = alreadyUnlocked
        ? 3
        : result === "win" && hasPepe
          ? Math.min(3, previousStreak + 1)
          : 0;
      const unlocked = alreadyUnlocked || nextStreak >= 3;

      const { error: missionError } = await supabase.auth.updateUser({
        data: {
          pepe_arcade_streak: nextStreak,
          pepe_lore_unlocked: unlocked,
        },
      });
      if (missionError) throw missionError;
      if (!alreadyUnlocked && unlocked) {
        onMissionComplete?.();
      }
    } catch (error) {
      console.error("Mission progress update failed:", error);
    }
  };

  const [playerActive, setPlayerActive] = useState(
    () => playerTeam.slice(0, 2).map(initBattleSognatore)
  );

  const [enemyActive, setEnemyActive] = useState(
    () => enemyTeam.slice(0, 2).map(initBattleSognatore)
  );

  const [playerBench, setPlayerBench] = useState(
    () => playerTeam.slice(2).map(initBattleSognatore)
  );

  const [enemyBench, setEnemyBench] = useState(
    () => enemyTeam.slice(2).map(initBattleSognatore)
  );

  const [actions, setActions] = useState({});
  const [log, setLog] = useState([m.battleStart]);
  const logRef = useRef(log);
  logRef.current = log;
  const [phase, setPhase] = useState("select");
  const [busy, setBusy] = useState(false);
  const [popups, setPopups] = useState([]);
  const [showTypeChart, setShowTypeChart] = useState(false);
  const [showBench, setShowBench] = useState(false);
  const [showFullLog, setShowFullLog] = useState(false);
  const [animLogStart, setAnimLogStart] = useState(0);
  const [turnKey, setTurnKey] = useState(0);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [livingSealPhase, setLivingSealPhase] = useState(1);

  const groupedLog = (entries) => {
    const groups = [];
    let current = { turn: 0, entries: [] };
    (entries || []).forEach((entry) => {
      const marker = typeof entry === "string" ? entry.match(/^__TURN_(\d+)__$/) : null;
      if (marker) {
        if (current.entries.length || current.turn > 0) groups.push(current);
        current = { turn: Number(marker[1]), entries: [] };
      } else if (entry) {
        current.entries.push(entry);
      }
    });
    if (current.entries.length || current.turn > 0) groups.push(current);
    return groups;
  };


  const logEnd = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const logs = [];

      playerActive.forEach(s => {
        if (s) {
          logs.push(
            ...onEntry(
              s,
              playerActive,
              enemyActive,
              lang
            )
          );
        }
      });

      enemyActive.forEach(s => {
        if (s) {
          logs.push(
            ...onEntry(
              s,
              enemyActive,
              playerActive,
              lang
            )
          );
        }
      });

      if (logs.length) {
        setLog(prev => [...prev, ...logs]);
        setPlayerActive(prev => [...prev]);
        setEnemyActive(prev => [...prev]);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, []);

  const setAction = (slot, action) =>
    setActions((a) => ({ ...a, [slot]: action }));

  const aliveSlots = playerActive
    .map((s, i) => (s && !s.fainted ? i : null))
    .filter((i) => i !== null);

  const allSet = aliveSlots.every(
    (i) => actions[i] && !actions[i]._picking
  );

  const confirmTurn = async (overrideActions) => {
    const usedActions = overrideActions || actions;

    setBusy(true);
    setPhase("animating");
    setAnimLogStart(log.length);

    const aiActions = aiChooseActions(
      enemyActive,
      playerActive,
      enemyBench
    );

    let pActive = playerActive.map(s => s ? {
      ...s,
      statMods: { ...s.statMods }
    } : s);

    let pBench = playerBench.map(s => s ? {
      ...s,
      statMods: { ...s.statMods }
    } : s);

    let eActive = enemyActive.map(s => s ? {
      ...s,
      statMods: { ...s.statMods }
    } : s);

    let eBench = enemyBench.map(s => s ? {
      ...s,
      statMods: { ...s.statMods }
    } : s);

    const slots = pActive
      .map((s, i) => (s && !s.fainted ? i : null))
      .filter((i) => i !== null);

    // Process switches
    const switchLogs = [];
    const entered = [];
    const applySoulboundSwitchCost = (out) => {
      if (!adventureMode || !out || out.abilityNullified || out.abilKey !== "torosucco_soulbound") return;
      out.hp = Math.max(0, (Number.isFinite(out.hp) ? out.hp : 20) - 9);
      if (out.hp === 0) out.fainted = true;
      switchLogs.push(lang === "en"
        ? `Soulbound: Torosucco loses 9 HP when withdrawn (${out.hp}/${out.hpMax || 20} HP).`
        : `Soulbound: Torosucco perde 9 HP quando viene sostituito (${out.hp}/${out.hpMax || 20} HP).`);
    };

    slots.forEach((i) => {
      const act = usedActions[i];

      if (act && act.type === "switch" && pActive[i]) {
        const inc = pBench[act.benchIdx];
        const out = pActive[i];

        resetStatsOnBench(out);
        applySoulboundSwitchCost(out);
        inc.protectedLastTurn = false;
inc.protectedThisTurn = false;

        pActive[i] = inc;
        pBench[act.benchIdx] = out;

        switchLogs.push(m.switchLog(out.nome, inc.nome));

        entered.push({
          s: inc,
          allies: pActive,
          enemies: eActive
        });
      }
    });

    aiActions.forEach((a, i) => {
      if (a && a.type === "switch" && eActive[i]) {
        const inc = eBench[a.benchIdx];
        const out = eActive[i];

        resetStatsOnBench(out);
        applySoulboundSwitchCost(out);
inc.protectedLastTurn = false;
inc.protectedThisTurn = false;
        eActive[i] = inc;
        eBench[a.benchIdx] = out;

        switchLogs.push(
          m.enemySwitchLog(out.nome, inc.nome)
        );

        entered.push({
          s: inc,
          allies: eActive,
          enemies: pActive
        });
      }
    });

    entered.forEach(({ s, allies, enemies }) => {
      switchLogs.push(
        ...onEntry(s, allies, enemies, lang)
      );
    });

    // Process protections
    const protectLogs = [];

    slots.forEach((i) => {
      const act = usedActions[i];

      if (
        act &&
        act.type === "protect" &&
        pActive[i] &&
        !pActive[i].protectedLastTurn
      ) {
        pActive[i].protectedThisTurn = true;
        if (!pActive[i].abilityNullified && pActive[i].abilKey === "crunchypat_avalanche") {
          pActive[i].statMods.att = (pActive[i].statMods.att || 0) + 1;
          pActive[i].statMods.dif = (pActive[i].statMods.dif || 0) + 1;
          pActive[i].statMods.vel = (pActive[i].statMods.vel || 0) + 1;
          protectLogs.push(lang === "en"
            ? "Avalanche: Crunchypat gains +1 ATK, +1 DEF and +1 SPD."
            : "Avalanche: Crunchypat ottiene +1 ATT, +1 DIF e +1 VEL.");
        }
        protectLogs.push(m.protects(pActive[i].nome));
      }
    });

    aiActions.forEach((a, i) => {
      if (
        a &&
        a.type === "protect" &&
        eActive[i] &&
        !eActive[i].protectedLastTurn
      ) {
        eActive[i].protectedThisTurn = true;
        if (!eActive[i].abilityNullified && eActive[i].abilKey === "crunchypat_avalanche") {
          eActive[i].statMods.att = (eActive[i].statMods.att || 0) + 1;
          eActive[i].statMods.dif = (eActive[i].statMods.dif || 0) + 1;
          eActive[i].statMods.vel = (eActive[i].statMods.vel || 0) + 1;
          protectLogs.push(lang === "en"
            ? "Avalanche: Crunchypat gains +1 ATK, +1 DEF and +1 SPD."
            : "Avalanche: Crunchypat ottiene +1 ATT, +1 DIF e +1 VEL.");
        }
        protectLogs.push(m.enemyProtects(eActive[i].nome));
      }
    });

    setPlayerActive([...pActive]);
    setPlayerBench([...pBench]);
    setEnemyActive([...eActive]);
    setEnemyBench([...eBench]);

    setActions({});
    setCurrentTurn(ct => ct + 1);

    setLog(prev => [
      ...prev,
      `__TURN_${currentTurn + 1}__`
    ]);

    for (const l of switchLogs) {
      setLog(prev => [...prev, l]);
      await sleep(4000);
    }

    for (const l of protectLogs) {
      setLog(prev => [...prev, l]);
      await sleep(4000);
    }

    // Build attacks AFTER switches, but preserve the original target slot.
    const playerAttacks = [];

Object.entries(usedActions).forEach(([key, a]) => {
  const i = Number(key);

  if (
    a &&
    a.type === "attack" &&
    pActive[i]
  ) {
    const originalTargetSlot = enemyActive.findIndex(
      (s) => s && s.id === a.targetId
    );

    let target = eActive.find(
      (s) =>
        s &&
        s.id === a.targetId &&
        !s.fainted
    );

    if (
      !target &&
      originalTargetSlot !== -1 &&
      eActive[originalTargetSlot] &&
      !eActive[originalTargetSlot].fainted
    ) {
      target = eActive[originalTargetSlot];
    }

    if (target) {
      playerAttacks.push({
        attacker: pActive[i],
        target
      });
    }
  }
});

    const enemyAttacks = [];

    aiActions.forEach((a, i) => {
      if (
        a &&
        a.type === "attack" &&
        eActive[i]
      ) {
        const originalTargetSlot = playerActive.findIndex(
          (s) => s && s.id === a.targetId
        );

        let target = pActive.find(
          (s) =>
            s &&
            s.id === a.targetId &&
            !s.fainted
        );

        if (
          !target &&
          originalTargetSlot !== -1 &&
          pActive[originalTargetSlot] &&
          !pActive[originalTargetSlot].fainted
        ) {
          target = pActive[originalTargetSlot];
        }

        if (target) {
          enemyAttacks.push({
            attacker: eActive[i],
            target
          });
        }
      }
    });

    let remainingActions = orderActions(
  pActive,
  eActive,
  playerAttacks,
  enemyAttacks
);

// Execute each attack one at a time — 4 seconds per move
while (remainingActions.length > 0) {
  const act = remainingActions.shift();

  const hitTarget = act.target;
  const hitTargetHpBefore = hitTarget?.hp;
  const { log: actionLog, events } = processAction(
    act,
    lang
  );

  // ABSTRACTION (Chino): dopo aver subito un colpo, si ritira in panchina
  // e il primo compagno disponibile prende immediatamente il suo posto.
  if (
    hitTarget?.abilKey === "chino_abstraction" &&
    !hitTarget.fainted &&
    hitTarget.hp < hitTargetHpBefore
  ) {
    const isPlayerTarget = pActive.some((s) => s === hitTarget);
    const activeTeam = isPlayerTarget ? pActive : eActive;
    const benchTeam = isPlayerTarget ? pBench : eBench;
    const activeSlot = activeTeam.findIndex((s) => s === hitTarget);
    const benchIndex = benchTeam.findIndex((s) => s && !s.fainted);

    if (activeSlot !== -1 && benchIndex !== -1) {
      const incoming = benchTeam[benchIndex];
      resetStatsOnBench(hitTarget);
      activeTeam[activeSlot] = incoming;
      benchTeam[benchIndex] = hitTarget;

      // Gli eventuali attacchi già in coda sullo stesso slot colpiscono
      // il compagno appena entrato, non Chino ormai in panchina.
      remainingActions.forEach((queued) => {
        if (queued.target === hitTarget) queued.target = incoming;
      });

      const switchMessage = lang === "en"
        ? `Abstraction: Chino retreats to the bench. ${incoming.nome} takes the field!`
        : `Abstraction: Chino passa in panchina. Entra ${incoming.nome}!`;
      actionLog.push(switchMessage);

      onEntry(
        incoming,
        activeTeam,
        isPlayerTarget ? eActive : pActive,
        lang
      ).forEach((line) => actionLog.push(line));
    }
  }

  setLog((prev) => [...prev, ...actionLog]);

  if (events.length) {
    setPopups(events);
  }

  setPlayerActive(
    pActive.map((s) =>
      s
        ? {
            ...s,
            statMods: s.statMods
              ? { ...s.statMods }
              : s.statMods,
          }
        : s
    )
  );

  setEnemyActive(
    eActive.map((s) =>
      s
        ? {
            ...s,
            statMods: s.statMods
              ? { ...s.statMods }
              : s.statMods,
          }
        : s
    )
  );

  setPlayerBench([...pBench]);
  setEnemyBench([...eBench]);

  await sleep(4000);

  setPopups([]);
  await sleep(200);

  // 🔥 RICALCOLA L'ORDINE DELLE MOSSE ANCORA DA ESEGUIRE
  remainingActions = reorderActions(
    remainingActions
  );
}
 
    

    // End of turn
    const endLog = applyEndOfTurn(
      [...pActive, ...eActive],
      lang
    );

    for (const l of endLog) {
      setLog(prev => [...prev, l]);
      await sleep(4000);
    }

    // Handle enemy faints/replacements
    const finalEActive = [];
    const finalEBench = [...eBench];
    const enteredEnemies = [];

    for (const s of eActive) {
      if (s && s.fainted) {
        const bi = finalEBench.findIndex(
          b => b && !b.fainted
        );

        if (bi !== -1) {
          const inc = finalEBench[bi];

          finalEBench[bi] = s;
          finalEActive.push(inc);
          enteredEnemies.push(inc);

          setLog(prev => [
            ...prev,
            m.enemyEnter(inc.nome)
          ]);

          await sleep(4000);
        }
      } else if (s) {
        finalEActive.push(s);
      }
    }

    enteredEnemies.forEach(inc => {
      onEntry(
        inc,
        finalEActive,
        pActive,
        lang
      ).forEach(l =>
        setLog(prev => [...prev, l])
      );
    });

    if(dungeonBossId&&livingSealPhase===1){
      const remainingBossHp=[...finalEActive,...finalEBench].reduce((sum,s)=>sum+(s&&!s.fainted?Math.max(0,s.hp):0),0);
      const totalBossHp=enemyTeam.reduce((sum,s)=>sum+(Number(s.hpMax)||Number(s.hp)||20),0);
      if(remainingBossHp>0&&remainingBossHp<=totalBossHp*.5){
        [...finalEActive,...finalEBench].forEach(s=>{
          if(!s||s.fainted)return;
          s.statMods={...(s.statMods||{}),att:(s.statMods?.att||0)+2,vel:(s.statMods?.vel||0)+1};
        });
        setLivingSealPhase(2);
        setLog(prev=>[...prev,dungeonBossId==="living-seal"?"Il Sigillo Vivente risveglia la seconda fase: la sua energia aumenta ATT e VEL della squadra!":"Il guardiano rivela la sua vera forma: la squadra nemica aumenta ATT e VEL!"]);
      }
    }

    setPlayerActive([...pActive]);
    setPlayerBench([...pBench]);
    setEnemyActive([...finalEActive]);
    setEnemyBench([...finalEBench]);

    const pAlive = [
      ...pActive,
      ...pBench
    ].filter(
      s => s && !s.fainted
    ).length;

    const eAlive = [
      ...finalEActive,
      ...finalEBench
    ].filter(
      s => s && !s.fainted
    ).length;

    if (pAlive === 0) {
      setPhase("done");
      if (!adventureMode) await updateArcadeStreak("lose");
      onEnd("lose", logRef.current);
      return;
    }

    if (eAlive === 0) {
      setPhase("done");
      if (!adventureMode) await updateArcadeStreak("win");
      onEnd("win", logRef.current);
      return;
    }

    if (
      pActive.some(
        s => s && s.fainted
      )
    ) {
      setPhase("switch");
    } else {
      setPhase("select");
      setTurnKey(k => k + 1);
    }

    setBusy(false);
  };

  const handleTimerExpire = () => {
    if (
      phase !== "select" ||
      busy
    ) {
      return;
    }

    const slots = playerActive
      .map(
        (s, i) =>
          s && !s.fainted ? i : null
      )
      .filter(
        i => i !== null
      );

    const newActions = {};

    slots.forEach(i => {
      if (
        actions[i] &&
        !actions[i]._picking
      ) {
        newActions[i] =
          actions[i];
      } else {
        const targets =
          enemyActive.filter(
            e =>
              e &&
              !e.fainted
          );

        if (targets.length > 0) {
          newActions[i] = {
            type: "attack",
            targetId:
              targets[
                Math.floor(
                  Math.random() *
                    targets.length
                )
              ].id
          };
        } else {
          newActions[i] = {
            type: "protect"
          };
        }
      }
    });

    setActions(newActions);
    confirmTurn(newActions);
  };

  const timeLeft = useCountdown(
    phase === "select" && !busy
      ? TURN_SECONDS
      : 0,
    handleTimerExpire,
    `${phase}-${turnKey}`
  );

  const handleSwitchExpire = () => {
    if (
      phase !== "switch" ||
      busy
    ) {
      return;
    }

    if (benchAlive.length > 0) {
      handleSwitchIn(
        playerBench.indexOf(
          benchAlive[0]
        )
      );
    } else {
      handlePlayDown();
    }
  };

  const switchTimeLeft = useCountdown(
    phase === "switch" && !busy
      ? TURN_SECONDS
      : 0,
    handleSwitchExpire,
    `switch-${turnKey}`
  );

  const handleSwitchIn = (benchIdx) => {
    const slot =
      playerActive.findIndex(
        s => s && s.fainted
      );

    if (slot === -1) return;

    const inc =
      playerBench[benchIdx];

    const out =
      playerActive[slot];

    resetStatsOnBench(out);

    // A Sognatore appena rientrato non eredita il blocco Proteggi.
    inc.protectedLastTurn = false;
    inc.protectedThisTurn = false;

    const newActive = [
      ...playerActive
    ];

    newActive[slot] = inc;

    const newBench = [
      ...playerBench
    ];

    newBench[benchIdx] = out;

    const entryLogs = onEntry(
      inc,
      newActive,
      enemyActive,
      lang
    );

    setPlayerActive(
      newActive
    );

    setPlayerBench(
      newBench
    );

    setLog(prev => [
      ...prev,
      m.koEnter(
        out.nome,
        inc.nome
      ),
      ...entryLogs
    ]);

    setTimeout(() => {
      if (
        !newActive.some(
          s => s && s.fainted
        )
      ) {
        setPhase("select");
        setTurnKey(
          k => k + 1
        );
      }
    }, 200);
  };

  const handlePlayDown = async () => {
    const slot =
      playerActive.findIndex(
        s => s && s.fainted
      );

    if (slot === -1) return;

    const ko =
      playerActive[slot];

    const newActive =
      playerActive.filter(
        (_, i) => i !== slot
      );

    setPlayerActive(
      newActive
    );

    setLog(prev => [
      ...prev,
      m.playDown(
        ko.nome
      )
    ]);

    setTimeout(async () => {
      if (
        newActive.filter(
          s =>
            s &&
            !s.fainted
        ).length === 0
      ) {
        setPhase("done");
        if (!adventureMode) await updateArcadeStreak("lose");
        onEnd("lose", logRef.current)
        return;
      }

      if (
        !newActive.some(
          s => s && s.fainted
        )
      ) {
        setPhase("select");
        setTurnKey(
          k => k + 1
        );
      }
    }, 200);
  };

  const switchSlot =
    playerActive.findIndex(
      s => s && s.fainted
    );

  const benchAlive =
    playerBench.filter(
      s =>
        s &&
        !s.fainted
    );

  const animLogs =
    log.slice(animLogStart);

  const visibleLogs =
    phase === "animating"
      ? animLogs
      : currentTurn === 0
        ? log.slice(1)
        : [];

  return (
    <div className={adventureMode
      ? "fixed inset-0 z-[300] h-[100dvh] min-h-0 w-screen overflow-y-auto bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col"
      : "min-h-screen bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col"}>

      <div className="relative flex-1 px-4 pt-5 pb-3 max-w-4xl mx-auto w-full">

        <div className="flex items-center gap-3 mb-2">
          <span className="min-w-0 flex-1 text-xs uppercase tracking-widest text-amber-400 font-bold">
            {opponentName || t("battle.vgc")}
          </span>

          <button
            onClick={() => setShowTypeChart(true)}
            className="text-[10px] px-2 py-1 rounded bg-white/10 hover:bg-white/20 transition"
          >
            📊 {t("battle.types")}
          </button>

          <button
            onClick={() => setShowFullLog(true)}
            className="text-[10px] px-2 py-1 rounded bg-white/10 hover:bg-white/20 transition"
          >
            📜 {lang === "en" ? "Full log" : "Log completo"}
          </button>

          <button
            onClick={() => setShowBench(true)}
            className="text-[10px] px-2 py-1 rounded bg-white/10 hover:bg-white/20 transition"
          >
            🪑 {t("battle.bench")}
          </button>

          <AbandonButton
            onAbandon={() => onEnd("abandon", logRef.current)}
          />
        </div>

        {adventureMode && opponentTraveler && (
          <section className="relative mb-3 min-h-[126px] overflow-hidden rounded-2xl border border-amber-200/20 bg-gradient-to-r from-[#171b32] via-[#352746] to-[#172b3b] shadow-[0_12px_36px_rgba(0,0,0,.32)]">
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 76% 35%, rgba(244,190,111,.45), transparent 28%), linear-gradient(135deg, transparent 45%, rgba(255,255,255,.06) 46%, transparent 47%)" }} />
            <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-200/50 to-transparent" />
            <div className="relative flex min-h-[126px] items-center gap-3 px-3 sm:gap-5 sm:px-6">
              <div className="flex h-[126px] w-[94px] shrink-0 items-end justify-center sm:w-[116px]">
                <AdventureTravelerSprite traveler={opponentTraveler} faction={opponentFaction} size={88} walking={false} />
              </div>
              <div className="min-w-0 flex-1 py-4">
                <div className="mb-1 text-[9px] font-black uppercase tracking-[.28em] text-amber-200/65">
                  {lang === "en" ? "CHALLENGER" : "SFIDANTE"}
                </div>
                <div className="truncate text-xl font-black tracking-tight text-white sm:text-2xl">
                  {opponentTraveler}
                </div>
                <div className="mt-1 text-[10px] font-bold uppercase tracking-[.2em] text-amber-100/55">
                  {opponentFaction ? (lang === "en" ? opponentFaction + " faction" : "Fazione " + opponentFaction) : (lang === "en" ? "Adventure rival" : "Rivale dell'avventura")}
                </div>
                <div className="mt-2 h-1 w-20 rounded-full bg-gradient-to-r from-amber-300/90 to-transparent" />
              </div>
              <div className="hidden pr-3 text-right sm:block">
                <div className="text-[9px] font-black uppercase tracking-[.25em] text-white/35">{lang === "en" ? "DUEL" : "DUELLO"}</div>
                <div className="mt-1 text-2xl font-black text-amber-100/80">VS</div>
              </div>
            </div>
          </section>
        )}

        {visibleLogs.length > 0 && (
          <div className="flex justify-center mb-2">
            <motion.div
              key={animLogs.length}
              initial={{
                opacity: 0,
                scale: 0.85
              }}
              animate={{
                opacity: 1,
                scale: 1
              }}
              transition={{
                duration: 0.3
              }}
              className="bg-slate-900/95 backdrop-blur border border-amber-500/40 rounded-2xl px-5 py-3 w-full max-w-4xl text-center shadow-2xl"
            >
              <div className="text-[9px] uppercase tracking-widest text-amber-400 font-bold mb-1">
                {t("battle.turn")}{" "}
                {currentTurn}
              </div>

              <div className="space-y-1">
                {visibleLogs
                  .filter(l => !l.startsWith("__TURN_"))
                  .slice(-8)
                  .map((l, i, arr) => (
                    <div
                      key={i}
                      className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold leading-snug ${
                        i === arr.length - 1
                          ? "bg-white/10 text-white"
                          : "bg-black/20 text-slate-400"
                      }`}
                    >
                      {l}
                    </div>
                  ))}
              </div>
            </motion.div>
          </div>
        )}

        <div className={adventureMode
          ? "relative isolate overflow-hidden rounded-3xl border border-amber-100/15 bg-gradient-to-b from-[#342b45] via-[#1d293b] to-[#183b39] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_18px_48px_rgba(0,0,0,.28)] sm:p-6"
          : "relative rounded-3xl bg-gradient-to-b from-rose-950/30 via-slate-900/40 to-emerald-950/30 border border-white/10 p-4 sm:p-6"}>
          {adventureMode && (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-amber-200/10 to-transparent" />
              <div className="pointer-events-none absolute -left-12 top-10 h-36 w-36 rounded-full bg-amber-300/10 blur-3xl" />
              <div className="pointer-events-none absolute -right-12 bottom-0 h-40 w-40 rounded-full bg-cyan-300/10 blur-3xl" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 border-t border-white/5 bg-gradient-to-t from-black/20 to-transparent" />
            </>
          )}

          <div className="relative z-[1] text-center text-[10px] uppercase tracking-widest text-rose-300 font-bold mb-1">
            {t("battle.opponent")}
          </div>

          <div className={adventureMode ? "relative z-[1] flex justify-around items-end min-h-[190px] gap-2 px-1 sm:min-h-[230px] sm:px-6" : "flex justify-around items-end min-h-[120px]"}>
            {enemyActive.map(
              (s, i) => (
                <BattlePokemon
                  key={s.id + i}
                  s={s}
                  side="enemy"
                  cinematic={adventureMode}
                  popup={popups.find(
                    p =>
                      p.targetId ===
                      s.id
                  )}
                />
              )
            )}
          </div>

          <div className="my-3 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div className={adventureMode ? "relative z-[1] flex justify-around items-start min-h-[190px] gap-2 px-1 sm:min-h-[230px] sm:px-6" : "flex justify-around items-start min-h-[120px]"}>
            {playerActive.map(
              (s, i) => (
                <BattlePokemon
                  key={s.id + i}
                  s={s}
                  side="player"
                  cinematic={adventureMode}
                  popup={popups.find(
                    p =>
                      p.targetId ===
                      s.id
                  )}
                />
              )
            )}
          </div>

          <div className="text-center text-[10px] uppercase tracking-widest text-emerald-400 font-bold mt-1">
            {t("battle.you")}
          </div>

        </div>
      </div>

      <div className="bg-slate-950/90 backdrop-blur border-t border-white/10 px-4 py-3 max-w-4xl mx-auto w-full">

        {phase === "select" && (
          <div className="mb-2">

            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] text-slate-400">
                {t("battle.timeMoves")}
              </span>

              <span
                className={`text-xs font-bold ${
                  timeLeft <= 10
                    ? "text-red-400"
                    : "text-amber-400"
                }`}
              >
                ⏱ {timeLeft}s
              </span>
            </div>

            <TimerBar
              seconds={timeLeft}
              total={TURN_SECONDS}
            />

          </div>
        )}

        {phase === "select" && (
          <div className="grid grid-cols-2 gap-3">

            {playerActive.map(
              (s, i) => {
                if (!s || s.fainted)
                  return (
                    <div
                      key={i}
                    />
                  );

                const act =
                  actions[i];

                return (
                  <div
                    key={i}
                    className="rounded-xl bg-white/5 p-2 min-h-[190px] flex flex-col"
                  >

                    <div className="text-xs font-semibold flex items-center gap-1">

                      <div className="w-5 h-5 rounded overflow-hidden">
                        <SognatoreImage
                          s={s}
                          className="w-full h-full"
                        />
                      </div>

                      {s.nome}

                      {s.protectedLastTurn && (
                        <span className="text-[9px] text-blue-400">
                          🛡️ {t("battle.used")}
                        </span>
                      )}

                      {s.cannotSwitch && (
                        <span className="text-[9px] text-red-400">
                          🔒 {t("battle.locked")}
                        </span>
                      )}

                    </div>

                    <div className="text-[9px] text-amber-400/80 leading-tight mt-0.5">
                      {getAbilityName(
                        s,
                        lang
                      )}{" "}
                      ·{" "}
                      {getAbilityDesc(
                        s,
                        lang
                      )}
                    </div>

                    {!act ? (
                      <div className="space-y-1 mt-1">

                        <div className="grid grid-cols-3 gap-1">

                          <button
                            onClick={() =>
                              setAction(
                                i,
                                {
                                  type: "attack",
                                  _picking: true
                                }
                              )
                            }
                            className="text-[10px] py-1 rounded bg-red-500/20 hover:bg-red-500/30"
                          >
                            ⚔️{" "}
                            {t("battle.attack")}
                          </button>

                          <button
                            onClick={() =>
                              setAction(
                                i,
                                {
                                  type: "protect"
                                }
                              )
                            }
                            disabled={
                              s.protectedLastTurn
                            }
                            className="text-[10px] py-1 rounded bg-blue-500/20 hover:bg-blue-500/30 disabled:opacity-30"
                          >
                            🛡️{" "}
                            {t("battle.protect")}
                          </button>

                          <button
                            onClick={() =>
                              setAction(
                                i,
                                {
                                  type: "switch",
                                  _picking: true
                                }
                              )
                            }
                            disabled={
                              benchAlive.length === 0 ||
                              s.cannotSwitch
                            }
                            className="text-[10px] py-1 rounded bg-purple-500/20 hover:bg-purple-500/30 disabled:opacity-30"
                          >
                            🔄{" "}
                            {t("battle.switch")}
                          </button>

                        </div>

                      </div>

                    ) : act._picking &&
                      act.type === "attack" ? (

                      <div className="mt-2 space-y-2">
                        <section className="rounded-lg border border-red-400/30 bg-red-500/5 p-2">
                          <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-red-300">
                            {lang === "en" ? "OPPONENT STARTERS" : "TITOLARI AVVERSARI"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {enemyActive.filter(e => e && !e.fainted).map(e => {
                              const { dmg, efficacy } = calcDamage(s, e);
                              const effColor = efficacy === "se" ? "text-green-400" : efficacy === "res" ? "text-orange-400" : efficacy === "immune" ? "text-slate-500" : "text-slate-300";
                              const effIcon = efficacy === "se" ? "🔥" : efficacy === "res" ? "🛡️" : efficacy === "immune" ? "✕" : "";
                              return (
                                <button key={e.id} onClick={() => setAction(i, { type: "attack", targetId: e.id })} className="text-[10px] px-2 py-1 rounded bg-white/10 hover:bg-white/20 flex items-center gap-1">
                                  <div className="w-5 h-5 rounded overflow-hidden"><SognatoreImage s={e} className="w-full h-full" /></div>
                                  {e.nome}
                                  <span className={`font-bold ${effColor}`}>~{dmg}{effIcon && ` ${effIcon}`}</span>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                        <section className="rounded-lg border border-blue-400/30 bg-blue-500/5 p-2">
                          <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-blue-300">
                            {lang === "en" ? "OPPONENT BENCH" : "PANCHINARI AVVERSARI"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {enemyBench.filter(e => e && !e.fainted).map(e => {
                              const { dmg, efficacy } = calcDamage(s, e);
                              const effColor = efficacy === "se" ? "text-green-400" : efficacy === "res" ? "text-orange-400" : efficacy === "immune" ? "text-slate-500" : "text-slate-300";
                              const effIcon = efficacy === "se" ? "🔥" : efficacy === "res" ? "🛡️" : efficacy === "immune" ? "✕" : "";
                              return (
                                <div key={e.id} className="text-[10px] px-2 py-1 rounded bg-slate-900/70 border border-white/10 flex items-center gap-1">
                                  <div className="w-5 h-5 rounded overflow-hidden"><SognatoreImage s={e} className="w-full h-full" /></div>
                                  {e.nome}
                                  <span className={`font-bold ${effColor}`}>~{dmg}{effIcon && ` ${effIcon}`}</span>
                                </div>
                              );
                            })}
                            {enemyBench.filter(e => e && !e.fainted).length === 0 && <span className="text-[10px] text-slate-500">{lang === "en" ? "No available bench players" : "Nessun panchinaro disponibile"}</span>}
                          </div>
                        </section>
                      </div>

                    ) : act._picking &&
                      act.type === "switch" ? (

                      <div className="mt-1 flex flex-wrap gap-1">

                        {playerBench.map(
                          (b, bi) =>
                            b &&
                            !b.fainted ? (
                              <button
                                key={b.id}
                                onClick={() =>
                                  setAction(
                                    i,
                                    {
                                      type: "switch",
                                      benchIdx: bi
                                    }
                                  )
                                }
                                className="text-[10px] px-2 py-1 rounded bg-white/10 hover:bg-white/20 flex items-center gap-1"
                              >

                                <div className="w-5 h-5 rounded overflow-hidden">
                                  <SognatoreImage
                                    s={b}
                                    className="w-full h-full"
                                  />
                                </div>

                                {b.nome}

                              </button>
                            ) : null
                        )}

                      </div>

                    ) : (

                      <div className="mt-1 text-[11px] flex justify-between items-center">

                        <span>
                          {actionLabel(
                            act,
                            enemyActive,
                            playerBench,
                            m
                          )}
                        </span>

                        <button
                          onClick={() =>
                            setAction(
                              i,
                              null
                            )
                          }
                          className="text-[10px] text-amber-400"
                        >
                          {t("battle.change")}
                        </button>

                      </div>

                    )}

                  </div>
                );
              }
            )}

            <div className="col-span-2">

              <button
                onClick={() =>
                  confirmTurn()
                }
                disabled={
                  busy ||
                  !allSet
                }
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold disabled:opacity-40 hover:brightness-110 transition"
              >
                {t("battle.confirm")}
              </button>
            </div>
          </div>
        )}

        {phase === "animating" && (
          <div className="text-center text-sm text-amber-400 py-4 animate-pulse">
            {t("battle.executing")}
          </div>
        )}

        {phase === "switch" &&
          switchSlot !== -1 && (

            <div className="text-center py-2">

              <div className="flex justify-between items-center mb-2">

                <span className="text-[10px] text-slate-400">
                  {t("battle.timeSub")}
                </span>

                <span
                  className={`text-xs font-bold ${
                    switchTimeLeft <= 10
                      ? "text-red-400"
                      : "text-amber-400"
                  }`}
                >
                  ⏱ {switchTimeLeft}s
                </span>

              </div>

              <TimerBar
                seconds={switchTimeLeft}
                total={TURN_SECONDS}
                className="mb-3"
              />

              <div className="text-sm text-amber-400 mb-2">
                {t("battle.koMsg")}
              </div>

              <div className="flex flex-wrap gap-2 justify-center">

                {benchAlive.map(
                  b => (
                    <button
                      key={b.id}
                      onClick={() =>
                        handleSwitchIn(
                          playerBench.indexOf(
                            b
                          )
                        )
                      }
                      className="text-sm px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 flex items-center gap-2"
                    >

                      <div className="w-7 h-7 rounded-lg overflow-hidden">
                        <SognatoreImage
                          s={b}
                          className="w-full h-full"
                        />
                      </div>

                      {b.nome} ({b.hp}/20)

                    </button>
                  )
                )}

                {benchAlive.length === 0 && (
                  <button
                    onClick={
                      handlePlayDown
                    }
                    className="text-sm px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  >
                    {t("battle.playDown")}
                  </button>
                )}

              </div>

            </div>
          )}

      </div>

      {showFullLog && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" onClick={() => setShowFullLog(false)}>
          <div className="bg-slate-900 rounded-2xl border border-amber-500/30 p-4 max-w-2xl w-full max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-amber-400">📜 {lang === "en" ? "Complete battle log" : "Log completo della battaglia"}</h3>
              <button onClick={() => setShowFullLog(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="space-y-1">
              {groupedLog(log).map((group, groupIndex) => (
                <section key={group.turn || groupIndex} className="mb-4">
                  <h4 className="text-xs font-black uppercase tracking-widest text-amber-300 mb-2 border-b border-amber-500/20 pb-1">
                    {group.turn ? (lang === "en" ? `Turn ${group.turn}` : `Turno ${group.turn}`) : (lang === "en" ? "Match start" : "Inizio partita")}
                  </h4>
                  <div className="space-y-1">
                    {group.entries.map((entry, i) => <div key={i} className="text-xs text-slate-200 bg-white/5 rounded-lg px-3 py-2">{entry}</div>)}
                  </div>
                </section>
              ))}
              {groupedLog(log).length === 0 && <p className="text-sm text-slate-400">{lang === "en" ? "No events yet." : "Nessun evento registrato."}</p>}
            </div>
          </div>
        </div>
      )}

      {showBench && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() =>
            setShowBench(false)
          }
        >

          <div
            className="bg-gradient-to-b from-amber-950/90 via-slate-900 to-amber-950/90 rounded-3xl border border-amber-500/30 p-5 max-w-4xl w-full min-h-[360px] max-h-[85vh] overflow-y-auto shadow-2xl"
            onClick={e =>
              e.stopPropagation()
            }
          >

            <div className="flex justify-between items-center mb-3">

              <h3 className="font-bold text-amber-400">
                {t("battle.bench")}
              </h3>

              <button
                onClick={() =>
                  setShowBench(false)
                }
                className="text-slate-400 hover:text-white text-lg"
              >
                ✕
              </button>

            </div>

            <div className="space-y-4">

              <div>

                <div className="text-[10px] text-rose-400 font-bold mb-2">
                  {t("battle.enemyBench")}
                </div>

                <div className="flex flex-wrap gap-2">
                  {enemyBench.map(
                    (s, i) => (
                      <BenchCard
                        key={s.id + i}
                        s={s}
                        side="enemy"
                      />
                    )
                  )}
                </div>

              </div>

              <div>

                <div className="text-[10px] text-emerald-400 font-bold mb-2">
                  {t("battle.yourBench")}
                </div>

                <div className="flex flex-wrap gap-2">
                  {playerBench.map(
                    (s, i) => (
                      <BenchCard
                        key={s.id + i}
                        s={s}
                        side="player"
                      />
                    )
                  )}
                </div>

              </div>

            </div>

          </div>

        </div>
      )}

      {showTypeChart && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() =>
            setShowTypeChart(false)
          }
        >

          <div
            className="bg-slate-900 rounded-2xl border border-white/10 p-4 max-w-2xl w-full max-h-[85vh] overflow-y-auto"
            onClick={e =>
              e.stopPropagation()
            }
          >

            <div className="flex justify-between items-center mb-3">

              <h3 className="font-bold text-amber-400">
                {t("battle.typeChart")}
              </h3>

              <button
                onClick={() =>
                  setShowTypeChart(false)
                }
                className="text-slate-400 hover:text-white text-lg"
              >
                ✕
              </button>

            </div>

            <div className="text-[10px] text-slate-400 mb-2 text-center">
              {t("battle.typeChartDesc")}
            </div>

            <TypeChartTable />

          </div>

        </div>
      )}

    </div>
  );
}
