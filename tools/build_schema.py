#!/usr/bin/env python3
"""Build Web/schema.js from the reflection dump produced by UprBridge.

The field list and defaults come from UPR-FVX itself (schema.tsv), so a new
engine version can be re-checked mechanically. Labels/help text are ours.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_TSV = ROOT / "Bridge" / "schema.tsv"
OUT = ROOT / "Web" / "schema.js"

SECTION_ORDER = [
    "starters", "wild", "trainers", "pokemon", "evolutions",
    "moves", "tms", "items", "world", "general", "gen7",
]

SECTIONS = {
    "starters": ("Starters & Gifts", "01", "Choose the Pokémon you begin with, plus statics, gifts and trades."),
    "wild": ("Wild Encounters", "02", "Rebuild the encounter tables route by route."),
    "trainers": ("Trainers", "03", "New teams, smarter movesets, better items and tougher bosses."),
    "pokemon": ("Pokémon Traits", "04", "Stats, types, abilities, EXP curves and palettes."),
    "evolutions": ("Evolutions", "05", "Reconnect the evolution graph without dead ends."),
    "moves": ("Moves & Learnsets", "06", "Move data and the moves Pokémon learn while levelling."),
    "tms": ("TMs & Tutors", "07", "Compatibility, move sanity and full HM access."),
    "items": ("Items & Economy", "08", "Field items, shops and Pickup tables."),
    "world": ("Types & Battle", "09", "The type chart and battle-style rules."),
    "general": ("General & Tweaks", "10", "Species pool, quality-of-life patches and run rules."),
    "gen7": ("Sun/Moon only", "11", "These totem/ally settings do not apply to X/Y."),
}

# key: (label, help, group, simple, advanced)
META = {
    # Starters -----------------------------------------------------------------
    "startersMod": ("Starter Pokémon", "How the three starter slots are chosen.", "Starters", True, False),
    "startersTypeMod": ("Starter type theme", "Constrain the trio to a type pattern.", "Starters", True, False),
    "startersSingleType": ("Single starter type", "Used when the type theme is Single Type.", "Starters", False, True),
    "startersNoDualTypes": ("No dual-type starters", "Only allow single-typed starters.", "Starters", False, True),
    "allowStarterAltFormes": ("Allow alternate formes", "Let cosmetic/alternate formes appear as starters.", "Starters", False, True),
    "startersNoLegendaries": ("No legendary starters", "Exclude legendary and mythical Pokémon.", "Starters", True, False),
    "customStarters": ("Custom starters", "Three National Dex numbers, in order.", "Starters", False, True),
    "randomizeStartersHeldItems": ("Random starter held items", "Give starters random held items.", "Starters", False, True),
    "banBadRandomStarterHeldItems": ("Ban bad starter items", "Avoid useless held items on starters.", "Starters", False, True),
    "startersBSTMinimum": ("Minimum starter BST", "0 = no minimum. Otherwise the lowest allowed base stat total.", "Starters", False, True),
    "startersBSTMaximum": ("Maximum starter BST", "0 = no maximum. Otherwise the highest allowed base stat total.", "Starters", False, True),
    "limitMainGameLegendaries": ("Limit main-game legendaries", "Keep legendary encounters from flooding the main story.", "Static & gifts", False, True),
    "limit600": ("Ban 600 BST Pokémon", "Exclude pseudo-legendaries from random pools.", "Static & gifts", False, True),
    "staticPokemonMod": ("Static encounters", "Randomize legendaries, gifts and other fixed encounters.", "Static & gifts", True, False),
    "allowStaticAltFormes": ("Allow static alt formes", "Let alternate formes appear in static slots.", "Static & gifts", False, True),
    "swapStaticMegaEvos": ("Swap static Mega Evolutions", "Keep Mega-capable gift Pokémon Mega-capable.", "Static & gifts", False, True),
    "staticLevelModified": ("Modify static levels", "Scale the levels of static encounters.", "Static & gifts", False, False),
    "staticLevelModifier": ("Static level change", "Percentage change applied to static levels.", "Static & gifts", False, False),
    "correctStaticMusic": ("Correct static music", "Use the correct encounter music after static swaps.", "Static & gifts", False, True),
    "randomizeIntroMon": ("Randomize intro Pokémon", "Randomize the Pokémon in the intro sequence.", "Static & gifts", False, True),
    "inGameTradesMod": ("In-game trades", "Randomize what you give and/or receive in trades.", "Trades", True, False),
    "randomizeInGameTradesNicknames": ("Random trade nicknames", "Randomize nicknames on traded Pokémon.", "Trades", False, True),
    "randomizeInGameTradesOTs": ("Random trade OT names", "Randomize the original trainer names.", "Trades", False, True),
    "randomizeInGameTradesIVs": ("Random trade IVs", "Randomize IVs on traded Pokémon.", "Trades", False, True),
    "randomizeInGameTradesItems": ("Random trade held items", "Randomize items held by traded Pokémon.", "Trades", False, True),

    # Wild ---------------------------------------------------------------------
    "randomizeWildPokemon": ("Randomize wild encounters", "The master switch for all wild encounter changes.", "Encounter pool", True, False),
    "wildPokemonZoneMod": ("Species distribution", "How widely a replacement species is reused across the world.", "Encounter pool", True, False),
    "splitWildZoneByEncounterTypes": ("Split zones by encounter type", "Treat grass, surfing, fishing, etc. as separate pools.", "Encounter pool", False, True),
    "wildPokemonTypeMod": ("Wild type themes", "Build type-themed encounter tables.", "Encounter pool", True, False),
    "keepWildTypeThemes": ("Keep original type themes", "Preserve the original area's type flavour where possible.", "Encounter pool", False, True),
    "wildPokemonEvolutionMod": ("Evolution stage", "Control whether wild Pokémon can be evolved.", "Encounter pool", True, False),
    "keepWildEvolutionFamilies": ("Keep evolution families", "Replace species with relatives from the same family.", "Encounter pool", False, True),
    "similarStrengthEncounters": ("Similar strength", "Pick replacements with a similar base stat total.", "Encounter pool", True, False),
    "catchEmAllEncounters": ("Catch 'em all", "Spread species across areas so every Pokémon is obtainable.", "Encounter pool", False, True),
    "useTimeBasedEncounters": ("Use time-based slots", "Randomize morning/day/night slots separately.", "Encounter pool", False, True),
    "blockWildLegendaries": ("Ban wild legendaries", "Keep legendaries out of ordinary wild slots.", "Levels & restrictions", True, False),
    "useMinimumCatchRate": ("Minimum catch rate", "Raise the catch rate floor for wild Pokémon.", "Levels & restrictions", False, True),
    "minimumCatchRateLevel": ("Catch rate floor", "The minimum catch-rate tier to enforce.", "Levels & restrictions", False, True),
    "wildLevelsModified": ("Modify wild levels", "Scale wild Pokémon levels.", "Levels & restrictions", True, False),
    "wildLevelModifier": ("Wild level change", "Percentage change applied to wild levels.", "Levels & restrictions", True, False),
    "allowWildAltFormes": ("Allow wild alt formes", "Let alternate formes appear in the wild.", "Levels & restrictions", False, True),
    "randomizeWildPokemonHeldItems": ("Random wild held items", "Give wild Pokémon random held items.", "Held items", False, True),
    "banBadRandomWildPokemonHeldItems": ("Ban bad wild items", "Avoid useless held items on wild Pokémon.", "Held items", False, True),
    "balanceShakingGrass": ("Balance shaking grass", "Keep rare shaking-grass slots special when randomizing.", "Held items", False, True),

    # Trainers -----------------------------------------------------------------
    "trainersMod": ("Trainer teams", "How trainer parties are rebuilt.", "Team generation", True, False),
    "rivalCarriesStarterThroughout": ("Rival keeps a starter", "The rival's team follows your starter choice.", "Team generation", False, True),
    "trainersUsePokemonOfSimilarStrength": ("Similar strength teams", "Pick trainer Pokémon with a similar power level.", "Team generation", True, False),
    "trainersAvoidDuplicates": ("Avoid duplicate species", "Don't repeat the same species across a trainer's team.", "Team generation", False, True),
    "trainersMatchTypingDistribution": ("Match typing distribution", "Keep the original balance of types across all trainers.", "Team generation", False, True),
    "trainersUseLocalPokemon": ("Use local Pokémon", "Prefer species found in the same area as the trainer.", "Team generation", False, True),
    "trainersBlockLegendaries": ("Ban trainer legendaries", "Keep legendaries off ordinary trainer teams.", "Team generation", True, False),
    "trainersBlockEarlyWonderGuard": ("Block early Wonder Guard", "Prevent an unwinnable early Shedinja matchup.", "Team generation", False, True),
    "trainersEvolveTheirPokemon": ("Evolve trainer Pokémon", "Let trainers use evolved forms of their species.", "Bosses & difficulty", False, True),
    "trainersEvolutionLevelModifier": ("Evolution level shift", "Percentage shift for when trainers' Pokémon evolve.", "Bosses & difficulty", False, True),
    "trainersLevelModified": ("Modify trainer levels", "Scale trainer Pokémon levels.", "Bosses & difficulty", True, False),
    "trainersLevelModifier": ("Trainer level change", "Percentage change applied to trainer levels.", "Bosses & difficulty", True, False),
    "eliteFourUniquePokemonNumber": ("Elite Four unique species", "Ensure a minimum number of unique species per Elite Four team.", "Bosses & difficulty", False, True),
    "allowTrainerAlternateFormes": ("Allow trainer alt formes", "Let alternate formes appear on trainer teams.", "Bosses & difficulty", False, True),
    "swapTrainerMegaEvos": ("Swap trainer Mega Evolutions", "Keep Mega-capable trainers Mega-capable.", "Bosses & difficulty", False, True),
    "additionalBossTrainerPokemon": ("Extra boss Pokémon", "Add Pokémon to boss trainer teams.", "Bosses & difficulty", False, True),
    "additionalImportantTrainerPokemon": ("Extra important Pokémon", "Add Pokémon to important trainer teams.", "Bosses & difficulty", False, True),
    "additionalRegularTrainerPokemon": ("Extra regular Pokémon", "Add Pokémon to ordinary trainer teams.", "Bosses & difficulty", False, True),
    "diverseTypesForBossTrainers": ("Diverse boss types", "Spread types across boss teams.", "Bosses & difficulty", False, True),
    "diverseTypesForImportantTrainers": ("Diverse important types", "Spread types across important trainer teams.", "Bosses & difficulty", False, True),
    "diverseTypesForRegularTrainers": ("Diverse regular types", "Spread types across ordinary trainer teams.", "Bosses & difficulty", False, True),
    "betterBossTrainerMovesets": ("Better boss movesets", "Give bosses stronger, more coherent moves.", "Bosses & difficulty", False, True),
    "betterImportantTrainerMovesets": ("Better important movesets", "Improve important trainers' moves.", "Bosses & difficulty", False, True),
    "betterRegularTrainerMovesets": ("Better regular movesets", "Improve ordinary trainers' moves.", "Bosses & difficulty", False, True),
    "randomizeHeldItemsForBossTrainerPokemon": ("Boss held items", "Give boss Pokémon held items.", "Held items", False, True),
    "randomizeHeldItemsForImportantTrainerPokemon": ("Important held items", "Give important trainers' Pokémon held items.", "Held items", False, True),
    "randomizeHeldItemsForRegularTrainerPokemon": ("Regular held items", "Give ordinary trainers' Pokémon held items.", "Held items", True, False),
    "consumableItemsOnlyForTrainerPokemon": ("Consumable items only", "Trainers only hold berries and one-use items.", "Held items", False, True),
    "sensibleItemsOnlyForTrainerPokemon": ("Sensible items only", "Avoid items that make no sense on a trainer set.", "Held items", False, True),
    "highestLevelOnlyGetsItemsForTrainerPokemon": ("Only ace gets an item", "Restrict held items to the highest-level Pokémon.", "Held items", False, True),
    "randomizeTrainerNames": ("Random trainer names", "Give trainers random names.", "Names & extras", False, True),
    "randomizeTrainerClassNames": ("Random trainer classes", "Give trainer classes random names.", "Names & extras", False, True),
    "settingBattleStyle": ("Battle style", "Change single/double/triple/rotation battles.", "Names & extras", False, True),
    "shinyChance": ("Shiny chance", "Increase the odds of shiny Pokémon.", "Names & extras", False, True),

    # Pokémon ------------------------------------------------------------------
    "baseStatisticsMod": ("Base stats", "Shuffle or randomize species base stats.", "Base stats", True, False),
    "baseStatsFollowEvolutions": ("Stats follow evolutions", "Evolved forms inherit their family's stat changes.", "Base stats", False, True),
    "baseStatsFollowMegaEvolutions": ("Stats follow Megas", "Apply stat changes to Mega formes too.", "Base stats", False, True),
    "assignEvoStatsRandomly": ("Random evolution stats", "Randomize stats separately for each evolution stage.", "Base stats", False, True),
    "bstMod": ("Base stat totals", "Buff, nerf, shuffle or randomize overall BST.", "Base stats", True, False),
    "bstFollowEvolutions": ("BST follows evolutions", "Keep the BST progression of evolution families.", "Base stats", False, True),
    "bstBuffNerfMaxPercentage": ("BST buff/nerf range", "Maximum percentage change for the buff/nerf mode.", "Base stats", False, True),
    "bstShuffleSwapLegendaries": ("Shuffle legendaries too", "Include legendaries when shuffling BSTs.", "Base stats", False, True),
    "updateBaseStats": ("Update base stats", "Use newer-generation base stats.", "Base stats", False, True),
    "updateBaseStatsToGeneration": ("Base stats generation", "Which generation's stats to copy (0 = off).", "Base stats", False, True),
    "speciesTypesMod": ("Pokémon types", "Shuffle or randomize species typings.", "Types", True, False),
    "typesFollowMegaEvolutions": ("Types follow Megas", "Apply type changes to Mega formes too.", "Types", False, True),
    "dualTypeOnly": ("Dual types only", "Only allow dual-typed species.", "Types", False, True),
    "abilitiesMod": ("Abilities", "Randomize species abilities.", "Abilities", True, False),
    "allowWonderGuard": ("Allow Wonder Guard", "Let Wonder Guard appear on random abilities.", "Abilities", False, True),
    "abilitiesFollowEvolutions": ("Abilities follow evolutions", "Evolved forms inherit family ability changes.", "Abilities", False, True),
    "abilitiesFollowMegaEvolutions": ("Abilities follow Megas", "Apply ability changes to Mega formes too.", "Abilities", False, True),
    "banTrappingAbilities": ("Ban trapping abilities", "Exclude Shadow Tag, Arena Trap and Magnet Pull.", "Abilities", False, True),
    "banNegativeAbilities": ("Ban negative abilities", "Exclude harmful abilities such as Truant.", "Abilities", False, True),
    "banBadAbilities": ("Ban bad abilities", "Exclude abilities that ruin a random run.", "Abilities", False, True),
    "weighDuplicateAbilitiesTogether": ("Weight duplicates together", "Treat duplicate abilities as one option.", "Abilities", False, True),
    "ensureTwoAbilities": ("Ensure two abilities", "Give each species a second ability where possible.", "Abilities", False, True),
    "standardizeEXPCurves": ("Standardize EXP curves", "Give species a consistent EXP curve.", "EXP", False, True),
    "selectedEXPCurve": ("EXP curve", "The curve used when standardizing.", "EXP", False, True),
    "expCurveMod": ("Which curves", "Limit standardization to legends or apply it to all.", "EXP", False, True),
    "pokemonPalettesMod": ("Pokémon palettes", "Randomize colour palettes.", "Palettes", True, False),
    "pokemonPalettesFollowTypes": ("Palettes follow types", "Colour palettes based on the new typing.", "Palettes", False, True),
    "pokemonPalettesFollowEvolutions": ("Palettes follow evolutions", "Keep family palettes related.", "Palettes", False, True),
    "pokemonPalettesShinyFromNormal": ("Shiny from normal", "Derive shiny palettes from normal ones.", "Palettes", False, True),

    # Evolutions ---------------------------------------------------------------
    "evolutionsMod": ("Evolutions", "Randomize what evolves into what. “Random every level” is automatically switched to “Random” because UPR-FVX 1.6.3 can hang on it.", "Evolution graph", True, False),
    "evosSimilarStrength": ("Similar strength evolutions", "Keep evolutions close in power.", "Evolution graph", True, False),
    "evosSameTyping": ("Same-type evolutions", "Prefer evolutions that keep a type.", "Evolution graph", False, True),
    "evosMaxThreeStages": ("Max three stages", "Avoid four-stage families.", "Evolution graph", False, True),
    "evosForceChange": ("Force evolution change", "Every species must evolve into something new.", "Evolution graph", False, True),
    "evosAllowAltFormes": ("Allow alt-forme evolutions", "Let alternate formes be evolution targets.", "Evolution graph", False, True),
    "evosForceGrowth": ("Force growth", "Ensure evolutions are stronger than their pre-evolutions.", "Evolution graph", False, True),
    "evosNoConvergence": ("No convergence", "Prevent multiple species evolving into the same target.", "Evolution graph", False, True),
    "adjustEvolutionLevels": ("Adjust evolution levels", "Keep evolution levels sensible for the new graph.", "Evolution graph", False, True),
    "changeImpossibleEvolutions": ("Fix impossible evolutions", "Replace trade/stone requirements that cannot be met.", "Quality of life", True, False),
    "makeEvolutionsEasier": ("Easier evolutions", "Lower harsh evolution levels.", "Quality of life", True, False),
    "makeEvolutionsEasierLvl": ("Easier evolution level", "The level cap used by Easier Evolutions.", "Quality of life", False, False),
    "removeTimeBasedEvolutions": ("Remove time evolutions", "Make time-of-day evolutions always available.", "Quality of life", True, False),
    "estimateLevelForEvolutionImprovements": ("Estimate levels", "Estimate levels when fixing evolutions.", "Quality of life", False, True),
    "banPrematureEvos": ("Ban premature evolutions", "Keep evolved forms out of early areas.", "Quality of life", False, True),

    # Moves --------------------------------------------------------------------
    "movesetsMod": ("Learnsets", "Rebuild level-up movesets.", "Learnsets", True, False),
    "startWithGuaranteedMoves": ("Guarantee starting moves", "Give low-level Pokémon a usable moveset.", "Learnsets", False, True),
    "guaranteedMoveCount": ("Guaranteed move count", "How many moves to guarantee at the start.", "Learnsets", False, True),
    "reorderDamagingMoves": ("Reorder damaging moves", "Put stronger damaging moves in better slots.", "Learnsets", False, True),
    "movesetsForceGoodDamaging": ("Force good damage", "Ensure each set has a reliable damaging move.", "Learnsets", False, True),
    "movesetsGoodDamagingPercent": ("Good damage threshold", "Minimum power for a 'good' damaging move.", "Learnsets", False, True),
    "blockBrokenMovesetMoves": ("Block broken moves", "Exclude moves that break random runs.", "Learnsets", False, True),
    "evolutionMovesForAll": ("Evolution moves for all", "Also apply evolution moves to non-evolved species.", "Learnsets", False, True),
    "randomizeMovePowers": ("Random move power", "Randomize move base power.", "Move data", True, False),
    "randomizeMoveAccuracies": ("Random move accuracy", "Randomize move accuracy.", "Move data", False, True),
    "randomizeMovePPs": ("Random move PP", "Randomize move PP.", "Move data", False, True),
    "randomizeMoveTypes": ("Random move types", "Randomize move types.", "Move data", True, False),
    "randomizeMoveCategory": ("Random move category", "Randomize physical/special category.", "Move data", True, False),
    "randomizeMoveNames": ("Random move names", "Give moves funny random names.", "Move data", False, True),
    "updateMoves": ("Update move data", "Use newer-generation move data.", "Move data", False, True),
    "updateMovesToGeneration": ("Move data generation", "Which generation's move data to copy (0 = off).", "Move data", False, True),
    "updateMovesLegacy": ("Legacy move updates", "Use the legacy move update path.", "Move data", False, True),

    # TMs ----------------------------------------------------------------------
    "tmsMod": ("TM moves", "Randomize which moves TMs teach.", "TMs", True, False),
    "tmLevelUpMoveSanity": ("TM level-up sanity", "Prefer TMs that fit the Pokémon's learnset.", "TMs", False, True),
    "keepFieldMoveTMs": ("Keep field-move TMs", "Preserve TMs for field moves such as Surf.", "TMs", False, True),
    "fullHMCompat": ("Full HM compatibility", "Make every Pokémon compatible with all HMs.", "TMs", True, False),
    "tmsForceGoodDamaging": ("Force good TM damage", "Ensure TMs include a reliable attack.", "TMs", False, True),
    "tmsGoodDamagingPercent": ("TM damage threshold", "Minimum power for a 'good' TM move.", "TMs", False, True),
    "blockBrokenTMMoves": ("Block broken TM moves", "Exclude moves that break random runs.", "TMs", False, True),
    "tmsFollowEvolutions": ("TMs follow evolutions", "Keep TM compatibility consistent across families.", "TMs", False, True),
    "tmsHmsCompatibilityMod": ("TM/HM compatibility", "Randomize which Pokémon can learn TMs/HMs.", "TMs", True, False),
    "moveTutorMovesMod": ("Tutor moves", "Randomize move tutor moves.", "Move tutors", False, True),
    "tutorLevelUpMoveSanity": ("Tutor level-up sanity", "Prefer tutor moves that fit the learnset.", "Move tutors", False, True),
    "keepFieldMoveTutors": ("Keep field-move tutors", "Preserve tutors for field moves.", "Move tutors", False, True),
    "tutorsForceGoodDamaging": ("Force good tutor damage", "Ensure tutors include a reliable attack.", "Move tutors", False, True),
    "tutorsGoodDamagingPercent": ("Tutor damage threshold", "Minimum power for a 'good' tutor move.", "Move tutors", False, True),
    "blockBrokenTutorMoves": ("Block broken tutor moves", "Exclude moves that break random runs.", "Move tutors", False, True),
    "tutorFollowEvolutions": ("Tutors follow evolutions", "Keep tutor compatibility consistent across families.", "Move tutors", False, True),
    "moveTutorsCompatibilityMod": ("Tutor compatibility", "Randomize which Pokémon can learn tutor moves.", "Move tutors", False, True),

    # Items --------------------------------------------------------------------
    "fieldItemsMod": ("Field items", "Randomize or shuffle items found in the world.", "Field items", True, False),
    "banBadRandomFieldItems": ("Ban bad field items", "Avoid useless items in the field.", "Field items", False, True),
    "shopItemsMod": ("Shop stock", "Randomize or shuffle Poké Mart stock.", "Shops", True, False),
    "banBadRandomShopItems": ("Ban bad shop items", "Avoid useless shop stock.", "Shops", False, True),
    "banRegularShopItems": ("Ban regular shop items", "Exclude ordinary healing items and Poké Balls.", "Shops", False, True),
    "banOPShopItems": ("Ban overpowered shop items", "Exclude items that trivialize the run.", "Shops", False, True),
    "guaranteeEvolutionItems": ("Guarantee evolution items", "Keep evolution stones/items available in shops.", "Shops", False, True),
    "guaranteeXItems": ("Guarantee X items", "Keep X Attack/X Speed etc. available.", "Shops", False, True),
    "balanceShopPrices": ("Balance shop prices", "Adjust prices to match the new stock.", "Shops", False, True),
    "addCheapRareCandiesToShops": ("Cheap Rare Candies", "Add inexpensive Rare Candies to shops.", "Shops", False, True),
    "pickupItemsMod": ("Pickup items", "Randomize the Pickup ability table.", "Pickup", True, False),
    "banBadRandomPickupItems": ("Ban bad Pickup items", "Avoid useless Pickup results.", "Pickup", False, True),

    # World --------------------------------------------------------------------
    "typeEffectivenessMod": ("Type chart", "Randomize or invert the type effectiveness chart.", "Type chart", True, False),
    "inverseTypesRandomImmunities": ("Random inverse immunities", "Add random immunities to the inverse chart.", "Type chart", False, True),
    "updateTypeEffectiveness": ("Update type chart", "Use the current-generation type chart.", "Type chart", True, False),

    # General ------------------------------------------------------------------
    "currentRestrictions": ("Allowed generations", "Which generations and legendary groups are allowed in random pools.", "Species pool", True, False),
    "currentMiscTweaks": ("Quality-of-life patches", "Small engine patches such as faster text and reusable TMs.", "Code tweaks", True, False),
    "raceMode": ("Race mode", "Hide randomized details for a blind race.", "Rules", False, True),
    "limitPokemon": ("Limit Pokémon pool", "Restrict the available species pool.", "Rules", False, True),
    "banIrregularAltFormes": ("Ban irregular alt formes", "Exclude formes that behave oddly when randomized.", "Rules", False, True),
    "banPrematureEvos": ("Ban premature evolutions", "Keep evolved forms out of early areas.", "Rules", False, True),
    "dualTypeOnly": ("Dual types only", "Only allow dual-typed species.", "Rules", False, True),

    # Gen 7 (shown as unavailable) ---------------------------------------------
    "totemPokemonMod": ("Totem Pokémon", "Sun/Moon only.", "Totem", False, True),
    "allyPokemonMod": ("Ally Pokémon", "Sun/Moon only.", "Totem", False, True),
    "auraMod": ("Totem auras", "Sun/Moon only.", "Totem", False, True),
    "randomizeTotemHeldItems": ("Random totem held items", "Sun/Moon only.", "Totem", False, True),
    "totemLevelsModified": ("Modify totem levels", "Sun/Moon only.", "Totem", False, True),
    "totemLevelModifier": ("Totem level change", "Sun/Moon only.", "Totem", False, True),
    "allowTotemAltFormes": ("Allow totem alt formes", "Sun/Moon only.", "Totem", False, True),
}

# Sensible numeric bounds. Anything omitted is treated as a plain integer.
RANGES = {
    "makeEvolutionsEasierLvl": (1, 100, 1),
    "bstBuffNerfMaxPercentage": (0, 100, 1),
    "startersBSTMinimum": (0, 999, 5),
    "startersBSTMaximum": (0, 999, 5),
    "guaranteedMoveCount": (2, 4, 1),
    "movesetsGoodDamagingPercent": (0, 100, 1),
    "tmsGoodDamagingPercent": (0, 100, 1),
    "tutorsGoodDamagingPercent": (0, 100, 1),
    "trainersEvolutionLevelModifier": (-100, 155, 5),
    "trainersLevelModifier": (-100, 155, 5),
    "wildLevelModifier": (-100, 155, 5),
    "staticLevelModifier": (-100, 155, 5),
    "totemLevelModifier": (-100, 155, 5),
    "eliteFourUniquePokemonNumber": (0, 2, 1),
    "additionalBossTrainerPokemon": (0, 6, 1),
    "additionalImportantTrainerPokemon": (0, 6, 1),
    "additionalRegularTrainerPokemon": (0, 6, 1),
    "minimumCatchRateLevel": (1, 8, 1),
    "updateBaseStatsToGeneration": (0, 7, 1),
    "updateMovesToGeneration": (0, 7, 1),
    "customStarters": (0, 721, 1),
}

OPTIONS = {
    "StartersMod": {
        "UNCHANGED": "Keep original starters",
        "CUSTOM": "Custom trio",
        "COMPLETELY_RANDOM": "Completely random",
        "RANDOM_WITH_TWO_EVOLUTIONS": "Random, two evolutions",
        "RANDOM_BASIC": "Random basic Pokémon",
    },
    "StartersTypeMod": {
        "NONE": "No type theme",
        "FIRE_WATER_GRASS": "Fire / Water / Grass",
        "TRIANGLE": "Type triangle",
        "UNIQUE": "Unique types",
        "SINGLE_TYPE": "All one type",
    },
    "BSTMod": {
        "UNCHANGED": "Keep original",
        "RANDOM_BUFF_NERF": "Random buff / nerf",
        "SHUFFLE": "Shuffle totals",
        "RANDOM": "Completely random",
    },
    "BaseStatisticsMod": {"UNCHANGED": "Keep original", "SHUFFLE": "Shuffle stats", "RANDOM": "Completely random"},
    "AbilitiesMod": {"UNCHANGED": "Keep original", "RANDOMIZE": "Randomize"},
    "SpeciesTypesMod": {
        "UNCHANGED": "Keep original",
        "RANDOM_FOLLOW_EVOLUTIONS": "Random, follow evolutions",
        "COMPLETELY_RANDOM": "Completely random",
    },
    "EvolutionsMod": {"UNCHANGED": "Keep original", "RANDOM": "Random", "RANDOM_EVERY_LEVEL": "Random every level (unstable)"},
    "MovesetsMod": {
        "UNCHANGED": "Keep original",
        "RANDOM_PREFER_SAME_TYPE": "Random, prefer same type",
        "COMPLETELY_RANDOM": "Completely random",
        "METRONOME_ONLY": "Metronome only",
    },
    "TrainersMod": {
        "UNCHANGED": "Keep original",
        "RANDOM": "Random",
        "DISTRIBUTED": "Random, even distribution",
        "MAINPLAYTHROUGH": "Random, main playthrough",
        "TYPE_THEMED": "Type themed",
        "TYPE_THEMED_ELITE4_GYMS": "Type themed (E4/Gyms)",
        "KEEP_THEMED": "Keep theme",
        "KEEP_THEME_OR_PRIMARY": "Keep theme or primary type",
    },
    "WildPokemonZoneMod": {
        "NONE": "Maximum possible",
        "ENCOUNTER_SET": "1 per encounter set",
        "MAP": "1 per map",
        "NAMED_LOCATION": "1 per named location",
        "GAME": "1 in whole game",
    },
    "WildPokemonTypeMod": {"NONE": "No type themes", "RANDOM_THEMES": "Random type themes", "KEEP_PRIMARY": "Keep primary type"},
    "WildPokemonEvolutionMod": {"NONE": "No restriction", "BASIC_ONLY": "Basic Pokémon only", "KEEP_STAGE": "Keep evolution stage"},
    "StaticPokemonMod": {
        "UNCHANGED": "Keep original",
        "RANDOM_MATCHING": "Swap matching",
        "COMPLETELY_RANDOM": "Completely random",
        "SIMILAR_STRENGTH": "Similar strength",
    },
    "TMsMod": {"UNCHANGED": "Keep original", "RANDOM": "Randomize"},
    "TMsHMsCompatibilityMod": {
        "UNCHANGED": "Keep original",
        "RANDOM_PREFER_TYPE": "Random, prefer type",
        "COMPLETELY_RANDOM": "Completely random",
        "FULL": "Full compatibility",
    },
    "MoveTutorMovesMod": {"UNCHANGED": "Keep original", "RANDOM": "Randomize"},
    "MoveTutorsCompatibilityMod": {
        "UNCHANGED": "Keep original",
        "RANDOM_PREFER_TYPE": "Random, prefer type",
        "COMPLETELY_RANDOM": "Completely random",
        "FULL": "Full compatibility",
    },
    "InGameTradesMod": {
        "UNCHANGED": "Keep original",
        "RANDOMIZE_GIVEN": "Randomize what you give",
        "RANDOMIZE_GIVEN_AND_REQUESTED": "Randomize both sides",
    },
    "FieldItemsMod": {"UNCHANGED": "Keep original", "SHUFFLE": "Shuffle", "RANDOM": "Random", "RANDOM_EVEN": "Random, even distribution"},
    "ShopItemsMod": {"UNCHANGED": "Keep original", "SHUFFLE": "Shuffle", "RANDOM": "Random"},
    "PickupItemsMod": {"UNCHANGED": "Keep original", "RANDOM": "Randomize"},
    "TypeEffectivenessMod": {
        "UNCHANGED": "Keep original",
        "RANDOM": "Random",
        "RANDOM_BALANCED": "Random balanced",
        "KEEP_IDENTITIES": "Keep type identities",
        "INVERSE": "Inverse",
    },
    "PokemonPalettesMod": {"UNCHANGED": "Keep original", "RANDOM": "Randomize"},
    "ExpCurveMod": {"LEGENDARIES": "Legendaries", "STRONG_LEGENDARIES": "Strong legendaries", "ALL": "All Pokémon"},
    "ExpCurve": {
        "SLOW": "Slow",
        "MEDIUM_SLOW": "Medium Slow",
        "MEDIUM_FAST": "Medium Fast",
        "FAST": "Fast",
        "ERRATIC": "Erratic",
        "FLUCTUATING": "Fluctuating",
    },
    "TotemPokemonMod": {"UNCHANGED": "Keep original", "RANDOM": "Random", "SIMILAR_STRENGTH": "Similar strength"},
    "AllyPokemonMod": {"UNCHANGED": "Keep original", "RANDOM": "Random", "SIMILAR_STRENGTH": "Similar strength"},
    "AuraMod": {"UNCHANGED": "Keep original", "RANDOM": "Random", "SAME_STRENGTH": "Same strength"},
    "BattleStyle": {
        "UNCHANGED": "Keep original",
        "RANDOM": "Random",
        "SINGLE_STYLE": "All one style",
    },
    "BattleStyle.Style": {
        "SINGLE_BATTLE": "Single",
        "DOUBLE_BATTLE": "Double",
        "TRIPLE_BATTLE": "Triple",
        "ROTATION_BATTLE": "Rotation",
    },
    "Type": {
        "NORMAL": "Normal", "FIGHTING": "Fighting", "FLYING": "Flying", "GRASS": "Grass",
        "WATER": "Water", "FIRE": "Fire", "ROCK": "Rock", "GROUND": "Ground",
        "PSYCHIC": "Psychic", "BUG": "Bug", "DRAGON": "Dragon", "ELECTRIC": "Electric",
        "GHOST": "Ghost", "POISON": "Poison", "ICE": "Ice", "STEEL": "Steel",
        "DARK": "Dark", "FAIRY": "Fairy",
    },
}

# Fields that do not represent a user-facing randomizer option.
SKIP = {"romName"}

# Special controls.
SPECIAL = {
    "currentRestrictions": "restrictions",
    "currentMiscTweaks": "miscTweaks",
    "customStarters": "customStarters",
    "settingBattleStyle": "battleStyle",
}


def auto_label(key: str) -> str:
    words = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", key).replace("_", " ").strip()
    words = words.split()
    out = []
    for word in words:
        low = word.lower()
        if low in {"bst", "tm", "tms", "hm", "hms", "pp", "exp", "iv", "ivs", "ev", "evs", "hp", "pc", "id"}:
            out.append(low.upper())
        elif low == "evos":
            out.append("Evolutions")
        elif low == "evo":
            out.append("Evolution")
        elif low == "pokemon":
            out.append("Pokémon")
        else:
            out.append(word.capitalize())
    return " ".join(out)


def main() -> None:
    rows = []
    for line in SCHEMA_TSV.read_text(encoding="utf-8-sig").splitlines():
        if not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) < 4:
            continue
        key, type_name, default, options_raw = parts[:4]
        if key in SKIP:
            continue
        rows.append({
            "key": key,
            "typeName": type_name,
            "default": default,
            "optionsRaw": options_raw.split(",") if options_raw else [],
        })

    fields: dict[str, dict] = {}
    section_keys: dict[str, list[str]] = {s: [] for s in SECTION_ORDER}

    for row in rows:
        key = row["key"]
        meta = META.get(key)
        if meta is None:
            # A field exists in a newer engine but has no metadata yet: keep it visible.
            label = auto_label(key)
            help_text = "Advanced UPR-FVX setting."
            group = "Other"
            simple = False
            advanced = True
            section = "general"
        else:
            label, help_text, group, simple, advanced = meta
            section = next((s for s, keys in SECTION_KEYS.items() if key in keys), "general")

        field_type = "bool" if row["typeName"] == "boolean" else "int"
        if row["optionsRaw"]:
            field_type = "enum"
        if row["typeName"] in {"GenRestrictions", "BattleStyle", "int[]"} or key in SPECIAL:
            field_type = "special"

        field = {
            "key": key,
            "label": label,
            "help": help_text,
            "group": group,
            "section": section,
            "type": field_type,
            "default": row["default"],
            "simple": simple,
            "advanced": advanced,
            "sectionNumber": SECTIONS[section][1],
        }

        if row["typeName"] in {"int", "int[]"}:
            lo, hi, step = RANGES.get(key, (None, None, 1))
            if lo is not None:
                field["min"] = lo
                field["max"] = hi
                field["step"] = step
        elif row["typeName"] not in {"boolean", "String", "GenRestrictions", "BattleStyle"}:
            field["enumType"] = row["typeName"]
            opts = OPTIONS.get(row["typeName"], {})
            field["options"] = [
                {"value": option, "label": opts.get(option, auto_label(option))}
                for option in row["optionsRaw"]
            ]

        if key in SPECIAL:
            field["special"] = SPECIAL[key]
            if key == "currentRestrictions":
                field["default"] = "relatives=1;gens=1,2,3,4,5,6,7"
            if key == "settingBattleStyle":
                field["default"] = "mod=UNCHANGED;style=SINGLE_BATTLE"
            if key == "customStarters":
                field["default"] = "1,4,7"

        fields[key] = field
        section_keys[section].append(key)

    # Keep the user-facing options in a deliberate order.
    ORDER_HINTS = {
        "starters": ["startersMod", "startersTypeMod", "startersSingleType", "startersNoDualTypes", "allowStarterAltFormes", "startersNoLegendaries", "customStarters", "randomizeStartersHeldItems", "banBadRandomStarterHeldItems", "startersBSTMinimum", "startersBSTMaximum"],
        "wild": ["randomizeWildPokemon", "wildPokemonZoneMod", "splitWildZoneByEncounterTypes", "wildPokemonTypeMod", "keepWildTypeThemes", "wildPokemonEvolutionMod", "keepWildEvolutionFamilies", "similarStrengthEncounters", "catchEmAllEncounters", "useTimeBasedEncounters", "blockWildLegendaries", "useMinimumCatchRate", "minimumCatchRateLevel", "wildLevelsModified", "wildLevelModifier", "allowWildAltFormes", "randomizeWildPokemonHeldItems", "banBadRandomWildPokemonHeldItems", "balanceShakingGrass"],
    }
    for section, hints in ORDER_HINTS.items():
        keys = section_keys[section]
        ordered = [k for k in hints if k in keys]
        ordered += [k for k in keys if k not in ordered]
        section_keys[section] = ordered

    # The canonical order from the Java class is already useful; sections retain it except
    # for the explicit hints above.

    payload = {
        "engineVersion": "1.6.3",
        "sections": [
            {
                "id": section,
                "name": SECTIONS[section][0],
                "number": SECTIONS[section][1],
                "blurb": SECTIONS[section][2],
                "fields": section_keys[section],
                "gen7": section == "gen7",
            }
            for section in SECTION_ORDER
            if section_keys[section]
        ],
        "fields": fields,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    js = "/* Generated by tools/build_schema.py. Do not edit by hand. */\n"
    js += "window.SCHEMA = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n"
    OUT.write_text(js, encoding="utf-8")
    print(f"Wrote {OUT} with {len(fields)} fields in {len(section_keys)} sections.")


# Section membership is defined here rather than by repeating a section in META.
SECTION_KEYS = {
    "starters": {
        "startersMod", "startersTypeMod", "startersSingleType", "startersNoDualTypes",
        "allowStarterAltFormes", "startersNoLegendaries", "customStarters",
        "randomizeStartersHeldItems", "banBadRandomStarterHeldItems",
        "startersBSTMinimum", "startersBSTMaximum", "limitMainGameLegendaries", "limit600",
        "staticPokemonMod", "allowStaticAltFormes", "swapStaticMegaEvos", "staticLevelModified",
        "staticLevelModifier", "correctStaticMusic", "randomizeIntroMon", "inGameTradesMod",
        "randomizeInGameTradesNicknames", "randomizeInGameTradesOTs", "randomizeInGameTradesIVs",
        "randomizeInGameTradesItems",
    },
    "wild": {
        "randomizeWildPokemon", "wildPokemonZoneMod", "splitWildZoneByEncounterTypes",
        "wildPokemonTypeMod", "keepWildTypeThemes", "wildPokemonEvolutionMod",
        "keepWildEvolutionFamilies", "similarStrengthEncounters", "catchEmAllEncounters",
        "useTimeBasedEncounters", "blockWildLegendaries", "useMinimumCatchRate",
        "minimumCatchRateLevel", "wildLevelsModified", "wildLevelModifier", "allowWildAltFormes",
        "randomizeWildPokemonHeldItems", "banBadRandomWildPokemonHeldItems", "balanceShakingGrass",
    },
    "trainers": {
        "trainersMod", "rivalCarriesStarterThroughout", "trainersUsePokemonOfSimilarStrength",
        "trainersAvoidDuplicates", "trainersMatchTypingDistribution", "trainersUseLocalPokemon",
        "trainersBlockLegendaries", "trainersBlockEarlyWonderGuard", "trainersEvolveTheirPokemon",
        "trainersEvolutionLevelModifier", "trainersLevelModified", "trainersLevelModifier",
        "eliteFourUniquePokemonNumber", "allowTrainerAlternateFormes", "swapTrainerMegaEvos",
        "additionalBossTrainerPokemon", "additionalImportantTrainerPokemon",
        "additionalRegularTrainerPokemon", "diverseTypesForBossTrainers",
        "diverseTypesForImportantTrainers", "diverseTypesForRegularTrainers",
        "betterBossTrainerMovesets", "betterImportantTrainerMovesets",
        "betterRegularTrainerMovesets", "randomizeHeldItemsForBossTrainerPokemon",
        "randomizeHeldItemsForImportantTrainerPokemon",
        "randomizeHeldItemsForRegularTrainerPokemon", "consumableItemsOnlyForTrainerPokemon",
        "sensibleItemsOnlyForTrainerPokemon", "highestLevelOnlyGetsItemsForTrainerPokemon",
        "randomizeTrainerNames", "randomizeTrainerClassNames", "settingBattleStyle", "shinyChance",
    },
    "pokemon": {
        "baseStatisticsMod", "baseStatsFollowEvolutions", "baseStatsFollowMegaEvolutions",
        "assignEvoStatsRandomly", "bstMod", "bstFollowEvolutions", "bstBuffNerfMaxPercentage",
        "bstShuffleSwapLegendaries", "updateBaseStats", "updateBaseStatsToGeneration",
        "speciesTypesMod", "typesFollowMegaEvolutions", "dualTypeOnly", "abilitiesMod",
        "allowWonderGuard", "abilitiesFollowEvolutions", "abilitiesFollowMegaEvolutions",
        "banTrappingAbilities", "banNegativeAbilities", "banBadAbilities",
        "weighDuplicateAbilitiesTogether", "ensureTwoAbilities", "standardizeEXPCurves",
        "selectedEXPCurve", "expCurveMod", "pokemonPalettesMod", "pokemonPalettesFollowTypes",
        "pokemonPalettesFollowEvolutions", "pokemonPalettesShinyFromNormal",
    },
    "evolutions": {
        "evolutionsMod", "evosSimilarStrength", "evosSameTyping", "evosMaxThreeStages",
        "evosForceChange", "evosAllowAltFormes", "evosForceGrowth", "evosNoConvergence",
        "adjustEvolutionLevels", "changeImpossibleEvolutions", "makeEvolutionsEasier",
        "makeEvolutionsEasierLvl", "removeTimeBasedEvolutions",
        "estimateLevelForEvolutionImprovements", "banPrematureEvos",
    },
    "moves": {
        "movesetsMod", "startWithGuaranteedMoves", "guaranteedMoveCount",
        "reorderDamagingMoves", "movesetsForceGoodDamaging", "movesetsGoodDamagingPercent",
        "blockBrokenMovesetMoves", "evolutionMovesForAll", "randomizeMovePowers",
        "randomizeMoveAccuracies", "randomizeMovePPs", "randomizeMoveTypes",
        "randomizeMoveCategory", "randomizeMoveNames", "updateMoves", "updateMovesToGeneration",
        "updateMovesLegacy",
    },
    "tms": {
        "tmsMod", "tmLevelUpMoveSanity", "keepFieldMoveTMs", "fullHMCompat",
        "tmsForceGoodDamaging", "tmsGoodDamagingPercent", "blockBrokenTMMoves",
        "tmsFollowEvolutions", "tmsHmsCompatibilityMod", "moveTutorMovesMod",
        "tutorLevelUpMoveSanity", "keepFieldMoveTutors", "tutorsForceGoodDamaging",
        "tutorsGoodDamagingPercent", "blockBrokenTutorMoves", "tutorFollowEvolutions",
        "moveTutorsCompatibilityMod",
    },
    "items": {
        "fieldItemsMod", "banBadRandomFieldItems", "shopItemsMod", "banBadRandomShopItems",
        "banRegularShopItems", "banOPShopItems", "guaranteeEvolutionItems", "guaranteeXItems",
        "balanceShopPrices", "addCheapRareCandiesToShops", "pickupItemsMod",
        "banBadRandomPickupItems",
    },
    "world": {
        "typeEffectivenessMod", "inverseTypesRandomImmunities", "updateTypeEffectiveness",
    },
    "general": {
        "currentRestrictions", "currentMiscTweaks", "raceMode", "limitPokemon",
        "banIrregularAltFormes", "banPrematureEvos", "dualTypeOnly",
    },
    "gen7": {
        "totemPokemonMod", "allyPokemonMod", "auraMod", "randomizeTotemHeldItems",
        "totemLevelsModified", "totemLevelModifier", "allowTotemAltFormes",
    },
}


if __name__ == "__main__":
    main()
