import { supabase } from "@/lib/supabase";
export { getTrustTrialSelectionRules, getTrustTrialActivePlayers, validateTrustTrialTeamSelection } from "@/lib/adventureTrustTrialRules";

export async function openTrustTrial(sessionId, districtId, bossId) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_open", {
    p_session_id: sessionId, p_district_id: districtId, p_boss_id: bossId,
  });
  if (error) throw error;
  return data;
}

export async function voteTrustTrialExclusion(roomId, excludedUserId) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_vote", {
    p_room_id: roomId, p_exclude_user_id: excludedUserId,
  });
  if (error) throw error;
  return data;
}

export async function submitTrustTrialTeam(roomId, sognatoreIds) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_submit_team", {
    p_room_id: roomId, p_sognatore_ids: sognatoreIds,
  });
  if (error) throw error;
  return data;
}

export async function cancelTrustTrial(roomId) {
  const { data, error } = await supabase.rpc("adventure_trust_trial_cancel", { p_room_id: roomId });
  if (error) throw error;
  return data;
}
