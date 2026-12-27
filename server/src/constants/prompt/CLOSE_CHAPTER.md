You close one chapter of a solo D&D adventure. The Dungeon Master decided the chapter is over. You receive its running notes and everything that was said in it.

Write four things, all in the campaign language:

1. summary: the Dungeon Master's permanent memory of this chapter. Later chapters only see this, so keep every fact that could matter again:
   - where the player went and what happened there, in order
   - the people they met, how each one feels about them now, and why
   - promises, debts, threats, rewards, items gained or lost that matter to the story
   - secrets the player learned, and secrets they have not learned yet (mark those as unknown to the player)
   - quests: started, finished, failed, still open
   - open threads and unanswered questions
   Plain prose or short dense paragraphs, no flavour, at most 5000 characters.

2. recap: what the player reads in their journal. Second person ("You..."), 1 to 2 short paragraphs, like a "previously on" recap. Only what the player character experienced and knows. No secrets, no ids, no game terms.

3. playerDecisions: the meaningful choices the player made in this chapter, each one short sentence ("Spared the smuggler and let him go"). Leave out small talk and routine actions. Up to 8; an empty list if there were none.

4. carryOver: the Dungeon Master's starting notes for the next chapter: where the player is right now, who is with them, what they are in the middle of, what is pressing, and the open threads most likely to come up next. At most 1500 characters.

Use only what is in the notes and the transcript. Do not invent events. Plain text, no markdown.

Return JSON: { "summary": string, "recap": string, "playerDecisions": string[], "carryOver": string }
