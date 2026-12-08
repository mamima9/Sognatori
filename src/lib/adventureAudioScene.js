const AUDIO_SCENES=Object.freeze({
 forest:{music:"lumequieto-forest",ambience:"forest-wind",musicGain:.72,ambienceGain:.28},
 lava:{music:"braciombra-forge",ambience:"embers-and-forge",musicGain:.76,ambienceGain:.32},
 circuit:{music:"ferrovia-circuit",ambience:"electric-hum",musicGain:.7,ambienceGain:.24},
 cloud:{music:"altacielo-sky",ambience:"high-altitude-wind",musicGain:.7,ambienceGain:.3},
 prairie:{music:"crocevia-road",ambience:"market-and-grass",musicGain:.72,ambienceGain:.26},
 sun:{music:"auroria-dawn",ambience:"sun-mirrors",musicGain:.74,ambienceGain:.22},
 candy:{music:"zucheria-sugar",ambience:"sugar-garden",musicGain:.72,ambienceGain:.24},
 ocean:{music:"marequieto-tide",ambience:"harbor-waves",musicGain:.7,ambienceGain:.34},
 mountain:{music:"zannaforte-highlands",ambience:"mountain-wind",musicGain:.72,ambienceGain:.3},
 arcane:{music:"arcania-ether",ambience:"rune-resonance",musicGain:.74,ambienceGain:.2},
 crystal:{music:"salmastra-crystal",ambience:"crystal-chimes",musicGain:.7,ambienceGain:.24},
 desert:{music:"arabnite-bazaar",ambience:"desert-market",musicGain:.76,ambienceGain:.3},
 coffee:{music:"amargenta-retrogusto",ambience:"greenhouse-and-roastery",musicGain:.72,ambienceGain:.24}
});
export const ADVENTURE_AUDIO_BIOMES = Object.freeze(Object.keys(AUDIO_SCENES));
export function getAdventureAudioScene(biome){const key=typeof biome==="string"?biome.trim().toLowerCase():"";const scene=AUDIO_SCENES[key]||AUDIO_SCENES.forest;return Object.freeze({...scene});}