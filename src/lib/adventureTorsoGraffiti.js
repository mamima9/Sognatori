export const ADVENTURE_TORSO_GRAFFITI_DISTRICTS = Object.freeze([
  "demone", "robot", "natura", "nuvola", "umano", "luce", "dolce",
  "marino", "orso", "mago", "salato", "arabnite", "amargenta",
]);

export function normalizeTorsoGraffitiDistrictId(value) {
  return typeof value === "string" && ADVENTURE_TORSO_GRAFFITI_DISTRICTS.includes(value) ? value : null;
}

export function normalizeTorsoGraffitiProgress(value) {
  const raw = Array.isArray(value?.districts_found) ? value.districts_found : [];
  const found = [...new Set(raw.map(normalizeTorsoGraffitiDistrictId).filter(Boolean))];
  const unlocked = value?.torso_unlocked === true || found.length === ADVENTURE_TORSO_GRAFFITI_DISTRICTS.length;
  return Object.freeze({
    districtsFound: Object.freeze(found),
    count: found.length,
    total: ADVENTURE_TORSO_GRAFFITI_DISTRICTS.length,
    torsoUnlocked: unlocked,
    missingDistricts: Object.freeze(ADVENTURE_TORSO_GRAFFITI_DISTRICTS.filter((id) => !found.includes(id))),
  });
}
