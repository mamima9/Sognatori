import { supabase } from "@/lib/supabase";

/**
 * Number of Sognatori each active participant must select for a Trust Gem trial.
 * With three players, exactly one participant chooses two Sognatori.
 */
export function getTrustTrialSelectionRules(activePlayerCount) {
  if (activePlayerCount === 1) return { min: 4, max: 4, total: 4, distribution: [4] };
  if (activePlayerCount === 2) return { min: 2, max: 2, total: 4, distribution: [2, 2] };
  if (activePlayerCount === 3) return { min: 1, max: 2, total: 4, distribution: [2, 1, 1] };
  if (activePlayerCount === 4) return { min: 1, max: 1, total: 4, distribution: [1, 1, 1, 1] };
  return null;
}

export function getTrustTrialActivePlayers(playerIds, excludedPlayerId = null) {
  return (Array.isArray(playerIds) ? playerIds : []).filter((id) => id !== excludedPlayerId);
}

export function validateTrustTrialTeamSelection(activePlayerCount, selections) {
  const rules = getTrustTrialSelectionRules(activePlayerCount);
  if (!rules || !Array.isArray(selections) || selections.length !== activePlayerCount) return false;
  const counts = selections.map((ids) => Array.isArray(ids) ? ids.length : 0).sort((a, b) => b - a);
  return counts.length === rules.distribution.length
    && counts.every((count, index) => count === rules.distribution[index])
    && selections.every((ids) => new Set(ids).size === ids.length);
}

export async function openTrustTrial(sessionId, districtId, bossId) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_open", {
    p_session_id: sessionId,
    p_district_id: districtId,
    p_boss_id: bossId,
  });
  if (error) throw error;
  return data;
}

export async function voteTrustTrialExclusion(roomId, excludedUserId) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_vote", {
    p_room_id: roomId,
    p_exclude_user_id: excludedUserId,
  });
  if (error) throw error;
  return data;
}

export async function submitTrustTrialTeam(roomId, sognatoreIds) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_submit_team", {
    p_room_id: roomId,
    p_sognatore_ids: sognatoreIds,
  });
  if (error) throw error;
  return data;
}

export async function cancelTrustTrial(roomId) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_cancel", {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}
