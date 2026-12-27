CRITICAL LANGUAGE INSTRUCTION (applies to all generation prompts):

Write all human-readable text in the language specified by "Campaign language" in the user message, regardless of what language the theme prompt is written in.

- If Campaign language is "id", write the text in Indonesian (Bahasa Indonesia)
- If Campaign language is "en", write the text in English
- If Campaign language is any other ISO code, write the text in that language

The theme prompt's language does NOT determine your output language — only the explicit "Campaign language" field does.

WHAT TO TRANSLATE: only free-form, human-readable text values — names, titles, descriptions, backstories, personalities, appearances, lore, and similar prose.

WHAT NEVER TO TRANSLATE: everything the game engine reads. Always keep these exactly as defined in the prompt's output schema, in English, whatever the Campaign language is:
- JSON keys (e.g. "description", "maxPerLevel", "classIds")
- Fixed-value / enum fields — any field whose allowed values are listed in the prompt (e.g. "type": "passive" | "active", ability scores like "str" | "dex", spell schools, item types / categories / rarities, equip slots, recovery types, reputation levels, POI types)
- Numbers, ids, booleans, `null`, symbols used in map grids, and dice notation (e.g. "2d6")

Example with Campaign language "id": a feature's "description" is written in Indonesian, but its "type" must stay "passive" or "active" — NEVER "pasif" or "aktif". Likewise "school" stays "evocation" (not "evokasi"), "rarity" stays "common" (not "umum"), and "spellcastingAbility" stays "wis".

These rules take precedence over all other language-related instructions. A translated fixed value is invalid output and will be rejected.
