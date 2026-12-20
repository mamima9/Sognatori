import { typeBonus } from "./typeChart.js";
import { bm } from "./battleMessages.js";

export function initBattleSognatore(t) {
  return {
    ...t,
    hp: Number.isFinite(t.hp) ? t.hp : 20,
    hpMax: Number.isFinite(t.hpMax) ? t.hpMax : (Number.isFinite(t.hp) ? t.hp : 20),
    statMods: { att: 0, dif: 0, vel: 0 },
    protectedLastTurn: false,
    protectedThisTurn: false,
    turnsInPlay: 0,
    cannotSwitch: false,
    abilityNullified: false,
    typeOverride: null,
    blockFirstAttack: false,
    fainted: false,
    cenereTriggered: false
  };
}

export function resetStatsOnBench(s) {
  if (!s) return;

  s.statMods = {
    att: 0,
    dif: 0,
    vel: 0
  };
}

export function getType(s) {
  return s.typeOverride || s.tipo;
}

export function effAtt(s) {
  let a = s.att + (s.statMods.att || 0);
  const abil = s.abilityNullified ? null : s.abilKey;

  if (abil === "aragostino_fullhp" && s.hp >= s.hpMax) {
    a += 3;
  }

  return Math.max(0, a);
}

export function effDef(s) {
  return Math.max(0, s.dif + (s.statMods.dif || 0));
}

export function effVel(s) {
  return Math.max(1, s.vel + (s.statMods.vel || 0));
}

export function getPriority(s) {
  const abil = s.abilityNullified ? null : s.abilKey;

  if (abil === "icepadel_priority") return 1;

  return 0;
}

function isDebuffImmune(target, allies, stat) {
  if (!target) return false;

  const abil = target.abilityNullified ? null : target.abilKey;

  if (
    abil === "cancucc_immune" &&
    (stat === "att" || stat === "dif")
  ) {
    return true;
  }

  if (
    allies &&
    allies.some(
      a =>
        a &&
        !a.fainted &&
        a.abilKey === "ginza_guard" &&
        !a.abilityNullified &&
        a.id !== target.id
    )
  ) {
    return true;
  }

  return false;
}

function applyMod(target, stat, amount, allies) {
  if (!target || target.fainted) return false;

  // LONG: ogni diminuzione diventa un aumento
  if (
    amount < 0 &&
    target.abilKey === "long_stable" &&
    !target.abilityNullified
  ) {
    amount = Math.abs(amount);
  }

  if (amount < 0 && isDebuffImmune(target, allies, stat)) {
    return false;
  }

  target.statMods[stat] =
    (target.statMods[stat] || 0) + amount;

  return true;
}

function applySpinoffExpansion(target, allies) {
  if (!target || target.fainted) return null;

  const reversed =
    target.abilKey === "long_stable" &&
    !target.abilityNullified;

  const applied = ["att", "dif", "vel"].map(stat =>
    applyMod(target, stat, -1, allies)
  );

  if (!applied.some(Boolean)) return null;

  return reversed;
}

function triggerShoboshiFork(act) {
  if (!act || !act.target || act.target.fainted) return null;

  const shoboshi = (act.enemies || []).find(
    ally =>
      ally &&
      !ally.fainted &&
      !ally.abilityNullified &&
      ally.abilKey === "shoboshi_fork" &&
      ally.id !== act.target.id
  );

  if (!shoboshi) return null;

  const originalTarget = act.target;
  act.target = shoboshi;

  return { originalTarget, shoboshi };
}

function triggerToastyIgnifugo(target, attacker) {
  if (
    !target ||
    target.fainted ||
    target.abilityNullified ||
    target.abilKey !== "toasty_ignifugo" ||
    !attacker ||
    getType(attacker) !== "Demone"
  ) {
    return false;
  }

  ["att", "dif", "vel"].forEach(stat => {
    applyMod(target, stat, 1, []);
  });

  return true;
}

function triggerZibelleBitterness(target, attacker, msg) {
  if (
    !target ||
    target.fainted ||
    target.abilityNullified ||
    target.abilKey !== "zibelle_aroma_caffe" ||
    !attacker ||
    attacker.fainted
  ) return msg;
  attacker.statusEffect = "amarezza";
  attacker.statusTurns = 0; // Persistente finché resta in campo.
  return msg + (attacker.tipo === "Amaro"
    ? " · Aroma di caffè: " + attacker.nome + " è in Amarezza (immune ai danni)"
    : " · Aroma di caffè: " + attacker.nome + " è in Amarezza!");
}

function triggerMuccanzaPumpDump(attacker) {
  if (!attacker || attacker.abilityNullified || attacker.abilKey !== "muccanza_pump_dump") return false;
  attacker.hp = Math.max(0, attacker.hp - 1);
  if (attacker.hp === 0) attacker.fainted = true;
  return true;
}

function triggerBelligonghiUmamiGuard(target, attacker) {
  if (!target || target.fainted || target.abilityNullified ||
      target.abilKey !== "belligonghi_umami_guard" ||
      !target.protectedThisTurn || !attacker || attacker.fainted) return false;
  attacker.hp = Math.max(0, (attacker.hp ?? 0) - 2);
  if (attacker.hp === 0) attacker.fainted = true;
  return true;
}

function triggerElmasHodl(target) {
  if (
    !target ||
    target.fainted ||
    target.abilityNullified ||
    target.abilKey !== "elmas_hodl"
  ) {
    return false;
  }

  applyMod(target, "dif", 2, []);
  return true;
}

/*
 * CENERE
 *
 * Quando Cenere passa da 5 PS o più
 * a meno di 5 PS, infligge 3 danni
 * a ciascun avversario.
 *
 * Si attiva una sola volta.
 */
function triggerCenereAbility(
  cenere,
  enemies,
  events,
  previousHp
) {
  if (
    !cenere ||
    cenere.fainted ||
    cenere.abilKey !== "cenere_scoppio" ||
    cenere.cenereTriggered ||
    previousHp < 5 ||
    cenere.hp >= 5
  ) {
    return false;
  }

  cenere.cenereTriggered = true;

  enemies.forEach(e => {
    if (e && !e.fainted) {
      e.hp = Math.max(0, e.hp - 3);
      triggerElmasHodl(e);

      events.push({
        targetId: e.id,
        efficacy: "neutral",
        dmg: 3
      });

      if (e.hp === 0) {
        e.fainted = true;
      }
    }
  });

  return true;
}

export function calcDamage(attacker, defender) {
  const atkType = getType(attacker);
  const defType = getType(defender);
  const defAbil = defender.abilityNullified
    ? null
    : defender.abilKey;

  if (
    defAbil === "dragociocco_antislurpo" &&
    atkType === "Orso"
  ) {
    return {
      dmg: 0,
      bonus: 0,
      immune: true,
      antislurpo: true,
      efficacy: "immune"
    };
  }

  const attackerTypes = [attacker.tipo, attacker.tipo2].filter(Boolean);
  const defenderTypes = [defender.tipo, defender.tipo2].filter(Boolean);
  const matchupBonuses = attackerTypes.flatMap((attackType) =>
    defenderTypes.map((defendType) => typeBonus(attackType, defendType))
  );
  const bonus = matchupBonuses.length ? Math.max(...matchupBonuses) : 0;

  if (bonus === -15) {
    return {
      dmg: 0,
      bonus,
      immune: true,
      efficacy: "immune"
    };
  }

  let def = effDef(defender);

  if (
    defAbil === "adli_shield" &&
    atkType === "Umano"
  ) {
    def += 5;
  }

  const raw =
    effAtt(attacker) - def + 4 + bonus;

  const efficacy =
    bonus === 5
      ? "se"
      : bonus === -3
        ? "res"
        : "neutral";

  if (defender && defender.dominanceProtected) {
    return { dmg: 0, bonus, immune: true, efficacy: "protected" };
  }

  return {
    dmg: Math.max(1, raw),
    bonus,
    immune: false,
    efficacy
  };
}

export function onEntry(
  s,
  allies,
  enemies,
  lang = "it"
) {
  if (!s || s.fainted) return [];

  const log = [];
  const m = bm(lang);

  const abil = s.abilityNullified
    ? null
    : s.abilKey;

  s.blockFirstAttack = false;

  if (abil === "roccota_dominance") {
    s.dominanceProtected = true;
    log.push(lang === "en"
      ? "Dominance: Roccotà is immune to damage this turn."
      : "Dominance: Roccotà non subisce danni in questo turno.");
  }

  switch (abil) {
    case "ring_ape_spargimiele": {
      [...allies, ...enemies].forEach(target => {
        if (!target || target.fainted || target.id === s.id) return;

        const targetTeam = allies.some(a => a?.id === target.id) ? allies : enemies;

        if (target.tipo === "Dolce") {
          applyMod(target, "att", 2, targetTeam);
          applyMod(target, "vel", 2, targetTeam);
          log.push(lang === "en" ? target.nome + " is covered in honey: +2 ATK, +2 SPD" : target.nome + " è ricoperto di miele: +2 ATT, +2 VEL");
        } else if (target.tipo === "Salato") {
          applyMod(target, "att", -2, targetTeam);
          applyMod(target, "dif", -2, targetTeam);
          log.push(lang === "en" ? target.nome + " is weighed down by honey: -2 ATK, -2 DEF" : target.nome + " viene appesantito dal miele: -2 ATT, -2 DIF");
        }
      });
      break;
    }

    case "lattelo_latte": {
      const ally = allies.find(a => a && !a.fainted && a.id !== s.id);
      if (ally) {
        const before = ally.hp;
        ally.hp = Math.min(ally.hpMax, ally.hp + 5);
        const restored = ally.hp - before;
        log.push(lang === "en"
          ? "Latte: " + ally.nome + " recovers " + restored + " HP."
          : "Latte: " + ally.nome + " recupera " + restored + " HP.");
      }
      break;
    }

    case "talamos_palude_salata":
      enemies.forEach(enemy => {
        if (!enemy || enemy.fainted) return;
        enemy.statusEffect = "assetato";
        enemy.statusTurns = Math.max(enemy.statusTurns || 0, 2);
        log.push(lang === "en"
          ? "Palude Salata: " + enemy.nome + " becomes Thirsty."
          : "Palude Salata: " + enemy.nome + " diventa Assetato.");
      });
      break;

    case "sparkly_debuff":
      enemies.forEach(e => {
        if (
          e &&
          !e.fainted &&
          applyMod(e, "att", -3, enemies)
        ) {
          log.push(m.debuffAtt(e.nome));
        }
      });
      break;

    case "deb_aura":
      allies.forEach(a => {
        if (
          a &&
          !a.fainted &&
          a.tipo === "Robot"
        ) {
          a.statMods.att =
            (a.statMods.att || 0) + 2;

          log.push(m.auraBuff(a.nome));
        }
      });
      break;

    case "cillymbu_aura":
      allies.forEach(a => {
        if (
          a &&
          !a.fainted &&
          a.id !== s.id
        ) {
          applyMod(a, "att", 3, allies);
        }
      });

      log.push(m.alliesBuff(s.nome));
      break;

    case "pepe_memecoin": {
      const ally = allies.find(
        a =>
          a &&
          !a.fainted &&
          a.id !== s.id
      );

      if (ally) {
        const stats = {
          att: ally.att,
          dif: ally.dif,
          vel: ally.vel
        };

        const lowest = Object.entries(stats)
          .sort((a, b) => a[1] - b[1])[0][0];

        applyMod(
          ally,
          lowest,
          4,
          allies
        );

        log.push(
          m.memecoin(
            ally.nome,
            lowest.toUpperCase()
          )
        );
      }

      break;
    }

    case "riwupido_nullify":
      enemies.forEach(e => {
        if (
          e &&
          !e.fainted &&
          e.tipo === "Robot"
        ) {
          e.abilityNullified = true;
          log.push(m.nullified(e.nome));
        }
      });
      break;

    case "pequeno_block": {
      const fastest = enemies
        .filter(e => e && !e.fainted)
        .sort(
          (a, b) =>
            effVel(b) - effVel(a)
        )[0];

      if (fastest) {
        fastest.blockFirstAttack = true;

        log.push(
          m.firstBlocked(fastest.nome)
        );
      }

      break;
    }
  }

  return log;
}

export function resolveAttacks(
  playerActive,
  enemyActive,
  playerAttacks,
  enemyAttacks
) {
  const log = [];
  const events = [];
  const all = [];

  playerAttacks.forEach(a =>
    all.push({
      ...a,
      side: "player",
      allies: playerActive,
      enemies: enemyActive
    })
  );

  enemyAttacks.forEach(a =>
    all.push({
      ...a,
      side: "enemy",
      allies: enemyActive,
      enemies: playerActive
    })
  );

  all.sort((a, b) => {
    const pa = getPriority(a.attacker);
    const pb = getPriority(b.attacker);

    if (pb !== pa) return pb - pa;

    const va = effVel(a.attacker);
    const vb = effVel(b.attacker);

    if (vb !== va) return vb - va;

    return Math.random() - 0.5;
  });

  for (let act of all) {
    if (
      act.attacker.fainted ||
      act.attacker.hp <= 0
    ) {
      continue;
    }

    if (
      !act.target ||
      act.target.fainted
    ) {
      const newTarget =
        (act.enemies || []).find(
          e => e && !e.fainted
        );

      if (!newTarget) continue;

      act = {
        ...act,
        target: newTarget
      };
    }

    if (act.attacker.blockFirstAttack) {
      act.attacker.blockFirstAttack = false;

      log.push(
        `${act.attacker.nome} è bloccato! (Seed Phrase)`
      );

      continue;
    }

    const forkRedirect = triggerShoboshiFork(act);

    const {
      dmg,
      bonus,
      immune,
      antislurpo,
      efficacy
    } = calcDamage(
      act.attacker,
      act.target
    );

    let msg =
      `${act.attacker.nome} attacca ${act.target.nome}`;
    if (forkRedirect) {
      msg += ` · Fork: attacco reindirizzato da ${forkRedirect.originalTarget.nome} a ${forkRedirect.shoboshi.nome}`;
    }

    if (antislurpo) {
      events.push({
        targetId: act.target.id,
        efficacy: "immune",
        dmg: 0
      });

      log.push(
        `${msg}: Antislurpo! Dragociocco non può essere attaccato dagli Orsi`
      );

      continue;
    }

    if (act.target.protectedThisTurn) {
      if (triggerBelligonghiUmamiGuard(act.target, act.attacker)) {
        log.push(`Umami protettivo: ${act.attacker.nome} perde 2 HP.`);
      }
      events.push({
        targetId: act.target.id,
        efficacy: "protected",
        dmg: 0
      });

      log.push(
        `${msg} — protetto! (0 danni)`
      );

      continue;
    }

    if (immune) {
      events.push({
        targetId: act.target.id,
        efficacy: "immune",
        dmg: 0
      });

      log.push(
        `${msg}: immunità! (0 danni)`
      );

      continue;
    }

    events.push({
      targetId: act.target.id,
      efficacy,
      dmg
    });

    const previousHp = act.target.hp;

    act.target.hp = Math.max(
      0,
      act.target.hp - dmg
    );

    if (dmg > 0 && triggerElmasHodl(act.target)) {
      msg += " · HODL: +2 DIF";
    }

    if (bonus === 5) {
      msg += " — Superefficace!";
    } else if (bonus === -3) {
      msg += " — Non molto efficace...";
    }

    msg += ` (${dmg} danni)`;
    if (dmg > 0 && triggerToastyIgnifugo(act.target, act.attacker)) {
      msg += " · Ignifugo: +1 ATT, +1 DIF, +1 VEL";
    }
    if (dmg > 0) msg = triggerZibelleBitterness(act.target, act.attacker, msg);
if (
  act.attacker.abilKey === "aragostino_fullhp" &&
  !act.attacker.abilityNullified &&
  act.attacker.hp >= act.attacker.hpMax
) {
  msg += " · +3 ATT (Piena vita)";
}
    const abil =
      act.attacker.abilityNullified
        ? null
        : act.attacker.abilKey;

    switch (abil) {
      case "scrocco_slow":
        if (
          applyMod(
            act.target,
            "vel",
            -4,
            act.enemies
          )
        ) {
          msg +=
            ` · ${act.target.nome} -4 VEL`;
        }

        break;

      case "pingcake_abbiocco":
        if (dmg > 0 && !act.target.fainted) {
          act.target.statusEffect = "abbiocco";
          act.target.statusTurns = Math.max(act.target.statusTurns || 0, 2);
          msg += lang === "en"
            ? ` · ${act.target.nome} is drowsy! (Abbiocco)`
            : ` · ${act.target.nome} è in Abbiocco!`;
        }
        break;

      case "ponte_inzuppare":
        if (dmg > 0 && !act.target.fainted) {
          act.target.statusEffect = "inzuppato";
          act.target.statusTurns = Math.max(act.target.statusTurns || 0, 2);
          msg += lang === "en"
            ? ` · ${act.target.nome} is soaked! (Inzuppato)`
            : ` · ${act.target.nome} è Inzuppato!`;
        }
        break;

      case "uesditti_debuff":
        if (
          applyMod(
            act.target,
            "dif",
            -4,
            act.enemies
          )
        ) {
          msg +=
            ` · ${act.target.nome} -4 DIF`;
        }

        break;

      case "lari_typechange":
        act.target.typeOverride =
          "Nuvola";

        msg +=
          ` · ${act.target.nome} diventa Nuvola!`;

        break;

      case "pirimar_lpool":
        act.attacker.hp =
          Math.min(
            act.attacker.hpMax,
            act.attacker.hp + 6
          );

        msg +=
          " · +6 PS (Liquidity Pool)";

        break;

    case "nuvobetta_heal":
  act.attacker.hp = Math.min(
    act.attacker.hpMax,
    act.attacker.hp + 1
  );

  msg += ` · ${act.attacker.nome} +1 PS`;

  const na = act.allies.find(
    a => a && !a.fainted && a.id !== act.attacker.id
  );

  if (na) {
    na.hp = Math.min(
      na.hpMax,
      na.hp + 2
    );

    msg += ` · ${na.nome} +2 PS (Majorette)`;
  }

  break;

      case "fourmori_buff":
        act.allies.forEach(a => {
          if (
            a &&
            !a.fainted &&
            a.id !== act.attacker.id
          ) {
            applyMod(
              a,
              "vel",
              6,
              act.allies
            );
          }
        });

        msg +=
          " · alleato +6 VEL";

        break;

      case "eroe_splash": {
        const ea =
          act.enemies.find(
            e =>
              e &&
              !e.fainted &&
              e.id !== act.target.id
          );

        if (
          ea &&
          !ea.protectedThisTurn
        ) {
          const splashPreviousHp =
            ea.hp;

          ea.hp = Math.max(
            0,
            ea.hp - 3
          );

          if (triggerElmasHodl(ea)) {
            msg += " · HODL: +2 DIF";
          }

          msg +=
            " · 3 danni all'alleato avversario";

          if (
            ea.abilKey === "cenere_scoppio" &&
            !ea.abilityNullified
          ) {
            const triggered =
              triggerCenereAbility(
                ea,
                act.enemies,
                events,
                splashPreviousHp
              );

            if (triggered) {
              msg +=
                ` · ${ea.nome} attiva Cenere!`;
            }
          }

          if (ea.hp === 0) {
            ea.fainted = true;

            msg +=
              ` (${ea.nome} RIBALTATO!)`;
          }
        }

        break;
      }

            case "spinoff_expansion": {
        const reversed = applySpinoffExpansion(act.target, act.enemies);
        if (reversed !== null) {
          log.push(bm("it").spinoffExpansion(act.target.nome, reversed));
        }
        break;
      }

case "taomarco_defeat_buff":
        if (dmg > 0) {
          applyMod(
            act.attacker,
            "dif",
            1,
            act.allies
          );

          msg +=
            " · +1 DIF";
        }

        break;
    }
/*
     * CENERE:
     * se il danno principale porta Cenere
     * sotto i 5 PS, attiva l'abilità.
     */
    if (
      act.target.abilKey === "cenere_scoppio" &&
      !act.target.abilityNullified
    ) {
      const triggered =
        triggerCenereAbility(
          act.target,
          act.enemies,
          events,
          previousHp
        );

      if (triggered) {
        msg +=
          ` · ${act.target.nome} attiva Cenere!`;
      }
    }

    if (act.target.hp === 0) {
      act.target.fainted = true;

      msg +=
        ` ${act.target.nome} è RIBALTATO!`;
    }

    log.push(msg);
  }

  return {
    log,
    events
  };
}

export function orderActions(
  playerActive,
  enemyActive,
  playerAttacks,
  enemyAttacks
) {
  const all = [];

  playerAttacks.forEach(a =>
    all.push({
      ...a,
      side: "player",
      allies: playerActive,
      enemies: enemyActive
    })
  );

  enemyAttacks.forEach(a =>
    all.push({
      ...a,
      side: "enemy",
      allies: enemyActive,
      enemies: playerActive
    })
  );

  all.sort((a, b) => {
    const pa = getPriority(a.attacker);
    const pb = getPriority(b.attacker);

    if (pb !== pa) return pb - pa;

    const va = effVel(a.attacker);
    const vb = effVel(b.attacker);

    if (vb !== va) return vb - va;

    return Math.random() - 0.5;
  });

  return all;
}

export function reorderActions(actions) {
  const indexed = actions.map((action, index) => ({
    action,
    index,
  }));

  indexed.sort((a, b) => {
    const pa = getPriority(a.action.attacker);
    const pb = getPriority(b.action.attacker);

    if (pb !== pa) {
      return pb - pa;
    }

    const va = effVel(a.action.attacker);
    const vb = effVel(b.action.attacker);

    if (vb !== va) {
      return vb - va;
    }

    // Se priorità e velocità sono uguali,
    // manteniamo l'ordine precedente.
    return a.index - b.index;
  });

  return indexed.map(({ action }) => action);
}

export function processAction(
  act,
  lang = "it"
) {
  const log = [];
  const events = [];
  const m = bm(lang);

  if (
    !act ||
    act.attacker.fainted ||
    act.attacker.hp <= 0
  ) {
    return {
      log,
      events
    };
  }

  if (
    !act.target ||
    act.target.fainted
  ) {
    const newTarget =
      (act.enemies || []).find(
        e => e && !e.fainted
      );

    if (!newTarget) {
      return {
        log,
        events
      };
    }

    act = {
      ...act,
      target: newTarget
    };
  }

  if (act.attacker.blockFirstAttack) {
    act.attacker.blockFirstAttack = false;

    log.push(
      m.blocked(act.attacker.nome)
    );

    return {
      log,
      events
    };
  }

  const forkRedirect = triggerShoboshiFork(act);

  if (act.target.protectedThisTurn) {
    const recoil = triggerMuccanzaPumpDump(act.attacker);
    const guard = triggerBelligonghiUmamiGuard(act.target, act.attacker);
    events.push({ targetId: act.target.id, efficacy: "protected", dmg: 0 });
    let message = lang === "en"
      ? `${act.attacker.nome} attacks ${act.target.nome}, but ${act.target.nome} is protected.`
      : `${act.attacker.nome} attacca ${act.target.nome}, ma ${act.target.nome} si protegge.`;
    if (recoil) message += " · Pump and Dump: -1 HP";
    if (guard) message += " · Umami protettivo: -2 HP all'attaccante";
    log.push(message);
    return { log, events };
  }

  const {
    dmg,
    bonus,
    immune,
    antislurpo,
    efficacy
  } = calcDamage(
    act.attacker,
    act.target
  );

  let msg =
    m.attacks(
      act.attacker.nome,
      act.target.nome
    );
  if (forkRedirect) {
    msg += ` · ${m.forkRedirect(forkRedirect.originalTarget.nome, forkRedirect.shoboshi.nome)}`;
  }

  if (antislurpo) {
    if (triggerMuccanzaPumpDump(act.attacker)) msg += " · Pump and Dump: -1 HP";
    events.push({
      targetId: act.target.id,
      efficacy: "immune",
      dmg: 0
    });

    log.push(
      m.antislurpo(msg)
    );

    return {
      log,
      events
    };
  }

  if (act.target.protectedThisTurn) {
    if (triggerBelligonghiUmamiGuard(act.target, act.attacker)) {
      log.push(lang === "en" ? `Umami guard: ${act.attacker.nome} loses 2 HP.` : `Umami protettivo: ${act.attacker.nome} perde 2 HP.`);
    }
    events.push({
      targetId: act.target.id,
      efficacy: "protected",
      dmg: 0
    });

    log.push(
      lang === "en"
        ? `${act.attacker.nome} attacks ${act.target.nome}, but ${act.target.nome} is protected.`
        : `${act.attacker.nome} attacca ${act.target.nome}, ma ${act.target.nome} si protegge.`
    );

    return {
      log,
      events
    };
  }

  if (immune) {
    if (triggerMuccanzaPumpDump(act.attacker)) msg += " · Pump and Dump: -1 HP";
    events.push({
      targetId: act.target.id,
      efficacy: "immune",
      dmg: 0
    });

    log.push(
      m.immune(msg)
    );

    return {
      log,
      events
    };
  }

  events.push({
    targetId: act.target.id,
    efficacy,
    dmg
  });

  const previousHp =
    act.target.hp;

  act.target.hp =
    Math.max(
      0,
      act.target.hp - dmg
    );

  if (dmg > 0 && triggerElmasHodl(act.target)) {
    msg += " · HODL: +2 DIF";
  }

  if (bonus === 5) {
    msg += m.superEffective;
  } else if (bonus === -3) {
    msg += m.notEffective;
  }

  msg += m.damage(dmg);
  if (dmg > 0 && triggerToastyIgnifugo(act.target, act.attacker)) {
    msg += ` · ${m.toastyIgnifugo(act.target.nome)}`;
  }
  if (dmg > 0) msg = triggerZibelleBitterness(act.target, act.attacker, msg);

  const abil =
    act.attacker.abilityNullified
      ? null
      : act.attacker.abilKey;

  switch (abil) {
    case "scrocco_slow":
      if (
        applyMod(
          act.target,
          "vel",
          -4,
          act.enemies
        )
      ) {
        msg +=
          ` · ${m.slowDebuff(act.target.nome)}`;
      }

      break;

    case "pingcake_abbiocco":
      if (dmg > 0 && !act.target.fainted) {
        act.target.statusEffect = "abbiocco";
        act.target.statusTurns = Math.max(act.target.statusTurns || 0, 2);
        msg += lang === "en"
          ? ` · ${act.target.nome} is drowsy! (Abbiocco)`
          : ` · ${act.target.nome} è in Abbiocco!`;
      }
      break;

    case "uesditti_debuff":
      if (
        applyMod(
          act.target,
          "dif",
          -4,
          act.enemies
        )
      ) {
        msg +=
          ` · ${m.defDebuff(act.target.nome)}`;
      }

      break;

    case "lari_typechange":
      act.target.typeOverride =
        "Nuvola";

      msg +=
        ` · ${m.typeChange(act.target.nome)}`;

      break;

    case "pirimar_lpool":
      act.attacker.hp =
        Math.min(
          act.attacker.hpMax,
          act.attacker.hp + 6
        );

      msg += m.lpool;

      break;

    case "nuvobetta_heal":
      act.attacker.hp =
        Math.min(
          act.attacker.hpMax,
          act.attacker.hp + 1
        );

      const na =
        act.allies.find(
          a =>
            a &&
            !a.fainted &&
            a.id !== act.attacker.id
        );

      if (na) {
        na.hp =
          Math.min(
            na.hpMax,
            na.hp + 2
          );

        msg += m.heal;
      }

      break;

    case "fourmori_buff":
      act.allies.forEach(a => {
        if (
          a &&
          !a.fainted &&
          a.id !== act.attacker.id
        ) {
          applyMod(
            a,
            "vel",
            6,
            act.allies
          );
        }
      });

      msg += m.velBuff;

      break;

    case "eroe_splash": {
      const ea =
        act.enemies.find(
          e =>
            e &&
            !e.fainted &&
            e.id !== act.target.id
        );

      if (
        ea &&
        !ea.protectedThisTurn
      ) {
        const splashPreviousHp =
          ea.hp;

        ea.hp =
          Math.max(
            0,
            ea.hp - 3
          );

        if (triggerElmasHodl(ea)) {
          msg += ` · ${m.elmasHodl(ea.nome)}`;
        }

        msg += m.splash;

        if (
          ea.abilKey === "cenere_scoppio" &&
          !ea.abilityNullified
        ) {
          const triggered =
            triggerCenereAbility(
              ea,
              act.enemies,
              events,
              splashPreviousHp
            );

          if (triggered) {
            msg +=
              ` · ${ea.nome} attiva Cenere!`;
          }
        }

        if (ea.hp === 0) {
          ea.fainted = true;

          msg +=
            m.splashKo(ea.nome);
        }
      }

      break;
    }

        case "spinoff_expansion": {
      const reversed = applySpinoffExpansion(act.target, act.enemies);
      if (reversed !== null) {
        msg += ` · ${m.spinoffExpansion(act.target.nome, reversed)}`;
      }
      break;
    }

case "taomarco_defeat_buff":
      if (dmg > 0) {
        applyMod(
          act.attacker,
          "dif",
          1,
          act.allies
        );

        msg +=
          " · +1 DIF";
      }

      break;
  }

  /*
   * CENERE:
   * si attiva quando passa da 5 PS o più
   * a meno di 5 PS.
   */
  if (
    act.target.abilKey === "cenere_scoppio" &&
    !act.target.abilityNullified
  ) {
    const triggered =
      triggerCenereAbility(
        act.target,
        act.enemies,
        events,
        previousHp
      );

    if (triggered) {
      msg +=
        ` · ${m.explode(act.target.nome)}`;
    }
  }

  if (triggerMuccanzaPumpDump(act.attacker)) msg += " · Pump and Dump: -1 HP";

  if (act.target.hp === 0) {
    act.target.fainted = true;

    msg +=
      m.ko(act.target.nome);
  }

  log.push(msg);

  return {
    log,
    events
  };
}

export function applyEndOfTurn(
  allActive,
  lang = "it"
) {
  const log = [];
  const m = bm(lang);

  for (const s of allActive) {
    if (!s || s.fainted) continue;

    s.turnsInPlay =
      (s.turnsInPlay || 0) + 1;

    const abil =
      s.abilityNullified
        ? null
        : s.abilKey;

    if (
      abil === "slurpo_ath" &&
      s.turnsInPlay === 2 &&
      !s.slurpoAthTriggered
    ) {
      applyMod(s, "att", 3, allActive);
      s.slurpoAthTriggered = true;
      log.push("ATH: Slurpo raggiunge il terzo turno in campo e ottiene +3 ATT!");
    }

    // Dominance protegge solo durante il turno d'ingresso.
    s.dominanceProtected = false;

    if (s.statusEffect === "amarezza") {
      const bitternessDamage = getType(s) === "Amaro" ? 0 : getType(s) === "Dolce" ? 4 : 2;
      if (bitternessDamage > 0) {
        s.hp = Math.max(0, s.hp - bitternessDamage);
        log.push(lang === "en"
          ? `Bitterness: ${s.nome} loses ${bitternessDamage} HP.`
          : `Amarezza: ${s.nome} perde ${bitternessDamage} HP.`);
        if (s.hp <= 0) {
          s.fainted = true;
          log.push(lang === "en" ? `${s.nome} is knocked out!` : `${s.nome} è RIBALTATO!`);
        }
      } else {
        log.push(lang === "en"
          ? `Bitterness: ${s.nome} is immune as an Amaro.`
          : `Amarezza: ${s.nome} è immune perché Amaro.`);
      }
    }

    if (s.statusEffect === "abbiocco" && s.statusTurns > 0) {
      s.statusTurns -= 1;
      if (s.statusTurns <= 0) {
        s.statusEffect = null;
        log.push(lang === "en"
          ? `${s.nome} has shaken off its drowsiness.`
          : `${s.nome} si è ripreso dall'Abbiocco.`);
      }
    }

    if (s.statusEffect === "assetato" && s.statusTurns > 0) {
      s.statusTurns -= 1;
      if (s.statusTurns <= 0) {
        s.statusEffect = null;
        log.push(lang === "en"
          ? `${s.nome} is no longer Thirsty.`
          : `${s.nome} non è più Assetato.`);
      }
    }

    if (s.statusEffect === "inzuppato" && s.statusTurns > 0) {
      s.statusTurns -= 1;
      if (s.statusTurns <= 0) {
        s.statusEffect = null;
        log.push(lang === "en"
          ? `${s.nome} is no longer soaked.`
          : `${s.nome} non è più Inzuppato.`);
      }
    }

    if (
      abil === "nina_regen" &&
      s.hp < s.hpMax
    ) {
      const heal =
        Math.min(
          2,
          s.hpMax - s.hp
        );

      s.hp += heal;

      if (heal > 0) {
        log.push(
          m.regen(
            s.nome,
            heal
          )
        );
      }
    }

    s.cannotSwitch = false;

    s.protectedLastTurn =
      s.protectedThisTurn;

    s.protectedThisTurn = false;
  }

  return log;
}

export function onEntryDual(
  s,
  allies,
  enemies,
  mIt,
  mEn
) {
  const log_it = [];
  const log_en = [];

  if (!s || s.fainted) {
    return {
      log_it,
      log_en
    };
  }

  const abil =
    s.abilityNullified
      ? null
      : s.abilKey;

  s.blockFirstAttack = false;

  // Roccotà è completamente immune ai danni nel turno in cui entra in campo.
  // La protezione viene rimossa da applyEndOfTurnDual.
  if (abil === "roccota_dominance") {
    s.dominanceProtected = true;
    log_it.push("Dominance: Roccotà non subisce danni in questo turno.");
    log_en.push("Dominance: Roccotà is immune to damage this turn.");
  } else {
    s.dominanceProtected = false;
  }

  switch (abil) {
    case "ring_ape_spargimiele": {
      [...allies, ...enemies].forEach(target => {
        if (!target || target.fainted || target.id === s.id) return;

        const targetTeam = allies.some(
          a => a?.id === target.id
        ) ? allies : enemies;

        if (target.tipo === "Dolce") {
          applyMod(target, "att", 2, targetTeam);
          applyMod(target, "vel", 2, targetTeam);

          log_it.push(
            target.nome + " è ricoperto di miele: +2 ATT, +2 VEL"
          );
          log_en.push(
            target.nome + " is covered in honey: +2 ATK, +2 SPD"
          );
        } else if (target.tipo === "Salato") {
          applyMod(target, "att", -2, targetTeam);
          applyMod(target, "dif", -2, targetTeam);

          log_it.push(
            target.nome + " viene appesantito dal miele: -2 ATT, -2 DIF"
          );
          log_en.push(
            target.nome + " is weighed down by honey: -2 ATK, -2 DEF"
          );
        }
      });

      break;
    }

    case "sparkly_debuff":
      enemies.forEach(e => {
        if (
          e &&
          !e.fainted &&
          applyMod(
            e,
            "att",
            -3,
            enemies
          )
        ) {
          log_it.push(
            mIt.debuffAtt(e.nome)
          );

          log_en.push(
            mEn.debuffAtt(e.nome)
          );
        }
      });

      break;

    case "deb_aura":
      allies.forEach(a => {
        if (
          a &&
          !a.fainted &&
          a.tipo === "Robot" &&
          applyMod(
            a,
            "att",
            2,
            allies
          )
        ) {
          log_it.push(
            mIt.auraBuff(a.nome)
          );

          log_en.push(
            mEn.auraBuff(a.nome)
          );
        }
      });

      break;

    case "cillymbu_aura":
      allies.forEach(a => {
        if (
          a &&
          !a.fainted &&
          a.id !== s.id
        ) {
          applyMod(
            a,
            "att",
            3,
            allies
          );
        }
      });

      log_it.push(
        mIt.alliesBuff(s.nome)
      );

      log_en.push(
        mEn.alliesBuff(s.nome)
      );

      break;

    case "pepe_memecoin": {
      const ally =
        allies.find(
          a =>
            a &&
            !a.fainted &&
            a.id !== s.id
        );

      if (ally) {
        const stats = {
          att: ally.att,
          dif: ally.dif,
          vel: ally.vel
        };

        const lowest =
          Object.entries(stats)
            .sort(
              (a, b) =>
                a[1] - b[1]
            )[0][0];

        applyMod(
          ally,
          lowest,
          4,
          allies
        );

        log_it.push(
          mIt.memecoin(
            ally.nome,
            lowest.toUpperCase()
          )
        );

        log_en.push(
          mEn.memecoin(
            ally.nome,
            lowest.toUpperCase()
          )
        );
      }

      break;
    }

    case "riwupido_nullify":
      enemies.forEach(e => {
        if (
          e &&
          !e.fainted &&
          e.tipo === "Robot"
        ) {
          e.abilityNullified = true;

          log_it.push(
            mIt.nullified(e.nome)
          );

          log_en.push(
            mEn.nullified(e.nome)
          );
        }
      });

      break;

    case "pequeno_block": {
      const fastest =
        enemies
          .filter(
            e => e && !e.fainted
          )
          .sort(
            (a, b) =>
              effVel(b) -
              effVel(a)
          )[0];

      if (fastest) {
        fastest.blockFirstAttack =
          true;

        log_it.push(
          mIt.firstBlocked(
            fastest.nome
          )
        );

        log_en.push(
          mEn.firstBlocked(
            fastest.nome
          )
        );
      }

      break;
    }
  }

  return {
    log_it,
    log_en
  };
}

export function processActionDual(
  act,
  mIt,
  mEn
) {
  const log_it = [];
  const log_en = [];
  const events = [];

  if (
    !act ||
    act.attacker.fainted ||
    act.attacker.hp <= 0
  ) {
    return {
      log_it,
      log_en,
      events
    };
  }

  if (
    !act.target ||
    act.target.fainted
  ) {
    const newTarget =
      (act.enemies || []).find(
        e => e && !e.fainted
      );

    if (!newTarget) {
      return {
        log_it,
        log_en,
        events
      };
    }

    act = {
      ...act,
      target: newTarget
    };
  }

  if (act.attacker.blockFirstAttack) {
    act.attacker.blockFirstAttack = false;

    log_it.push(
      mIt.blocked(
        act.attacker.nome
      )
    );

    log_en.push(
      mEn.blocked(
        act.attacker.nome
      )
    );

    return {
      log_it,
      log_en,
      events
    };
  }

  // FIERO NONNO
  if (
    act.target?.protectedThisTurn
  ) {
    const enemies =
      act.enemies || [];

    const targetIndex =
      enemies.findIndex(
        e =>
          e &&
          e.id === act.target.id
      );

    const fieroIndex =
      enemies.findIndex(
        e =>
          e &&
          !e.fainted &&
          !e.abilityNullified &&
          e.abilKey ===
            "fierononno_swap" &&
          e.id !== act.target.id
      );

    if (
      targetIndex !== -1 &&
      fieroIndex !== -1
    ) {
      const protectedTarget =
        enemies[targetIndex];

      const fiero =
        enemies[fieroIndex];

      enemies[targetIndex] =
        fiero;

      enemies[fieroIndex] =
        protectedTarget;

      act.target = fiero;

      log_it.push(
        mIt.fieroSwap(
          protectedTarget.nome,
          fiero.nome
        )
      );

      log_en.push(
        mEn.fieroSwap(
          protectedTarget.nome,
          fiero.nome
        )
      );
    }
  }

  const forkRedirect = triggerShoboshiFork(act);

  const {
    dmg,
    bonus,
    immune,
    antislurpo,
    efficacy
  } = calcDamage(
    act.attacker,
    act.target
  );

  let msgIt =
    mIt.attacks(
      act.attacker.nome,
      act.target.nome
    );

  let msgEn =
    mEn.attacks(
      act.attacker.nome,
      act.target.nome
    );
  if (forkRedirect) {
    msgIt += ` · ${mIt.forkRedirect(forkRedirect.originalTarget.nome, forkRedirect.shoboshi.nome)}`;
    msgEn += ` · ${mEn.forkRedirect(forkRedirect.originalTarget.nome, forkRedirect.shoboshi.nome)}`;
  }

  if (antislurpo) {
    if (triggerMuccanzaPumpDump(act.attacker)) {
      msgIt += " · Pump and Dump: -1 HP";
      msgEn += " · Pump and Dump: -1 HP";
    }
    events.push({
      targetId: act.target.id,
      efficacy: "immune",
      dmg: 0
    });

    log_it.push(
      mIt.antislurpo(msgIt)
    );

    log_en.push(
      mEn.antislurpo(msgEn)
    );

    return {
      log_it,
      log_en,
      events
    };
  }

  if (
  act.target.protectedThisTurn
) {
  if (triggerBelligonghiUmamiGuard(act.target, act.attacker)) {
    msgIt += ` · Umami protettivo: ${act.attacker.nome} perde 2 HP`;
    msgEn += ` · Umami guard: ${act.attacker.nome} loses 2 HP`;
  }
  if (triggerMuccanzaPumpDump(act.attacker)) {
    msgIt += " · Pump and Dump: -1 HP";
    msgEn += " · Pump and Dump: -1 HP";
  }
  events.push({
    targetId: act.target.id,
    efficacy: "protected",
    dmg: 0
  });

  log_it.push(
    mIt.protected(msgIt)
  );

  log_en.push(
    mEn.protected(msgEn)
  );

  return {
    log_it,
    log_en,
    events
  };
}

  if (immune) {
    if (triggerMuccanzaPumpDump(act.attacker)) {
      msgIt += " · Pump and Dump: -1 HP";
      msgEn += " · Pump and Dump: -1 HP";
    }
    events.push({
      targetId: act.target.id,
      efficacy: "immune",
      dmg: 0
    });

    log_it.push(
      mIt.immune(msgIt)
    );

    log_en.push(
      mEn.immune(msgEn)
    );

    return {
      log_it,
      log_en,
      events
    };
  }

  events.push({
    targetId: act.target.id,
    efficacy,
    dmg
  });

  const previousHp =
    act.target.hp;

  act.target.hp =
    Math.max(
      0,
      act.target.hp - dmg
    );

  if (dmg > 0 && triggerElmasHodl(act.target)) {
    msgIt += ` · ${mIt.elmasHodl(act.target.nome)}`;
    msgEn += ` · ${mEn.elmasHodl(act.target.nome)}`;
  }

  /*
   * CENERE
   */
  if (
    act.target.abilKey === "cenere_scoppio" &&
    !act.target.abilityNullified
  ) {
    const triggered =
      triggerCenereAbility(
        act.target,
        act.enemies,
        events,
        previousHp
      );

    if (triggered) {
      msgIt +=
        ` · ${mIt.explode(act.target.nome)}`;

      msgEn +=
        ` · ${mEn.explode(act.target.nome)}`;
    }
  }

  if (bonus === 5) {
    msgIt +=
      mIt.superEffective;

    msgEn +=
      mEn.superEffective;
  } else if (bonus === -3) {
    msgIt +=
      mIt.notEffective;

    msgEn +=
      mEn.notEffective;
  }

  msgIt +=
    mIt.damage(dmg);

  msgEn +=
    mEn.damage(dmg);
  if (dmg > 0 && triggerToastyIgnifugo(act.target, act.attacker)) {
    msgIt += ` · ${mIt.toastyIgnifugo(act.target.nome)}`;
    msgEn += ` · ${mEn.toastyIgnifugo(act.target.nome)}`;
  }

  const abil =
    act.attacker.abilityNullified
      ? null
      : act.attacker.abilKey;

  switch (abil) {
    case "scrocco_slow":
      if (
        applyMod(
          act.target,
          "vel",
          -4,
          act.enemies
        )
      ) {
        msgIt +=
          ` · ${mIt.slowDebuff(act.target.nome)}`;

        msgEn +=
          ` · ${mEn.slowDebuff(act.target.nome)}`;
      }

      break;

    case "uesditti_debuff":
      if (
        applyMod(
          act.target,
          "dif",
          -4,
          act.enemies
        )
      ) {
        msgIt +=
          ` · ${mIt.defDebuff(act.target.nome)}`;

        msgEn +=
          ` · ${mEn.defDebuff(act.target.nome)}`;
      }

      break;

    case "lari_typechange":
      act.target.typeOverride =
        "Nuvola";

      msgIt +=
        ` · ${mIt.typeChange(act.target.nome)}`;

      msgEn +=
        ` · ${mEn.typeChange(act.target.nome)}`;

      break;

    case "pirimar_lpool":
      act.attacker.hp =
        Math.min(
          act.attacker.hpMax,
          act.attacker.hp + 6
        );

      msgIt +=
        mIt.lpool;

      msgEn +=
        mEn.lpool;

      break;

    case "nuvobetta_heal":
      act.attacker.hp =
        Math.min(
          act.attacker.hpMax,
          act.attacker.hp + 1
        );

      const na =
        act.allies.find(
          a =>
            a &&
            !a.fainted &&
            a.id !== act.attacker.id
        );

      if (na) {
        na.hp =
          Math.min(
            na.hpMax,
            na.hp + 2
          );

        msgIt +=
          mIt.heal;

        msgEn +=
          mEn.heal;
      }

      break;

    case "fourmori_buff":
      act.allies.forEach(a => {
        if (
          a &&
          !a.fainted &&
          a.id !== act.attacker.id
        ) {
          applyMod(
            a,
            "vel",
            6,
            act.allies
          );
        }
      });

      msgIt +=
        mIt.velBuff;

      msgEn +=
        mEn.velBuff;

      break;

    case "eroe_splash": {
      const ea =
        act.enemies.find(
          e =>
            e &&
            !e.fainted &&
            e.id !== act.target.id
        );

      if (
        ea &&
        !ea.protectedThisTurn
      ) {
        const splashPreviousHp =
          ea.hp;

        ea.hp =
          Math.max(
            0,
            ea.hp - 3
          );

        if (triggerElmasHodl(ea)) {
          msgIt += ` · ${mIt.elmasHodl(ea.nome)}`;
          msgEn += ` · ${mEn.elmasHodl(ea.nome)}`;
        }

        msgIt +=
          mIt.splash;

        msgEn +=
          mEn.splash;

        if (
          ea.abilKey === "cenere_scoppio" &&
          !ea.abilityNullified
        ) {
          const triggered =
            triggerCenereAbility(
              ea,
              act.enemies,
              events,
              splashPreviousHp
            );

          if (triggered) {
            msgIt +=
              ` · ${mIt.explode(ea.nome)}`;

            msgEn +=
              ` · ${mEn.explode(ea.nome)}`;
          }
        }

        if (ea.hp === 0) {
          ea.fainted = true;

          msgIt +=
            mIt.splashKo(
              ea.nome
            );

          msgEn +=
            mEn.splashKo(
              ea.nome
            );
        }
      }

      break;
    }

        case "spinoff_expansion": {
      const reversed = applySpinoffExpansion(act.target, act.enemies);
      if (reversed !== null) {
        msgIt += ` · ${mIt.spinoffExpansion(act.target.nome, reversed)}`;
        msgEn += ` · ${mEn.spinoffExpansion(act.target.nome, reversed)}`;
      }
      break;
    }

case "taomarco_defeat_buff":
      if (dmg > 0) {
        applyMod(
          act.attacker,
          "dif",
          1,
          act.allies
        );

        msgIt +=
          " · +1 DIF";

        msgEn +=
          " · +1 DEF";
      }

      break;
  }

  if (triggerMuccanzaPumpDump(act.attacker)) {
    msgIt += " · Pump and Dump: -1 HP";
    msgEn += " · Pump and Dump: -1 HP";
  }

  /*
   * KO DEL BERSAGLIO
   */
  if (act.target.hp === 0) {
    act.target.fainted = true;

    msgIt +=
      mIt.ko(
        act.target.nome
      );

    msgEn +=
      mEn.ko(
        act.target.nome
      );
  }

  log_it.push(msgIt);
  log_en.push(msgEn);

  return {
    log_it,
    log_en,
    events
  };
}

export function applyEndOfTurnDual(
  allActive,
  mIt,
  mEn
) {
  const log_it = [];
  const log_en = [];

  for (const s of allActive) {
    if (!s || s.fainted) continue;

    s.turnsInPlay =
      (s.turnsInPlay || 0) + 1;

    const abil =
      s.abilityNullified
        ? null
        : s.abilKey;

    if (
      abil === "slurpo_ath" &&
      s.turnsInPlay === 2 &&
      !s.slurpoAthTriggered
    ) {
      applyMod(s, "att", 3, allActive);
      s.slurpoAthTriggered = true;
      log_it.push("ATH: Slurpo raggiunge il terzo turno in campo e ottiene +3 ATT!");
      log_en.push("ATH: Slurpo gains +3 ATK for reaching its third turn in battle!");
    }

    // Dominance protegge solo durante il turno d'ingresso.
    s.dominanceProtected = false;

    if (
      abil === "nina_regen" &&
      s.hp < s.hpMax
    ) {
      const heal =
        Math.min(
          2,
          s.hpMax - s.hp
        );

      s.hp += heal;

      if (heal > 0) {
        log_it.push(
          mIt.regen(
            s.nome,
            heal
          )
        );

        log_en.push(
          mEn.regen(
            s.nome,
            heal
          )
        );
      }
    }

    s.cannotSwitch = false;

    s.protectedLastTurn =
      s.protectedThisTurn;

    s.protectedThisTurn = false;
  }

  return {
    log_it,
    log_en
  };
}

export function aiChooseActions(
  enemyActive,
  playerActive,
  enemyBench
) {
  return enemyActive.map(s => {
    if (!s || s.fainted) {
      return null;
    }

    const benchAlive =
      enemyBench.filter(
        b =>
          b &&
          !b.fainted
      );

    if (
      s.hp <= 4 &&
      benchAlive.length > 0
    ) {
      return {
        type: "switch",
        benchIdx:
          enemyBench.findIndex(
            b =>
              b &&
              !b.fainted
          )
      };
    }

    if (s.preferNonCombat && s.hp > 0) {
      if (!s.protectedLastTurn) return { type: "protect" };
      return null;
    }

    if (
      s.hp < 12 &&
      !s.protectedLastTurn &&
      Math.random() < 0.3
    ) {
      return {
        type: "protect"
      };
    }

    const targets =
      playerActive.filter(
        t =>
          t &&
          !t.fainted
      );

    if (targets.length === 0) {
      return null;
    }

    let best = targets[0];
    let bestDmg = -1;

    for (const t of targets) {
      const { dmg } =
        calcDamage(s, t);

      if (dmg > bestDmg) {
        bestDmg = dmg;
        best = t;
      }
    }

    return {
      type: "attack",
      targetId: best.id
    };
  });
}