import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import HealthBar, { FactionBadge, SognatoreImage } from "./HealthBar";
import BattleGLBModel from "./MuoviClashGLBModel";
import { isAdventureGLBCharacter } from "@/lib/adventureGLBModels";
import { getType, effAtt } from "@/lib/battleEngine";
import { useLanguage } from "@/lib/i18n";
import {
  getAbilityName,
  getAbilityDesc,
  getAbility2Name,
  getAbility2Desc,
} from "@/lib/abilityI18n";

const EFFICACY = {
  it: {
    se: { label: "SOFFERENTE!", bg: "#16a34a" },
    res: { label: "ARGINATO", bg: "#f97316" },
    immune: { label: "INVIOLABILE!", bg: "#475569" },
    protected: { label: "INDIFFERENTE", bg: "#2563eb" },
    neutral: null,
  },
  en: {
    se: { label: "VULNERABLE!", bg: "#16a34a" },
    res: { label: "RESISTED", bg: "#f97316" },
    immune: { label: "INVULNERABLE!", bg: "#475569" },
    protected: { label: "NEUTRAL", bg: "#2563eb" },
    neutral: null,
  },
};

export default function BattlePokemon({ s, side, popup, cinematic = false, mobileCompact = false, useAdventureModel = true, faceOpponent = true, animationSignal = "" }) {
  const { lang } = useLanguage();
  const [glbFailed, setGlbFailed] = useState(false);
  React.useEffect(() => setGlbFailed(false), [s?.id, s?.originalId]);
  const modelId = s?.originalId || s?.id;
  const hasGLB = useAdventureModel && isAdventureGLBCharacter(modelId) && !glbFailed;

  if (!s) return <div className="w-full" />;

  const fainted = s.fainted;
  const statLabels = lang === "en" ? ["ATK", "DEF", "SPE"] : ["ATT", "DIF", "VEL"];
  const eff = popup
    ? EFFICACY[lang][popup.efficacy]
    : null;

  return (
    <motion.div
      initial={{
        opacity: 0,
        y: side === "player" ? 40 : -40
      }}
      animate={{
        opacity: 1,
        y: 0
      }}
      className={cinematic ? "relative flex flex-col items-center drop-shadow-[0_8px_10px_rgba(0,0,0,.45)]" : "relative flex flex-col items-center"}
    >
      <AnimatePresence>
        {eff && (
          <motion.div
            key={
              popup.efficacy +
              popup.targetId +
              popup.dmg
            }
            initial={{
              opacity: 0,
              y: 0,
              scale: 0.5
            }}
            animate={{
              opacity: 1,
              y: -35,
              scale: 1
            }}
            exit={{
              opacity: 0,
              y: -45
            }}
            transition={{
              duration: 4
            }}
            className="absolute top-0 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-black tracking-wide shadow-lg"
            style={{
              backgroundColor: eff.bg,
              color: "white"
            }}
          >
            {eff.label}
          </motion.div>
        )}
      </AnimatePresence>

      {s.statusEffect === "inzuppato" && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute -top-5 left-1/2 -translate-x-1/2 z-10 rounded-full border border-cyan-300/70 bg-blue-950/90 px-2 py-0.5 text-[10px] font-black text-cyan-200 shadow-lg whitespace-nowrap"
          title={lang === "en" ? "Soaked" : "Inzuppato"}
        >
          💧 INZUPPATO
        </motion.div>
      )}

      <div className="flex gap-1 mb-1 items-center">
        <FactionBadge type={getType(s)} />
        {s.tipo2 && <FactionBadge type={s.tipo2} />}
        {s.protectedThisTurn && (
          <span className="text-xs">🛡️</span>
        )}
      </div>

      <div style={{ transform: faceOpponent && side === "enemy" ? "scaleX(-1)" : "none" }}>
      <motion.div
       animate={
  fainted
    ? {
        opacity: 0.45,
        scale: 0.9,
        rotate: 90,
      }
    : {
        opacity: 1,
        scale: 1,
        rotate: 0,
      }
}
        className={fainted ? "grayscale" : ""}
      >
        {hasGLB ? (
          <BattleGLBModel
            character={s}
            side={side}
            animationSignal={animationSignal}
            className={cinematic ? (mobileCompact ? "h-20 w-20 sm:h-36 sm:w-36" : "h-28 w-28 sm:h-36 sm:w-36") : (mobileCompact ? "h-12 w-12 sm:h-24 sm:w-24" : "w-20 h-20 sm:w-24 sm:h-24")}
            onFallback={() => setGlbFailed(true)}
          />
        ) : (
          <SognatoreImage
            s={s}
            className={cinematic ? (mobileCompact ? "h-20 w-20 sm:h-36 sm:w-36" : "h-28 w-28 sm:h-36 sm:w-36") : (mobileCompact ? "h-12 w-12 sm:h-24 sm:w-24" : "w-20 h-20 sm:w-24 sm:h-24")}
          />
        )}
      </motion.div>
      </div>

      <div className="mt-1 w-full max-w-[170px] text-center">
       <div
  translate="no"
  className="text-xs font-semibold text-white truncate"
>
  {s.nome}
</div>

        <div className="text-[9px] text-amber-400/80 font-semibold">
          {getAbilityName(s, lang)}
        </div>

        <div className={mobileCompact ? "hidden sm:block text-[8px] text-slate-400 leading-tight px-1" : "text-[8px] text-slate-400 leading-tight px-1"}>
          {getAbilityDesc(s, lang)}
        </div>

        {s.abil2Key && (
  <>
    <div className="text-[9px] text-amber-400/80 font-semibold mt-1">
      {getAbility2Name(s, lang)}
    </div>

    <div className={mobileCompact ? "hidden sm:block text-[8px] text-slate-400 leading-tight px-1" : "text-[8px] text-slate-400 leading-tight px-1"}>
      {getAbility2Desc(s, lang)}
    </div>
  </>
)}

        <div className="flex justify-center gap-0.5 mt-1 text-[8px]">
          <span className="bg-red-500/20 rounded px-1">
          {statLabels[0]} {effAtt(s)}
          </span>

          <span className="bg-blue-500/20 rounded px-1">
            {statLabels[1]} {s.dif + (s.statMods?.dif || 0)}
          </span>

          <span className="bg-green-500/20 rounded px-1">
            {statLabels[2]} {s.vel + (s.statMods?.vel || 0)}
          </span>
        </div>

        <div className="mt-1">
         <HealthBar
  hp={Math.max(0, Math.min(s.hpMax, s.hp))}
  hpMax={s.hpMax}
/>
        </div>

        <div className="text-[10px] text-slate-300 mt-0.5">
         {Math.max(0, Math.min(s.hpMax, s.hp))}/{s.hpMax}
        </div>
      </div>
    </motion.div>
  );
}