/* XY Lab UI. Runs inside WebView2; all engine work happens in C#. */

const SCHEMA = window.SCHEMA;
const FIELDS = SCHEMA.fields;
const SECTIONS = SCHEMA.sections;
const SECTION_BY_ID = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
const STORAGE_KEY = "xy-lab-kalos.state.v1";

const ICONS = {
  setup: `<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>`,
  presets: `<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg>`,
  starters: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M4 12h16"/><circle cx="12" cy="12" r="2.2"/></svg>`,
  wild: `<svg viewBox="0 0 24 24"><path d="M5 20c0-7 4-12 14-13-1 9-6 13-14 13Z"/><path d="M5 20c2-5 6-8 10-9"/></svg>`,
  trainers: `<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3.5 20c.4-4 2.3-6 5.5-6s5.1 2 5.5 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15 14.5c3.1-.3 5 1.5 5.5 5"/></svg>`,
  pokemon: `<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M3 12h4M17 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/><circle cx="12" cy="12" r="3.4"/></svg>`,
  evolutions: `<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h5a3 3 0 0 1 3 3v6"/><path d="m14 13 2 2 2-2"/></svg>`,
  moves: `<svg viewBox="0 0 24 24"><path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9Z"/></svg>`,
  tms: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v3M20 12h-3M12 20v-3M4 12h3"/></svg>`,
  items: `<svg viewBox="0 0 24 24"><path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9 13h6"/></svg>`,
  world: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>`,
  general: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1a7 7 0 0 0-1.7-1L14.5 3h-5l-.3 3.1a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L5.1 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.3 3.1h5l.3-3.1a7 7 0 0 0 1.7-1l2.4 1 2-3.4-2-1.5c.1-.3.1-.7.1-1Z"/></svg>`,
  gen7: `<svg viewBox="0 0 24 24"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></svg>`,
  all: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  logout: `<svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/></svg>`,
  upload: `<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>`,
  folder: `<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></svg>`,
  dice: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="12" cy="12" r="1"/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>`,
  seed: `<svg viewBox="0 0 24 24"><path d="M12 21c5-4 7-8 7-11a7 7 0 1 0-14 0c0 3 2 7 7 11Z"/><path d="M12 8v5M9.5 10.5 12 8l2.5 2.5"/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg>`,
};

const MISC_TWEAKS = [
  { value: 8, label: "Fastest Text", help: "Skip text scrolling delays." },
  { value: 256, label: "Fast Egg Hatching", help: "Minimum egg cycles." },
  { value: 4096, label: "Ban Lucky Egg", help: "Keep Lucky Egg out of random item pools." },
  { value: 128, label: "National Dex at start", help: "Unlock the National Dex immediately." },
  { value: 131072, label: "Retain temporary formes", help: "Don't revert temporary alt formes after battle/reset." },
  { value: 33554432, label: "No EV yields", help: "Defeated Pokémon give no EVs." },
];

const PRESETS = {
  balanced: {
    name: "Balanced",
    badge: "Recommended",
    accent: "#36d399",
    description: "A complete but fair run: similar strength, type-aware moves, no legendary soup, and +10% levels.",
    tags: ["Wild + trainers", "Similar strength", "Type-aware"],
    values: {
      startersMod: "RANDOM_BASIC",
      startersTypeMod: "FIRE_WATER_GRASS",
      startersNoLegendaries: true,
      staticPokemonMod: "SIMILAR_STRENGTH",
      randomizeWildPokemon: true,
      wildPokemonZoneMod: "GAME",
      similarStrengthEncounters: true,
      wildPokemonEvolutionMod: "KEEP_STAGE",
      blockWildLegendaries: true,
      wildLevelsModified: true,
      wildLevelModifier: 10,
      randomizeWildPokemonHeldItems: true,
      banBadRandomWildPokemonHeldItems: true,
      trainersMod: "DISTRIBUTED",
      trainersUsePokemonOfSimilarStrength: true,
      trainersBlockLegendaries: true,
      trainersLevelModified: true,
      trainersLevelModifier: 10,
      randomizeHeldItemsForRegularTrainerPokemon: true,
      betterRegularTrainerMovesets: true,
      baseStatisticsMod: "SHUFFLE",
      speciesTypesMod: "RANDOM_FOLLOW_EVOLUTIONS",
      abilitiesMod: "RANDOMIZE",
      banBadAbilities: true,
      banTrappingAbilities: true,
      banNegativeAbilities: true,
      evolutionsMod: "RANDOM",
      evosSimilarStrength: true,
      evosSameTyping: true,
      changeImpossibleEvolutions: true,
      removeTimeBasedEvolutions: true,
      makeEvolutionsEasier: true,
      movesetsMod: "RANDOM_PREFER_SAME_TYPE",
      blockBrokenMovesetMoves: true,
      tmsMod: "RANDOM",
      tmsHmsCompatibilityMod: "RANDOM_PREFER_TYPE",
      fullHMCompat: true,
      tmLevelUpMoveSanity: true,
      tmsFollowEvolutions: true,
      blockBrokenTMMoves: true,
      fieldItemsMod: "RANDOM",
      banBadRandomFieldItems: true,
      shopItemsMod: "RANDOM",
      banBadRandomShopItems: true,
      banOPShopItems: true,
      guaranteeEvolutionItems: true,
      pickupItemsMod: "RANDOM",
      banBadRandomPickupItems: true,
      currentMiscTweaks: 8 | 256,
    },
  },
  chaos: {
    name: "Chaos",
    badge: "Anything goes",
    accent: "#ec4c62",
    description: "Random types, stats, abilities, moves, evolutions, shops and the type chart. Expect nonsense.",
    tags: ["Everything random", "Type chart", "Move data"],
    values: {
      startersMod: "COMPLETELY_RANDOM",
      startersTypeMod: "NONE",
      startersNoLegendaries: false,
      allowStarterAltFormes: true,
      randomizeStartersHeldItems: true,
      staticPokemonMod: "COMPLETELY_RANDOM",
      allowStaticAltFormes: true,
      swapStaticMegaEvos: true,
      staticLevelModified: true,
      staticLevelModifier: 15,
      randomizeWildPokemon: true,
      wildPokemonZoneMod: "GAME",
      wildPokemonTypeMod: "RANDOM_THEMES",
      wildPokemonEvolutionMod: "NONE",
      similarStrengthEncounters: false,
      blockWildLegendaries: false,
      wildLevelsModified: true,
      wildLevelModifier: 30,
      allowWildAltFormes: true,
      randomizeWildPokemonHeldItems: true,
      trainersMod: "RANDOM",
      trainersUsePokemonOfSimilarStrength: false,
      trainersBlockLegendaries: false,
      trainersLevelModified: true,
      trainersLevelModifier: 30,
      trainersEvolveTheirPokemon: true,
      allowTrainerAlternateFormes: true,
      swapTrainerMegaEvos: true,
      randomizeHeldItemsForRegularTrainerPokemon: true,
      betterRegularTrainerMovesets: true,
      additionalRegularTrainerPokemon: 1,
      diverseTypesForRegularTrainers: true,
      baseStatisticsMod: "RANDOM",
      bstMod: "RANDOM",
      bstBuffNerfMaxPercentage: 50,
      speciesTypesMod: "COMPLETELY_RANDOM",
      abilitiesMod: "RANDOMIZE",
      allowWonderGuard: true,
      pokemonPalettesMod: "RANDOM",
      pokemonPalettesFollowTypes: true,
      evolutionsMod: "RANDOM",
      evosForceChange: true,
      evosAllowAltFormes: true,
      evosNoConvergence: true,
      adjustEvolutionLevels: true,
      changeImpossibleEvolutions: true,
      removeTimeBasedEvolutions: true,
      makeEvolutionsEasier: true,
      movesetsMod: "COMPLETELY_RANDOM",
      movesetsForceGoodDamaging: true,
      blockBrokenMovesetMoves: true,
      randomizeMovePowers: true,
      randomizeMoveAccuracies: true,
      randomizeMovePPs: true,
      randomizeMoveTypes: true,
      randomizeMoveCategory: true,
      randomizeMoveNames: true,
      tmsMod: "RANDOM",
      tmsHmsCompatibilityMod: "COMPLETELY_RANDOM",
      fullHMCompat: true,
      keepFieldMoveTMs: true,
      tmsForceGoodDamaging: true,
      blockBrokenTMMoves: true,
      moveTutorMovesMod: "RANDOM",
      moveTutorsCompatibilityMod: "COMPLETELY_RANDOM",
      keepFieldMoveTutors: true,
      blockBrokenTutorMoves: true,
      fieldItemsMod: "RANDOM_EVEN",
      banBadRandomFieldItems: true,
      shopItemsMod: "RANDOM",
      banBadRandomShopItems: true,
      banOPShopItems: true,
      guaranteeEvolutionItems: true,
      guaranteeXItems: true,
      balanceShopPrices: true,
      pickupItemsMod: "RANDOM",
      banBadRandomPickupItems: true,
      typeEffectivenessMod: "RANDOM",
      inverseTypesRandomImmunities: true,
      currentMiscTweaks: 8 | 256,
    },
  },
  themed: {
    name: "Type Themed",
    badge: "Cohesive",
    accent: "#3f8cff",
    description: "Wild areas and trainers lean into type themes. Evolutions and moves keep the theme alive.",
    tags: ["Type themes", "Same-type evos", "Trainers"],
    values: {
      startersMod: "RANDOM_BASIC",
      startersTypeMod: "TRIANGLE",
      startersNoLegendaries: true,
      staticPokemonMod: "SIMILAR_STRENGTH",
      randomizeWildPokemon: true,
      wildPokemonZoneMod: "NAMED_LOCATION",
      wildPokemonTypeMod: "RANDOM_THEMES",
      keepWildTypeThemes: true,
      wildPokemonEvolutionMod: "KEEP_STAGE",
      similarStrengthEncounters: true,
      blockWildLegendaries: true,
      wildLevelsModified: true,
      wildLevelModifier: 10,
      trainersMod: "TYPE_THEMED",
      trainersUsePokemonOfSimilarStrength: true,
      trainersMatchTypingDistribution: true,
      trainersBlockLegendaries: true,
      trainersLevelModified: true,
      trainersLevelModifier: 10,
      trainersEvolveTheirPokemon: true,
      betterRegularTrainerMovesets: true,
      abilitiesMod: "RANDOMIZE",
      evolutionsMod: "RANDOM",
      evosSameTyping: true,
      evosSimilarStrength: true,
      changeImpossibleEvolutions: true,
      removeTimeBasedEvolutions: true,
      movesetsMod: "RANDOM_PREFER_SAME_TYPE",
      tmsMod: "RANDOM",
      tmsHmsCompatibilityMod: "RANDOM_PREFER_TYPE",
      fullHMCompat: true,
      fieldItemsMod: "RANDOM",
      shopItemsMod: "RANDOM",
      pickupItemsMod: "RANDOM",
      currentMiscTweaks: 8 | 256,
    },
  },
  nuzlocke: {
    name: "Nuzlocke",
    badge: "Hard mode",
    accent: "#f6c453",
    description: "A tougher main-playthrough curve, better trainer moves, held items and a little level pressure.",
    tags: ["Harder fights", "No dupes", "Main story"],
    values: {
      startersMod: "RANDOM_BASIC",
      startersTypeMod: "FIRE_WATER_GRASS",
      startersNoLegendaries: true,
      staticPokemonMod: "SIMILAR_STRENGTH",
      randomizeWildPokemon: true,
      wildPokemonZoneMod: "NAMED_LOCATION",
      similarStrengthEncounters: true,
      wildPokemonEvolutionMod: "KEEP_STAGE",
      blockWildLegendaries: true,
      wildLevelsModified: true,
      wildLevelModifier: 10,
      trainersMod: "MAINPLAYTHROUGH",
      trainersUsePokemonOfSimilarStrength: true,
      trainersAvoidDuplicates: true,
      trainersBlockLegendaries: true,
      trainersLevelModified: true,
      trainersLevelModifier: 15,
      trainersEvolveTheirPokemon: true,
      betterBossTrainerMovesets: true,
      betterImportantTrainerMovesets: true,
      betterRegularTrainerMovesets: true,
      diverseTypesForBossTrainers: true,
      diverseTypesForImportantTrainers: true,
      randomizeHeldItemsForRegularTrainerPokemon: true,
      abilitiesMod: "RANDOMIZE",
      evolutionsMod: "RANDOM",
      evosSimilarStrength: true,
      changeImpossibleEvolutions: true,
      makeEvolutionsEasier: true,
      removeTimeBasedEvolutions: true,
      movesetsMod: "RANDOM_PREFER_SAME_TYPE",
      blockBrokenMovesetMoves: true,
      tmsMod: "RANDOM",
      tmsHmsCompatibilityMod: "RANDOM_PREFER_TYPE",
      fullHMCompat: true,
      fieldItemsMod: "SHUFFLE",
      shopItemsMod: "SHUFFLE",
      pickupItemsMod: "RANDOM",
      currentMiscTweaks: 8 | 256,
    },
  },
  soullink: {
    name: "SoulLink",
    badge: "Co-op",
    accent: "#ff7ab6",
    description: "Built for two-player SoulLink: use the exact same seed, ROM and settings on both machines so linked encounters match.",
    tags: ["Same seed", "Linked pairs", "Balanced"],
    note: "SoulLink: both players must use the same dump, update, settings and seed.",
    values: {
      startersMod: "RANDOM_BASIC",
      startersTypeMod: "FIRE_WATER_GRASS",
      startersNoLegendaries: true,
      staticPokemonMod: "SIMILAR_STRENGTH",
      randomizeWildPokemon: true,
      wildPokemonZoneMod: "ENCOUNTER_SET",
      similarStrengthEncounters: true,
      wildPokemonEvolutionMod: "KEEP_STAGE",
      blockWildLegendaries: true,
      wildLevelsModified: true,
      wildLevelModifier: 10,
      randomizeWildPokemonHeldItems: true,
      banBadRandomWildPokemonHeldItems: true,
      trainersMod: "DISTRIBUTED",
      rivalCarriesStarterThroughout: true,
      trainersUsePokemonOfSimilarStrength: true,
      trainersAvoidDuplicates: true,
      trainersMatchTypingDistribution: true,
      trainersBlockLegendaries: true,
      trainersLevelModified: true,
      trainersLevelModifier: 10,
      trainersEvolveTheirPokemon: true,
      randomizeHeldItemsForRegularTrainerPokemon: true,
      betterRegularTrainerMovesets: true,
      baseStatisticsMod: "SHUFFLE",
      speciesTypesMod: "RANDOM_FOLLOW_EVOLUTIONS",
      abilitiesMod: "RANDOMIZE",
      banBadAbilities: true,
      banTrappingAbilities: true,
      banNegativeAbilities: true,
      evolutionsMod: "RANDOM",
      evosSimilarStrength: true,
      evosSameTyping: true,
      changeImpossibleEvolutions: true,
      removeTimeBasedEvolutions: true,
      makeEvolutionsEasier: true,
      movesetsMod: "RANDOM_PREFER_SAME_TYPE",
      blockBrokenMovesetMoves: true,
      tmsMod: "RANDOM",
      tmsHmsCompatibilityMod: "RANDOM_PREFER_TYPE",
      fullHMCompat: true,
      tmLevelUpMoveSanity: true,
      tmsFollowEvolutions: true,
      blockBrokenTMMoves: true,
      fieldItemsMod: "RANDOM",
      banBadRandomFieldItems: true,
      shopItemsMod: "RANDOM",
      banBadRandomShopItems: true,
      banOPShopItems: true,
      guaranteeEvolutionItems: true,
      pickupItemsMod: "RANDOM",
      banBadRandomPickupItems: true,
      currentMiscTweaks: 8 | 256,
    },
  },
  minimal: {
    name: "Minimal",
    badge: "Low chaos",
    accent: "#a98bff",
    description: "Only the encounter tables, trainers, starters and statics change. Stats, types, moves and items stay vanilla.",
    tags: ["Encounters only", "Vanilla traits", "Fast"],
    values: {
      startersMod: "RANDOM_BASIC",
      staticPokemonMod: "SIMILAR_STRENGTH",
      randomizeWildPokemon: true,
      wildPokemonZoneMod: "ENCOUNTER_SET",
      similarStrengthEncounters: true,
      blockWildLegendaries: true,
      trainersMod: "DISTRIBUTED",
      trainersUsePokemonOfSimilarStrength: true,
      trainersBlockLegendaries: true,
      randomizeHeldItemsForRegularTrainerPokemon: true,
      changeImpossibleEvolutions: true,
      currentMiscTweaks: 8,
    },
  },
};

const DEFAULT_VALUES = {};
for (const [key, field] of Object.entries(FIELDS)) {
  DEFAULT_VALUES[key] = parseDefault(field);
}

const state = {
  values: clone(DEFAULT_VALUES),
  rom: null,
  update: null,
  output: null,
  seed: "",
  simpleMode: true,
  section: "starters",
  view: "setup",
  preset: null,
  search: "",
  running: false,
  engine: null,
  romInfo: null,
  infoLoading: false,
  lastRun: null,
  log: [],
  runPercent: 0,
  runTimer: null,
  runStartedAt: null,
  initialized: false,
  installing: false,
};

let saveTimer = null;
let searchDebounce = null;

/* ------------------------------------------------------------------------- */
/* Boot                                                                      */
/* ------------------------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {
  hydrateStaticIcons();
  loadState();
  applyDeepLink();
  renderSideNav();
  renderPresetCards();
  renderPresetList();
  bindEvents();
  renderAll();
  resetMainScroll();
  post("ready");
  setTimeout(() => {
    if (!state.initialized) {
      post("ready");
    }
  }, 900);
});

function applyDeepLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const section = params.get("section");
    if (view === "settings" && section && SECTION_BY_ID[section]) {
      state.view = "settings";
      state.section = section;
    } else if (view === "all" || view === "presets" || view === "setup") {
      state.view = view;
    }
  } catch {
    // Ignore malformed deep links.
  }
}

function hydrateStaticIcons() {
  document.getElementById("dropIcon").innerHTML = ICONS.upload;
  document.getElementById("pathIcon").innerHTML = ICONS.folder;
  document.getElementById("btnDice").innerHTML = ICONS.dice;
  document.querySelectorAll(".search-icon").forEach(el => { el.innerHTML = ICONS.search; });
  document.getElementById("sumOutIcon").innerHTML = ICONS.folder;
  document.getElementById("sumSeedIcon").innerHTML = ICONS.seed;
}

function post(cmd, payload = {}) {
  if (window.chrome?.webview) {
    window.chrome.webview.postMessage({ cmd, payload });
  } else {
    console.log("post", cmd, payload);
  }
}

if (window.chrome?.webview) {
  window.chrome.webview.addEventListener("message", event => {
    try {
      handleHostMessage(event.data);
    } catch (error) {
      console.error(error);
      toast("UI error: " + error.message, "error");
    }
  });
}

function handleHostMessage(message) {
  if (!message || !message.type) return;
  switch (message.type) {
    case "init":
      state.initialized = true;
      if (!state.output && message.defaultOutput) state.output = message.defaultOutput;
      renderAll();
      resetMainScroll();
      if (state.migratedEvolution) {
        state.migratedEvolution = false;
        toast("Updated your saved Evolutions setting from “Random every level” to “Random” to avoid a UPR-FVX 1.6.3 hang.", "info");
      }
      break;
    case "engine":
      state.engine = message;
      renderEngine();
      renderRunbar();
      updateStartButtons();
      break;
    case "romSelected":
      state.rom = {
        path: message.path,
        name: message.name,
        size: message.size,
        folder: message.folder,
      };
      state.romInfo = null;
      state.infoLoading = false;
      state.preset = null;
      saveState();
      renderSetup();
      renderRunbar();
      break;
    case "romInspecting":
      state.infoLoading = true;
      renderSetup();
      break;
    case "romInfo":
      state.infoLoading = false;
      state.romInfo = message;
      renderSetup();
      renderRunbar();
      break;
    case "updateSelected":
      state.update = { path: message.path, name: message.name, size: message.size };
      saveState();
      renderSetup();
      renderRunbar();
      break;
    case "outputSelected":
      state.output = message.path;
      saveState();
      renderSetup();
      renderRunbar();
      break;
    case "runStarted":
      startRunUI();
      break;
    case "log":
      appendLog(message.line || "");
      break;
    case "runFinished":
      finishRunUI(message);
      break;
    case "toast":
      toast(message.message || "", message.kind || "info");
      break;
    case "engineInstallStarted":
      state.installing = true;
      renderEngine();
      break;
    case "engineInstallProgress":
      state.engine = { ...(state.engine || {}), installing: true };
      renderEngine(message.message, message.percent);
      break;
    case "engineInstallFinished":
      state.installing = false;
      renderEngine();
      if (!message.success) toast(message.error || "Engine install failed.", "error");
      break;
    case "presetLoaded":
      loadPresetJson(message.json);
      break;
    case "settingsImported":
      importRnqsValues(message.values || {});
      break;
    default:
      break;
  }
}

/* ------------------------------------------------------------------------- */
/* State helpers                                                             */
/* ------------------------------------------------------------------------- */

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function parseDefault(field) {
  const raw = field.default;
  if (field.special === "restrictions") return parseRestrictions(raw);
  if (field.special === "miscTweaks") return parseInt(raw || "0", 10) || 0;
  if (field.special === "customStarters") return parseCsv(raw, 3).map(n => parseInt(n, 10) || 1);
  if (field.special === "battleStyle") return parseBattleStyle(raw);
  if (field.type === "bool") return raw === "true";
  if (field.type === "int") return parseInt(raw || "0", 10) || 0;
  if (field.type === "enum") {
    if (field.key === "selectedEXPCurve" && !raw) return "MEDIUM_FAST";
    if (field.key === "startersSingleType" && !raw) return "NORMAL";
    return raw;
  }
  return raw;
}

function normalizeValue(field, value) {
  if (value === undefined || value === null) return parseDefault(field);
  if (field.special === "restrictions") {
    if (typeof value === "string") return parseRestrictions(value);
    if (typeof value === "object" && Array.isArray(value.gens)) {
      return { relatives: !!value.relatives, gens: value.gens.map(Number).filter(n => n >= 1 && n <= 7) };
    }
    return parseDefault(field);
  }
  if (field.special === "miscTweaks") {
    return typeof value === "number" ? value : parseInt(value, 10) || 0;
  }
  if (field.special === "customStarters") {
    if (Array.isArray(value)) return value.slice(0, 3).map(n => parseInt(n, 10) || 1);
    return parseCsv(String(value), 3).map(n => parseInt(n, 10) || 1);
  }
  if (field.special === "battleStyle") {
    if (typeof value === "string") return parseBattleStyle(value);
    if (typeof value === "object") {
      return {
        mod: value.mod || "UNCHANGED",
        style: value.style || "SINGLE_BATTLE",
      };
    }
    return parseDefault(field);
  }
  if (field.type === "bool") {
    return value === true || value === "true" || value === "1";
  }
  if (field.type === "int") {
    const n = typeof value === "number" ? value : parseInt(value, 10);
    return Number.isFinite(n) ? n : parseDefault(field);
  }
  if (field.type === "enum") {
    const valid = (field.options || []).some(o => o.value === value);
    if (valid) return value;
    if (field.key === "selectedEXPCurve") return "MEDIUM_FAST";
    return parseDefault(field);
  }
  return value;
}

function parseRestrictions(raw) {
  const result = { relatives: true, gens: [1, 2, 3, 4, 5, 6, 7] };
  if (!raw) return result;
  if (typeof raw === "object" && Array.isArray(raw.gens)) {
    return { relatives: raw.relatives !== false, gens: raw.gens.map(Number) };
  }
  for (const part of String(raw).split(";")) {
    const [key, value = ""] = part.split("=");
    if (key === "relatives") result.relatives = value === "1" || value === "true";
    if (key === "gens") {
      result.gens = value.split(",").map(Number).filter(n => n >= 1 && n <= 7);
    }
  }
  return result;
}

function parseBattleStyle(raw) {
  const result = { mod: "UNCHANGED", style: "SINGLE_BATTLE" };
  if (!raw) return result;
  if (typeof raw === "object") {
    return {
      mod: raw.mod || "UNCHANGED",
      style: raw.style || "SINGLE_BATTLE",
    };
  }
  for (const part of String(raw).split(";")) {
    const [key, value = ""] = part.split("=");
    if (key === "mod" && value) result.mod = value;
    if (key === "style" && value) result.style = value;
  }
  return result;
}

function parseCsv(raw, length = 0) {
  const parts = String(raw || "").split(",").map(s => s.trim());
  while (length && parts.length < length) parts.push("0");
  return parts;
}

function serializeValue(field, value) {
  if (field.special === "restrictions") {
    return `relatives=${value.relatives ? 1 : 0};gens=${value.gens.join(",")}`;
  }
  if (field.special === "miscTweaks") {
    return String(value);
  }
  if (field.special === "customStarters") {
    return value.join(",");
  }
  if (field.special === "battleStyle") {
    return `mod=${value.mod};style=${value.style}`;
  }
  if (field.type === "bool") return value ? "true" : "false";
  if (field.type === "int") return String(value);
  return String(value ?? "");
}

function serializeAll() {
  const result = {};
  for (const [key, field] of Object.entries(FIELDS)) {
    result[key] = serializeValue(field, state.values[key]);
  }
  return result;
}

function valuesEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function changedCount() {
  let count = 0;
  for (const [key, field] of Object.entries(FIELDS)) {
    if (!valuesEqual(state.values[key], DEFAULT_VALUES[key])) count++;
  }
  return count;
}

function sectionChanged(sectionId) {
  const section = SECTION_BY_ID[sectionId];
  if (!section) return 0;
  let count = 0;
  for (const key of section.fields) {
    if (!valuesEqual(state.values[key], DEFAULT_VALUES[key])) count++;
  }
  return count;
}

function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const payload = {
        version: 1,
        values: state.values,
        output: state.output,
        seed: state.seed,
        simpleMode: state.simpleMode,
        preset: state.preset,
        rom: state.rom,
        update: state.update,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Local storage can be disabled; the app still works.
    }
  }, 220);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.version !== 1) return;
    if (saved.values) {
      for (const [key, value] of Object.entries(saved.values)) {
        if (FIELDS[key]) state.values[key] = normalizeValue(FIELDS[key], value);
      }
    }
    if (saved.output) state.output = saved.output;
    if (saved.seed) state.seed = saved.seed;
    if (typeof saved.simpleMode === "boolean") state.simpleMode = saved.simpleMode;
    if (saved.preset) state.preset = saved.preset;
    if (saved.rom) state.rom = saved.rom;
    if (saved.update) state.update = saved.update;
    if (state.values.evolutionsMod === "RANDOM_EVERY_LEVEL") {
      state.values.evolutionsMod = "RANDOM";
      state.preset = null;
      state.migratedEvolution = true;
      saveState();
    }
  } catch {
    // Ignore invalid saved state.
  }
}

function applyPreset(name, silent = false) {
  const preset = PRESETS[name];
  if (!preset) return;
  state.values = clone(DEFAULT_VALUES);
  for (const [key, value] of Object.entries(preset.values)) {
    if (!FIELDS[key]) continue;
    state.values[key] = normalizeValue(FIELDS[key], value);
  }
  state.preset = name;
  saveState();
  renderAll();
  if (!silent) toast(preset.note || `${preset.name} preset applied.`, "success");
}

/* ------------------------------------------------------------------------- */
/* Navigation and rendering                                                  */
/* ------------------------------------------------------------------------- */

function setView(view, section) {
  state.view = view;
  if (section) state.section = section;
  state.search = "";
  document.getElementById("searchInput").value = "";
  document.getElementById("searchInputAll").value = "";
  renderAll();
  document.querySelector(".main").scrollTop = 0;
}

function resetMainScroll() {
  requestAnimationFrame(() => {
    const main = document.querySelector(".main");
    if (main) main.scrollTop = 0;
  });
}

function renderAll() {
  renderSideNav();
  renderViewVisibility();
  renderSetup();
  renderSettings();
  renderRunbar();
  renderEngine();
  updateStartButtons();
}

function renderViewVisibility() {
  const views = {
    setup: document.getElementById("setupView"),
    settings: document.getElementById("settingsView"),
    presets: document.getElementById("presetsView"),
    all: document.getElementById("allView"),
  };
  for (const [id, el] of Object.entries(views)) {
    el.classList.toggle("hidden", state.view !== id);
  }
  document.getElementById("simpleToggle").checked = state.simpleMode;
  document.getElementById("modeTitle").textContent = state.simpleMode ? "Simple mode" : "Advanced mode";
  document.getElementById("modeSub").textContent = state.simpleMode
    ? "Only the settings that matter most"
    : "Every option, including niche ones";
  document.getElementById("btnResetSection").textContent =
    state.view === "all" ? "Reset all" : "Reset section";}

function renderSideNav() {
  const nav = document.getElementById("sideNav");
  const total = changedCount();
  const items = [
    { id: "setup", label: "Setup & ROM", icon: "setup", count: 0 },
    { id: "presets", label: "Presets", icon: "presets", count: 0 },
  ];
  let html = items.map(item => navItemHtml(item, state.view === item.id)).join("");
  html += `<div class="side-label" style="margin-top:18px">SETTINGS</div>`;
  for (const section of SECTIONS) {
    const count = sectionChanged(section.id);
    const active = state.view === "settings" && state.section === section.id;
    html += navItemHtml(
      { id: section.id, label: section.name, icon: section.id, count, number: section.number },
      active
    );
  }
  html += `<button class="side-item ${state.view === "all" ? "active" : ""}" data-nav="all">
    <span class="nav-icon">${ICONS.all}</span>
    <span class="nav-label">All settings</span>
    <span class="nav-count">${total}</span>
  </button>`;
  nav.innerHTML = html;
  nav.querySelectorAll("[data-nav]").forEach(item => {
    item.addEventListener("click", () => {
      const id = item.dataset.nav;
      if (id === "setup") setView("setup");
      else if (id === "presets") setView("presets");
      else if (id === "all") setView("all");
      else setView("settings", id);
    });
  });
}

function navItemHtml(item, active) {
  const icon = ICONS[item.icon] || ICONS.general;
  const count = item.count > 0 ? `<span class="nav-count">${item.count}</span>` : "";
  return `<button class="side-item ${active ? "active" : ""}" data-nav="${item.id}">
    <span class="nav-icon">${icon}</span>
    <span class="nav-label">${escapeHtml(item.label)}</span>
    ${count}
  </button>`;
}

function renderSetup() {
  const rom = state.rom;
  const hasRom = !!rom;
  document.getElementById("dropzone").classList.toggle("hidden", hasRom);
  document.getElementById("romSelected").classList.toggle("hidden", !hasRom);
  document.getElementById("romFormat").textContent = hasRom
    ? rom.name.split(".").pop().toUpperCase()
    : ".3DS / .CCI / .CIA";

  if (hasRom) {
    document.getElementById("romName").textContent = rom.name;
    document.getElementById("romSub").textContent =
      `${formatBytes(rom.size)} · ${shortenPath(rom.path, 58)}`;
  }

  const detected = document.getElementById("romDetected");
  const warning = document.getElementById("romWarning");
  const info = state.romInfo;
  if (info?.ok) {
    const expected = /pokemon\s+(x|y)\b/i.test(info.name || "");
    detected.classList.remove("hidden");
    warning.classList.toggle("hidden", expected && info.valid !== false);
    document.getElementById("romDetectedText").textContent = info.valid === false
      ? `${info.name || "3DS game"} · checksum warning`
      : `Detected ${info.name || "3DS game"}`;
    document.getElementById("romCode").textContent = info.code || "";
    if (!expected) {
      warning.textContent = "This looks like a different Gen 6/7 game. UPR-FVX can still process it, but XY Lab is tuned for X/Y.";
    } else if (info.valid === false) {
      warning.textContent = "The ROM header checksum looks invalid. The randomizer may refuse it; use a fresh, decrypted dump.";
    } else {
      warning.textContent = "";
    }
  } else if (state.infoLoading) {
    detected.classList.remove("hidden");
    warning.classList.add("hidden");
    document.getElementById("romDetectedText").textContent = "Identifying game…";
    document.getElementById("romCode").textContent = "";
  } else if (info && !info.ok) {
    detected.classList.add("hidden");
    warning.classList.remove("hidden");
    warning.textContent = info.error || "Could not identify this file. Use a decrypted X/Y dump.";
  } else {
    detected.classList.add("hidden");
    warning.classList.add("hidden");
  }

  const updateName = document.getElementById("updateName");
  if (state.update) {
    updateName.textContent = state.update.name;
    updateName.classList.remove("muted");
    document.getElementById("btnClearUpdate").classList.remove("hidden");
  } else {
    updateName.textContent = "No update";
    updateName.classList.add("muted");
    document.getElementById("btnClearUpdate").classList.add("hidden");
  }

  const outputPath = document.getElementById("outputPath");
  outputPath.textContent = state.output || "Choose a folder…";
  outputPath.title = state.output || "";
  const seedInput = document.getElementById("seedInput");
  if (document.activeElement !== seedInput) {
    seedInput.value = state.seed || "";
  }
  document.getElementById("setupChanges").textContent = changedCount();
  document.getElementById("setupPreset").textContent = state.preset
    ? `${PRESETS[state.preset]?.name || "Preset"} preset`
    : "Custom rules";

  updatePresetSelection();
}

function renderSettings() {
  if (state.view !== "settings" && state.view !== "all") return;
  const isAll = state.view === "all";
  const body = document.getElementById(isAll ? "allBody" : "settingsBody");
  const query = state.search.trim().toLowerCase();

  if (!isAll) {
    const section = SECTION_BY_ID[state.section] || SECTIONS[0];
    document.getElementById("settingsKicker").textContent =
      (section.gen7 ? "NOT USED IN X/Y" : `SETTINGS / ${section.number}`);
    document.getElementById("settingsTitle").textContent = section.name;
    document.getElementById("settingsBlurb").textContent = section.blurb;
  }

  if (query) {
    const matches = Object.values(FIELDS).filter(field => fieldMatches(field, query));
    body.innerHTML = matches.length
      ? `<div class="group-head">${matches.length} matching setting${matches.length === 1 ? "" : "s"}</div>` +
        renderFieldList(matches, true)
      : `<div class="empty-state"><strong>No settings found</strong>Try a label like “level”, “type” or “TM”.</div>`;
    return;
  }

  if (isAll) {
    body.innerHTML = SECTIONS.map(section => {
      const fields = section.fields.map(key => FIELDS[key]).filter(Boolean);
      if (!fields.length) return "";
      const changed = sectionChanged(section.id);
      return `<section class="section-anchor" id="all-${section.id}" style="margin-bottom:42px">
        <div class="settings-top" style="margin-bottom:14px">
          <div>
            <div class="kicker">${section.number} / ${changed} CHANGED</div>
            <h2 style="font-size:28px">${escapeHtml(section.name)}</h2>
            <p class="settings-blurb">${escapeHtml(section.blurb)}</p>
          </div>
        </div>
        ${renderFieldList(fields, true)}
      </section>`;
    }).join("");
    return;
  }

  const section = SECTION_BY_ID[state.section] || SECTIONS[0];
  const all = section.fields.map(key => FIELDS[key]).filter(Boolean);
  const fields = all.filter(field => !state.simpleMode || field.simple);
  let html = "";
  if (section.gen7) {
    html += `<div class="modal-note" style="margin-bottom:18px">These options target Sun/Moon and Ultra Sun/Moon. UPR-FVX will ignore them for X/Y.</div>`;
  }
  html += fields.length
    ? renderFieldList(fields, false)
    : `<div class="empty-state"><strong>No basic settings in this section</strong>Switch to Advanced mode to see every option.</div>`;
  if (state.simpleMode && fields.length < all.length) {
    html += `<div class="empty-state" style="margin-top:18px">
      <strong>${all.length - fields.length} advanced option${all.length - fields.length === 1 ? "" : "s"} hidden</strong>
      Switch to Advanced mode or search to reach them.
    </div>`;
  }
  body.innerHTML = html;
}

function fieldMatches(field, query) {
  if (field.label.toLowerCase().includes(query)) return true;
  if (field.help && field.help.toLowerCase().includes(query)) return true;
  if (field.key.toLowerCase().includes(query)) return true;
  const section = SECTION_BY_ID[field.section];
  if (section && section.name.toLowerCase().includes(query)) return true;
  return false;
}

function renderFieldList(fields, showAll) {
  const groups = [];
  let current = null;
  for (const field of fields) {
    const groupName = field.group || "Other";
    if (!current || current.name !== groupName) {
      current = { name: groupName, fields: [] };
      groups.push(current);
    }
    current.fields.push(field);
  }
  return groups.map(group => `<div class="settings-group">
    <div class="group-head">${escapeHtml(group.name)}</div>
    ${group.fields.map(field => renderField(field, showAll)).join("")}
  </div>`).join("");
}

function renderField(field, showAll) {
  const value = state.values[field.key];
  const control = renderControl(field, value);
  const isSpecial = !!field.special;
  const rowClass = isSpecial ? "setting-row special-row" : "setting-row";
  const keyLine = showAll ? `<div class="setting-key">${escapeHtml(field.key)}</div>` : "";
  return `<div class="${rowClass}" data-field="${escapeHtml(field.key)}">
    <div class="setting-copy">
      <div class="setting-label">${escapeHtml(field.label)}</div>
      <div class="setting-help">${escapeHtml(field.help || "")}</div>
      ${keyLine}
    </div>
    <div class="setting-control">${control}</div>
  </div>`;
}

function renderControl(field, value) {
  if (field.special === "restrictions") return restrictionsControl(field, value);
  if (field.special === "miscTweaks") return miscControl(field, value);
  if (field.special === "customStarters") return customStartersControl(field, value);
  if (field.special === "battleStyle") return battleStyleControl(field, value);
  if (field.type === "bool") {
    return `<label class="toggle">
      <input type="checkbox" data-key="${field.key}" ${value ? "checked" : ""}>
      <span class="track"><span class="thumb"></span></span>
    </label>`;
  }
  if (field.type === "enum") {
    return `<div class="select-wrap"><select class="option-select" data-key="${field.key}">
      ${(field.options || []).map(option =>
        `<option value="${escapeHtml(option.value)}" ${option.value === value ? "selected" : ""}>${escapeHtml(option.label)}</option>`
      ).join("")}
    </select></div>`;
  }
  if (field.type === "int") {
    return numberControl(field, value);
  }
  return "";
}

function numberControl(field, value) {
  const min = field.min;
  const max = field.max;
  const step = field.step || 1;
  const suffix = numberSuffix(field);
  const hasRange = Number.isFinite(min) && Number.isFinite(max) && (max - min) <= 300;
  if (hasRange) {
    const percent = ((value - min) / (max - min)) * 100;
    return `<div style="width:100%">
      <div class="num-wrap"><input class="num-input" type="number" data-key="${field.key}"
        min="${min}" max="${max}" step="${step}" value="${value}"><span class="num-suffix">${suffix}</span></div>
      <div class="range-wrap" style="margin-top:8px">
        <input type="range" data-range-key="${field.key}" min="${min}" max="${max}" step="${step}" value="${value}"
          style="--fill:${percent}%">
        <span class="range-val">${value}${suffix}</span>
      </div>
    </div>`;
  }
  return `<div class="num-wrap"><input class="num-input" type="number" data-key="${field.key}"
    ${Number.isFinite(min) ? `min="${min}"` : ""} ${Number.isFinite(max) ? `max="${max}"` : ""}
    step="${step}" value="${value}"><span class="num-suffix">${suffix}</span></div>`;
}

function numberSuffix(field) {
  if (field.key === "makeEvolutionsEasierLvl") return "";
  if (field.key.includes("Percentage") || field.key.includes("Modifier") || field.key.includes("Percent")) return "%";
  return "";
}

function restrictionsControl(field, value) {
  const gens = value.gens || [];
  const chips = [1, 2, 3, 4, 5, 6, 7].map(gen =>
    `<label class="chip-check"><input type="checkbox" data-restriction-gen="${gen}" ${gens.includes(gen) ? "checked" : ""}><span>Gen ${gen}</span></label>`
  ).join("");
  return `<div class="restriction-panel">
    <div class="restriction-top">
      <span class="restriction-title">Allowed generations</span>
      <label class="inline-toggle"><input type="checkbox" data-restriction-relatives ${value.relatives ? "checked" : ""}> evolutionary relatives</label>
    </div>
    <div class="chip-grid">${chips}</div>
  </div>`;
}

function miscControl(field, value) {
  return `<div class="tweak-grid">
    ${MISC_TWEAKS.map(tweak => `<label class="tweak-item">
      <input type="checkbox" data-misc-value="${tweak.value}" ${(value & tweak.value) !== 0 ? "checked" : ""}>
      <span><strong>${escapeHtml(tweak.label)}</strong><small>${escapeHtml(tweak.help)}</small></span>
    </label>`).join("")}
  </div>`;
}

function customStartersControl(field, value) {
  return `<div class="custom-start-grid">
    ${[0, 1, 2].map(index => `<label>Starter ${index + 1}
      <input class="num-input" type="number" min="1" max="721" step="1" data-custom-starter="${index}" value="${value[index] ?? 1}">
    </label>`).join("")}
  </div>
  <div class="hint" style="width:100%">National Dex numbers. Used only when Starter Pokémon is set to “Custom trio”.</div>`;
}

function battleStyleControl(field, value) {
  const mod = value?.mod || "UNCHANGED";
  const style = value?.style || "SINGLE_BATTLE";
  const mods = FIELDS.settingBattleStyle.options || [
    { value: "UNCHANGED", label: "Keep original" },
    { value: "RANDOM", label: "Random" },
    { value: "SINGLE_STYLE", label: "All one style" },
  ];
  const styles = [
    { value: "SINGLE_BATTLE", label: "Single" },
    { value: "DOUBLE_BATTLE", label: "Double" },
    { value: "TRIPLE_BATTLE", label: "Triple" },
    { value: "ROTATION_BATTLE", label: "Rotation" },
  ];
  return `<div class="battle-style">
    <div class="select-wrap"><select class="option-select" data-battle-mod>
      ${mods.map(o => `<option value="${o.value}" ${o.value === mod ? "selected" : ""}>${escapeHtml(o.label)}</option>`).join("")}
    </select></div>
    <div class="select-wrap"><select class="option-select" data-battle-style ${mod !== "SINGLE_STYLE" ? "disabled" : ""}>
      ${styles.map(o => `<option value="${o.value}" ${o.value === style ? "selected" : ""}>${escapeHtml(o.label)}</option>`).join("")}
    </select></div>
  </div>`;
}

/* ------------------------------------------------------------------------- */
/* Presets                                                                   */
/* ------------------------------------------------------------------------- */

function renderPresetCards() {
  const grid = document.getElementById("presetGrid");
  grid.innerHTML = Object.entries(PRESETS).map(([id, preset]) => `
    <button class="preset-card" data-preset="${id}" style="--preset-accent:${preset.accent}">
      <div class="preset-top">
        <span class="preset-name">${escapeHtml(preset.name)}</span>
        <span class="preset-badge">${escapeHtml(preset.badge)}</span>
      </div>
      <div class="preset-desc">${escapeHtml(preset.description)}</div>
      <div class="preset-tags">${preset.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
    </button>
  `).join("");
  grid.querySelectorAll("[data-preset]").forEach(card => {
    card.addEventListener("click", () => applyPreset(card.dataset.preset));
  });
}

function renderPresetList() {
  const list = document.getElementById("presetList");
  list.innerHTML = Object.entries(PRESETS).map(([id, preset]) => `
    <button class="preset-card" data-preset="${id}" style="--preset-accent:${preset.accent}">
      <div class="preset-top">
        <span class="preset-name" style="font-size:16px">${escapeHtml(preset.name)}</span>
        <span class="preset-badge">${escapeHtml(preset.badge)}</span>
      </div>
      <div class="preset-desc" style="font-size:11.5px">${escapeHtml(preset.description)}</div>
      <div class="preset-tags">${preset.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
    </button>
  `).join("") + `<button class="preset-card" data-preset="__custom" style="--preset-accent:#667386">
    <div class="preset-top"><span class="preset-name" style="font-size:16px">Custom</span><span class="preset-badge">As-is</span></div>
    <div class="preset-desc" style="font-size:11.5px">Keep everything you have already configured. Nothing is reset.</div>
    <div class="preset-tags"><span>Manual</span><span>Full control</span></div>
  </button>`;
  list.querySelectorAll("[data-preset]").forEach(card => {
    card.addEventListener("click", () => {
      if (card.dataset.preset === "__custom") {
        state.preset = null;
        saveState();
        renderAll();
        toast("Using your current custom settings.", "info");
      } else {
        applyPreset(card.dataset.preset);
      }
    });
  });
}

function updatePresetSelection() {
  document.querySelectorAll("[data-preset]").forEach(card => {
    card.classList.toggle("active", card.dataset.preset === state.preset);
  });
}

/* ------------------------------------------------------------------------- */
/* Run bar and setup summary                                                 */
/* ------------------------------------------------------------------------- */

function renderRunbar() {
  const romDot = document.getElementById("sumRomDot");
  const hasRom = !!state.rom;
  romDot.className = "summary-dot" + (hasRom ? " ok" : "");
  document.getElementById("sumRomName").textContent = hasRom ? state.rom.name : "No ROM selected";
  document.getElementById("sumRomSub").textContent = hasRom
    ? `${formatBytes(state.rom.size)}${state.romInfo?.ok ? " · " + (state.romInfo.name || "") : ""}`
    : "Choose a decrypted X/Y dump";

  const sumOutName = document.getElementById("sumOutName");
  const sumOutSub = document.getElementById("sumOutSub");
  if (state.output) {
    sumOutName.textContent = baseName(state.output) || state.output;
    sumOutSub.textContent = shortenPath(parentPath(state.output) || state.output, 42);
  } else {
    sumOutName.textContent = "No output folder";
    sumOutSub.textContent = "LayeredFS patch destination";
  }

  document.getElementById("sumSeed").textContent = state.seed ? state.seed : "Random seed";
  document.getElementById("sumPreset").textContent = state.preset
    ? `${PRESETS[state.preset]?.name || "Preset"} preset`
    : "Custom rules";

  const runState = document.getElementById("runState");
  if (state.running) {
    runState.textContent = "Running";
    runState.className = "run-state run";
  } else if (state.lastRun?.success) {
    runState.textContent = "Ready";
    runState.className = "run-state ok";
  } else if (state.lastRun && !state.lastRun.success) {
    runState.textContent = "Failed";
    runState.className = "run-state";
  } else {
    runState.textContent = "Not started";
    runState.className = "run-state";
  }

  const lastCard = document.getElementById("lastRunCard");
  lastCard.classList.toggle("hidden", !state.lastRun?.success);
  if (state.lastRun?.success) {
    document.getElementById("lastTitle").textContent = state.lastRun.titleId || "—";
    document.getElementById("lastSeed").textContent = String(state.lastRun.seed ?? "—");
  }

  document.getElementById("btnStart").classList.toggle("hidden", state.running);
  document.getElementById("btnCancel").classList.toggle("hidden", !state.running);
  document.getElementById("runProgress").classList.toggle("hidden", !state.running && !state.log.length);
  updateStartButtons();
}

function updateStartButtons() {
  const ready = !!state.rom && !!state.output && !!state.engine?.installed && !state.running;
  document.getElementById("btnStart").disabled = !ready;
  document.getElementById("btnStartSetup").disabled = !ready;
  return ready;
}

function renderEngine(message, percent) {
  const dot = document.getElementById("engineDot");
  const line = document.getElementById("engineLine");
  const install = document.getElementById("btnInstallEngine");
  const pill = document.getElementById("enginePillText");
  const pillWrap = document.getElementById("enginePill");
  const progressWrap = document.getElementById("engineProgressWrap");

  if (state.engine?.installed) {
    dot.className = "status-dot ok";
    const java = /"([^"]+)"/.exec(state.engine.javaVersion || "")?.[1]
      || state.engine.javaVersion
      || "Java ready";
    line.textContent = `${state.engine.version || "UPR-FVX"} · Java ${java}`;
    pill.textContent = "Engine ready";
    pillWrap.classList.remove("hidden");
    install.classList.add("hidden");
    progressWrap.classList.add("hidden");
  } else {
    dot.className = "status-dot warn";
    line.textContent = state.installing
      ? "Installing engine…"
      : "Engine is not installed. It is required to randomize.";
    pill.textContent = state.installing ? "Installing engine" : "Engine missing";
    install.classList.toggle("hidden", state.installing);
    progressWrap.classList.toggle("hidden", !state.installing);
  }

  if (state.installing && Number.isFinite(percent)) {
    document.getElementById("engineProgressFill").style.width = `${percent}%`;
    document.getElementById("engineProgressText").textContent = message || "Installing…";
  }
}

function startRunUI() {
  state.running = true;
  state.log = [];
  state.runPercent = 0;
  state.runStartedAt = Date.now();
  document.getElementById("runProgress").classList.remove("hidden");
  document.getElementById("progressLog").textContent = "Starting…";
  document.getElementById("progressStage").textContent = "Preparing";
  document.getElementById("progressPct").textContent = "0%";
  document.getElementById("progressFill").style.width = "0%";
  document.getElementById("progressFill").style.background = "";
  document.getElementById("runNote").textContent = "Working… 3DS randomization can take a few minutes.";
  appendLog("Starting randomization…");
  startRunTimer();
  renderRunbar();
}

function startRunTimer() {
  clearInterval(state.runTimer);
  state.runTimer = setInterval(() => {
    if (!state.running) return;
    const elapsed = (Date.now() - state.runStartedAt) / 1000;
    const target = elapsed < 10 ? 10 : elapsed < 25 ? 24 : elapsed < 60 ? 42 : elapsed < 150 ? 62 : 90;
    if (state.runPercent < target) {
      state.runPercent = Math.min(90, state.runPercent + 1);
      updateProgressUI();
    }
    const note = document.getElementById("runNote");
    if (note) {
      note.textContent = `Working… ${formatDuration(elapsed)} elapsed · 3DS randomization can take a few minutes.`;
    }
  }, 900);
}

function updateProgressUI() {
  const pct = Math.round(state.runPercent);
  document.getElementById("progressPct").textContent = pct + "%";
  document.getElementById("progressFill").style.width = pct + "%";
}

function appendLog(line) {
  if (!line) return;
  state.log.push(line);
  if (state.log.length > 400) state.log.splice(0, state.log.length - 400);
  const log = document.getElementById("progressLog");
  if (log) log.textContent = state.log.slice(-5).join("\n");
  const stage = stageFromLog(line);
  if (stage) {
    document.getElementById("progressStage").textContent = stage;
    const p = document.getElementById("progressPct");
    if (p) updateProgressUI();
  }
}

function stageFromLog(line) {
  if (/Preparing settings/i.test(line)) return "Preparing settings";
  if (/Encoding/i.test(line)) return "Encoding settings";
  if (/Opening ROM/i.test(line)) return "Loading ROM";
  if (/LayeredFS|Saving|Writing/i.test(line)) return "Writing patch";
  if (/Done|successful/i.test(line)) return "Finishing";
  return null;
}

function finishRunUI(result) {
  state.running = false;
  clearInterval(state.runTimer);
  state.runPercent = 100;
  updateProgressUI();
  document.getElementById("progressFill").style.background =
    result.success ? "linear-gradient(90deg,#36d399,#3f8cff)" : "linear-gradient(90deg,#ec4c62,#8e2436)";
  document.getElementById("progressStage").textContent = result.success ? "Complete" : "Failed";
  state.lastRun = result;
  saveState();
  renderRunbar();
  document.getElementById("runNote").textContent = "Creates a title folder for Luma3DS or Citra.";
  if (result.success) {
    appendLog("Randomization complete.");
    showSuccessModal(result);
  } else if ((result.error || "").toLowerCase().includes("cancelled")) {
    appendLog("Run cancelled.");
    toast("Randomization cancelled. Any partial output may be incomplete.", "info");
  } else {
    appendLog("ERROR: " + (result.error || "Randomization failed."));
    showErrorModal(result);
  }
}

/* ------------------------------------------------------------------------- */
/* Events                                                                    */
/* ------------------------------------------------------------------------- */

function bindEvents() {
  document.getElementById("brandHome").addEventListener("click", () => setView("setup"));
  document.getElementById("dropzone").addEventListener("click", () => post("chooseRom"));
  document.getElementById("dropzone").addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      post("chooseRom");
    }
  });
  document.getElementById("btnClearRom").addEventListener("click", () => post("chooseRom"));
  document.getElementById("btnChooseUpdate").addEventListener("click", () => post("chooseUpdate"));
  document.getElementById("btnClearUpdate").addEventListener("click", () => {
    state.update = null;
    saveState();
    renderSetup();
    renderRunbar();
  });
  document.getElementById("btnChooseOutput").addEventListener("click", () => post("chooseOutput"));
  document.getElementById("btnDice").addEventListener("click", () => {
    state.seed = randomSeed();
    document.getElementById("seedInput").value = state.seed;
    saveState();
    renderRunbar();
  });
  document.getElementById("seedInput").addEventListener("input", event => {
    state.seed = event.target.value.trim();
    saveState();
    renderRunbar();
  });
  document.getElementById("btnStart").addEventListener("click", startRandomization);
  document.getElementById("btnStartSetup").addEventListener("click", startRandomization);
  document.getElementById("btnCancel").addEventListener("click", () => post("cancel"));
  document.getElementById("btnOpenSettings").addEventListener("click", () => setView("settings", "starters"));
  document.getElementById("btnSavePreset").addEventListener("click", savePreset);
  document.getElementById("btnLoadPreset").addEventListener("click", () => post("loadPreset"));
  document.getElementById("btnImportRnqs").addEventListener("click", () => post("importRnqs"));
  document.getElementById("btnExportSettings").addEventListener("click", exportRnqs);
  document.getElementById("btnExportRnqs")?.addEventListener("click", exportRnqs);
  document.getElementById("btnViewLog").addEventListener("click", showLogModal);
  document.getElementById("btnOpenOutput").addEventListener("click", () => {
    const path = state.lastRun?.layeredFsPath || state.output;
    if (path) post("openPath", { path });
  });
  document.getElementById("btnCopySeed").addEventListener("click", () => {
    const seed = state.lastRun?.seed;
    if (seed !== undefined && seed !== null) post("copy", { text: String(seed) });
  });
  document.getElementById("btnHelp").addEventListener("click", showHelpModal);
  document.getElementById("enginePill").addEventListener("click", showEngineModal);
  document.getElementById("btnInstallEngine").addEventListener("click", () => post("installEngine"));
  document.getElementById("btnResetSection").addEventListener("click", resetCurrentSection);
  document.getElementById("simpleToggle").addEventListener("change", event => {
    state.simpleMode = event.target.checked;
    saveState();
    renderViewVisibility();
    renderSettings();
    renderSideNav();
  });
  document.getElementById("searchInput").addEventListener("input", event => {
    clearTimeout(searchDebounce);
    const value = event.target.value;
    searchDebounce = setTimeout(() => {
      state.search = value;
      renderSettings();
    }, 120);
  });
  document.getElementById("searchInputAll").addEventListener("input", event => {
    clearTimeout(searchDebounce);
    const value = event.target.value;
    searchDebounce = setTimeout(() => {
      state.search = value;
      renderSettings();
    }, 120);
  });
  document.getElementById("btnResetAll").addEventListener("click", () => resetAll());
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (state.view !== "settings" && state.view !== "all") setView("settings", state.section);
      const input = document.getElementById(state.view === "all" ? "searchInputAll" : "searchInput");
      input.focus();
      input.select();
    }
    if (event.key === "Escape") closeModal();
  });

  document.addEventListener("change", onDelegatedChange);
  document.addEventListener("input", onDelegatedInput);
  document.addEventListener("click", onDelegatedClick);
}

function onDelegatedChange(event) {
  const target = event.target;
  const key = target.dataset.key;
  if (key && FIELDS[key]) {
    const field = FIELDS[key];
    let value;
    if (field.type === "bool") value = target.checked;
    else if (field.type === "int") value = clampNumber(target.value, field);
    else value = target.value;
    setValue(key, value);
    if (key === "startersTypeMod" && value === "SINGLE_TYPE" && !state.values.startersSingleType) {
      setValue("startersSingleType", "NORMAL", false);
    }
    if (target.dataset.rangeKey) {
      // Handled by the input event below.
    }
    return;
  }

  const rangeKey = target.dataset.rangeKey;
  if (rangeKey && FIELDS[rangeKey]) {
    setValue(rangeKey, clampNumber(target.value, FIELDS[rangeKey]));
    return;
  }

  if (target.dataset.restrictionGen) {
    const gen = Number(target.dataset.restrictionGen);
    const current = state.values.currentRestrictions;
    const gens = new Set(current.gens);
    if (target.checked) gens.add(gen); else gens.delete(gen);
    current.gens = [...gens].sort((a, b) => a - b);
    setValue("currentRestrictions", current, false);
    return;
  }
  if (target.hasAttribute("data-restriction-relatives")) {
    state.values.currentRestrictions.relatives = target.checked;
    setValue("currentRestrictions", state.values.currentRestrictions, false);
    return;
  }
  if (target.dataset.miscValue) {
    const bit = Number(target.dataset.miscValue);
    let value = state.values.currentMiscTweaks;
    value = target.checked ? (value | bit) : (value & ~bit);
    setValue("currentMiscTweaks", value, false);
    return;
  }
  if (target.dataset.customStarter !== undefined) {
    const index = Number(target.dataset.customStarter);
    const starters = [...state.values.customStarters];
    starters[index] = Math.max(1, Math.min(721, parseInt(target.value, 10) || 1));
    setValue("customStarters", starters, false);
    return;
  }
  if (target.hasAttribute("data-battle-mod")) {
    const style = { ...state.values.settingBattleStyle, mod: target.value };
    setValue("settingBattleStyle", style, false);
    renderSettings();
    return;
  }
  if (target.hasAttribute("data-battle-style")) {
    const style = { ...state.values.settingBattleStyle, style: target.value };
    setValue("settingBattleStyle", style, false);
    return;
  }
}

function onDelegatedInput(event) {
  const target = event.target;
  if (target.dataset.rangeKey && FIELDS[target.dataset.rangeKey]) {
    const key = target.dataset.rangeKey;
    const value = clampNumber(target.value, FIELDS[key]);
    setValue(key, value, false);
    const num = document.querySelector(`.num-input[data-key="${cssEscape(key)}"]`);
    if (num) num.value = value;
    const valueLabel = target.parentElement?.querySelector(".range-val");
    if (valueLabel) valueLabel.textContent = value + numberSuffix(FIELDS[key]);
    return;
  }
  const key = target.dataset.key;
  if (key && FIELDS[key] && FIELDS[key].type === "int") {
    const field = FIELDS[key];
    if (target.value === "" || target.value === "-") return;
    const raw = clampNumber(target.value, field);
    if (target.value !== "" && String(raw) !== target.value) target.value = raw;
    if (target.value !== "") {
      setValue(key, raw, false);
      const range = document.querySelector(`[data-range-key="${cssEscape(key)}"]`);
      if (range) {
        range.value = raw;
        const label = range.parentElement?.querySelector(".range-val");
        if (label) label.textContent = raw + numberSuffix(field);
      }
    }
  }
}

function onDelegatedClick(event) {
  const button = event.target.closest("[data-close]");
  if (button) closeModal();
  const modal = event.target.closest(".modal-backdrop");
  if (modal && event.target === modal) closeModal();
  const external = event.target.closest("[data-url]");
  if (external) {
    event.preventDefault();
    post("openUrl", { url: external.dataset.url });
  }
}

function setValue(key, value, rerenderGroup = true) {
  state.values[key] = normalizeValue(FIELDS[key], value);
  state.preset = null;
  saveState();
  renderSideNav();
  renderPresetSelection();
  document.getElementById("setupChanges").textContent = changedCount();
  document.getElementById("setupPreset").textContent = "Custom rules";
  renderRunbar();
  if (rerenderGroup && (state.view === "settings" || state.view === "all")) {
    // Do not re-render the focused control, but keep dependent labels in sync.
    // (There are no dynamic visibility rules, so this is intentionally light.)
  }
}

function clampNumber(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n)) return Number(field.default) || 0;
  const min = Number.isFinite(field.min) ? field.min : -999999;
  const max = Number.isFinite(field.max) ? field.max : 999999;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function renderPresetSelection() {
  updatePresetSelection();
}

function resetCurrentSection() {
  if (state.view === "all") {
    resetAll();
    return;
  }
  const section = SECTION_BY_ID[state.section];
  if (!section) return;
  for (const key of section.fields) {
    if (FIELDS[key]) state.values[key] = clone(DEFAULT_VALUES[key]);
  }
  state.preset = null;
  saveState();
  renderAll();
  toast(`${section.name} reset to defaults.`, "info");
}

function resetAll() {
  state.values = clone(DEFAULT_VALUES);
  state.preset = null;
  saveState();
  renderAll();
  toast("All settings reset.", "info");
}

function startRandomization() {
  if (state.running) return;
  if (!state.rom) {
    toast("Choose your decrypted X/Y ROM first.", "error");
    setView("setup");
    return;
  }
  if (!state.output) {
    toast("Choose an output folder first.", "error");
    setView("setup");
    return;
  }
  if (!state.engine?.installed) {
    toast("The engine is not installed yet.", "error");
    showEngineModal();
    return;
  }
  if (state.values.evolutionsMod === "RANDOM_EVERY_LEVEL") {
    state.values.evolutionsMod = "RANDOM";
    state.preset = null;
    saveState();
    renderAll();
    toast("UPR-FVX 1.6.3 can hang on “Random every level”; switched Evolutions to “Random” for this run.", "info");
  }
  if (state.seed) {
    const seed = state.seed.trim();
    const validShape = /^-?\d+$/.test(seed);
    let inRange = false;
    try {
      const n = BigInt(seed);
      inRange = n >= -9223372036854775808n && n <= 9223372036854775807n;
    } catch {
      inRange = false;
    }
    if (!validShape || !inRange) {
      toast("Seed must be a whole number that fits in a signed 64-bit integer.", "error");
      return;
    }
  }
  const bstMin = Number(state.values.startersBSTMinimum) || 0;
  const bstMax = Number(state.values.startersBSTMaximum) || 0;
  if (bstMin > 0 && bstMax > 0 && bstMin > bstMax) {
    toast("Starter BST minimum cannot be greater than the maximum.", "error");
    setView("settings", "starters");
    return;
  }
  post("start", {
    rom: state.rom.path,
    update: state.update?.path || "",
    output: state.output,
    seed: state.seed || "",
    values: serializeAll(),
  });
}

function savePreset() {
  const name = (state.preset && PRESETS[state.preset]?.name) || "custom-xy-run";
  const payload = {
    format: "xylab-preset",
    version: 1,
    name,
    createdAt: new Date().toISOString(),
    values: state.values,
    seed: state.seed || "",
  };
  post("savePreset", { json: JSON.stringify(payload, null, 2), name: slugify(name) });
}

function loadPresetJson(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || !data.values) {
      throw new Error("This is not an XY Lab preset.");
    }
    for (const [key, value] of Object.entries(data.values)) {
      if (FIELDS[key]) state.values[key] = normalizeValue(FIELDS[key], value);
    }
    if (typeof data.seed === "string") state.seed = data.seed;
    state.preset = null;
    saveState();
    renderAll();
    toast("Preset loaded. Review the settings, then randomize.", "success");
  } catch (error) {
    toast("Could not load preset: " + error.message, "error");
  }
}

function importRnqsValues(values) {
  let count = 0;
  for (const [key, raw] of Object.entries(values)) {
    const field = FIELDS[key];
    if (!field) continue;
    state.values[key] = normalizeValue(field, raw);
    count++;
  }
  state.preset = null;
  saveState();
  renderAll();
  toast(`Imported ${count} settings from UPR.`, "success");
}

function exportRnqs() {
  post("exportRnqs", { values: serializeAll() });
}

/* ------------------------------------------------------------------------- */
/* Modals                                                                    */
/* ------------------------------------------------------------------------- */

function openModal(html, wide = false) {
  const host = document.getElementById("modalHost");
  host.innerHTML = `<div class="modal-backdrop"><div class="modal ${wide ? "wide" : ""}">
    <div class="modal-head"><div></div><button class="modal-close" data-close>×</button></div>
    ${html}
  </div></div>`;
}

function closeModal() {
  document.getElementById("modalHost").innerHTML = "";
}

function showSuccessModal(result) {
  const title = result.titleId || "LayeredFS folder";
  const patchPath = result.layeredFsPath || state.output;
  const elapsed = result.elapsedSeconds ? formatDuration(result.elapsedSeconds) : "—";
  openModal(`
    <div class="success-burst">${ICONS.check}</div>
    <h3>Your randomized game is ready.</h3>
    <p>The patch is a LayeredFS title folder. Copy it to <code>sd:/luma/titles/</code> and enable
      <strong>game patching</strong> in Luma3DS, or point Citra at the folder.</p>
    <div class="detail-list">
      <div class="detail-row"><span>Title ID</span><code>${escapeHtml(title)}</code></div>
      <div class="detail-row"><span>Seed</span><code>${escapeHtml(String(result.seed ?? "—"))}</code></div>
      <div class="detail-row"><span>Time</span><code>${escapeHtml(elapsed)}</code></div>
      <div class="detail-row"><span>Patch</span><code>${escapeHtml(shortenPath(patchPath || "", 54))}</code></div>
    </div>
    <div class="modal-note">
      If you loaded a game update, make sure the same update version is installed on your 3DS/Citra.
      LayeredFS folders are version-specific.
    </div>
    <div class="modal-actions">
      <button class="mini-btn" data-copy-seed>Copy seed</button>
      <button class="mini-btn" data-copy-settings>Copy settings</button>
      <button class="mini-btn" data-view-log>View log</button>
      <button class="mini-btn" data-open-path>Open folder</button>
      <button class="primary-btn" data-close>Done</button>
    </div>
  `);
  const modal = document.querySelector(".modal");
  modal.querySelector("[data-copy-seed]")?.addEventListener("click", () => post("copy", { text: String(result.seed ?? "") }));
  modal.querySelector("[data-copy-settings]")?.addEventListener("click", () => post("copy", { text: result.settingsString || "" }));
  modal.querySelector("[data-view-log]")?.addEventListener("click", showLogModal);
  modal.querySelector("[data-open-path]")?.addEventListener("click", () => post("openPath", { path: patchPath }));
}

function showErrorModal(result) {
  openModal(`
    <div class="success-burst" style="background:rgba(236,76,98,.12);border-color:rgba(236,76,98,.3);color:var(--red)">!</div>
    <h3>Randomization failed.</h3>
    <p>${escapeHtml(result.error || "The randomizer stopped unexpectedly.")}</p>
    ${result.logPath ? `<div class="modal-note">A detailed log was written to:<br><code>${escapeHtml(result.logPath)}</code></div>` : ""}
    <div class="modal-actions">
      ${result.logPath ? `<button class="mini-btn" data-open-log>Open log</button>` : ""}
      <button class="primary-btn" data-close>Close</button>
    </div>
  `);
  document.querySelector("[data-open-log]")?.addEventListener("click", () => post("openPath", { path: result.logPath }));
}

function showLogModal() {
  const text = state.log.length ? state.log.join("\n") : "No run log yet.";
  openModal(`
    <h3>Run log</h3>
    <p>Live output from the randomization process. The full log is also written next to your patch.</p>
    <div class="log-view">${escapeHtml(text)}</div>
    <div class="modal-actions">
      ${state.lastRun?.logPath ? `<button class="mini-btn" data-open-log>Open log file</button>` : ""}
      <button class="primary-btn" data-close>Close</button>
    </div>
  `, true);
  document.querySelector("[data-open-log]")?.addEventListener("click", () => post("openPath", { path: state.lastRun.logPath }));
  const view = document.querySelector(".log-view");
  if (view) view.scrollTop = view.scrollHeight;
}

function showEngineModal() {
  const e = state.engine;
  const installed = !!e?.installed;
  openModal(`
    <h3>${installed ? "Engine ready" : "Randomizer engine required"}</h3>
    <p>XY Lab uses the open-source <strong>Universal Pokémon Randomizer FVX</strong> engine. It is bundled with
      the app; if it is missing, XY Lab can download the pinned release for you.</p>
    <div class="detail-list">
      <div class="detail-row"><span>Engine</span><code>${escapeHtml(e?.version || SCHEMA.engineVersion)}</code></div>
      <div class="detail-row"><span>Status</span><code>${installed ? "Installed" : "Missing"}</code></div>
      <div class="detail-row"><span>Java</span><code>${escapeHtml(e?.javaVersion || "—")}</code></div>
      <div class="detail-row"><span>Folder</span><code>${escapeHtml(shortenPath(e?.engineDirectory || "", 52))}</code></div>
    </div>
    ${installed ? "" : `<div class="modal-note">The download is about 42 MB and is verified against a pinned SHA-256 checksum.</div>`}
    <div class="modal-actions">
      ${installed
        ? `<button class="mini-btn" data-open-engine>Open engine folder</button>`
        : `<button class="mini-btn" data-install-engine>Install engine</button>`}
      <button class="primary-btn" data-close>Close</button>
    </div>
  `);
  document.querySelector("[data-install-engine]")?.addEventListener("click", () => post("installEngine"));
  document.querySelector("[data-open-engine]")?.addEventListener("click", () => post("openPath", { path: e?.engineDirectory || "" }));
}

function showHelpModal() {
  openModal(`
    <h3>How XY Lab works</h3>
    <p>XY Lab is a desktop front-end for the Universal Pokémon Randomizer FVX engine, focused on Pokémon X &amp; Y.
      Your ROM is opened locally, modified in memory, and written back as a LayeredFS patch.</p>
    <div class="help-grid">
      <div class="help-card"><strong>1. Decrypted dump only</strong><p>Use a decrypted <code>.3ds</code>, <code>.cci</code>,
        <code>.cia</code>, <code>.cxi</code> or <code>.app</code> from your own cartridge or install. Encrypted dumps cannot be read.</p></div>
      <div class="help-card"><strong>2. Match your update</strong><p>If your game has an update installed, load the same
        update CIA here. LayeredFS output must match the version installed on the console.</p></div>
      <div class="help-card"><strong>3. Copy to Luma</strong><p>Put the generated 16-hex title folder in
        <code>sd:/luma/titles/</code>, then enable <strong>game patching</strong> in Luma3DS. For Citra, add it as a LayeredFS mod.</p></div>
      <div class="help-card"><strong>4. Keep a clean dump</strong><p>Randomize from a clean dump each time. Re-randomizing
        an already patched ROM stacks changes and is unsupported.</p></div>
      <div class="help-card"><strong>SoulLink</strong><p>Use the <strong>SoulLink</strong> preset on both machines with
        the <strong>same dump, update, settings and seed</strong> so encounters and trainer teams match.</p></div>
    </div>
    <div class="modal-note" style="margin-top:14px">
      XY Lab is not affiliated with Nintendo, Game Freak or The Pokémon Company. It ships no game data.
      The UPR-FVX engine is GPL-3.0 open source and is credited in the project README.
    </div>
    <div class="modal-actions">
      <button class="mini-btn" data-url="https://github.com/upr-fvx/universal-pokemon-randomizer-fvx">UPR-FVX on GitHub</button>
      <button class="mini-btn" data-url="https://wiki.hacks.guide/wiki/3DS:Randomizing_Pok%C3%A9mon">3DS randomizing guide</button>
      <button class="primary-btn" data-close>Got it</button>
    </div>
  `, true);
}

/* ------------------------------------------------------------------------- */
/* Toasts, formatting, utilities                                             */
/* ------------------------------------------------------------------------- */

function toast(message, kind = "info") {
  if (!message) return;
  const host = document.getElementById("toastHost");
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(message)}</span>`;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(5px)";
    setTimeout(() => el.remove(), 220);
  }, kind === "error" ? 6500 : 4200);
  while (host.children.length > 4) host.firstElementChild.remove();
}

function randomSeed() {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  const high = BigInt(bytes[0] & 0x7fffffff) << 32n;
  const low = BigInt(bytes[1]);
  return (high | low).toString();
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + " GB";
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + " MB";
  if (bytes >= 1024) return Math.round(bytes / 1024) + " KB";
  return bytes + " B";
}

function formatDuration(seconds) {
  if (seconds < 60) return Math.round(seconds) + "s";
  return Math.floor(seconds / 60) + "m " + Math.round(seconds % 60) + "s";
}

function baseName(path) {
  if (!path) return "";
  return path.split(/[\\/]/).filter(Boolean).pop() || path;
}

function parentPath(path) {
  if (!path) return "";
  const parts = path.split(/[\\/]/);
  parts.pop();
  return parts.join("\\");
}

function shortenPath(path, max = 48) {
  if (!path) return "";
  if (path.length <= max) return path;
  return path.slice(0, 18) + "…" + path.slice(-(max - 19));
}

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "xy-run";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cssEscape(value) {
  return String(value).replace(/["\\]/g, "\\$&");
}
