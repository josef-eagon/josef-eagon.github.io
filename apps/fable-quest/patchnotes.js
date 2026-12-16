/* =====================================================================
   patchnotes.js  -  the PATCH NOTES (what changed in each version).

   HOW TO ADD A NEW UPDATE  (copy, paste, change the words)

   1. Copy the block below (from the "{" line to the "}," line).
   2. Paste it at the TOP of the PATCH_NOTES list, just under the
      "newest first" comment.
   3. Change the version, date, title and the lines.
   4. Save, refresh the game, and open "Patch Notes" on the title screen.
      A small "NEW" mark shows next to the button until the notes are opened.

   {
     version: "0.1.6",
     date: "Jan 5 2027",
     title: "A short name for this update",
     sections: [
       { heading: "NEW FABLES", lines: [
         "Added The Lion and the Mouse."
       ] },
       { heading: "CHANGES", lines: [
         "Camp fires now heal a little more."
       ] },
       { heading: "FIXES", lines: [
         "Fixed a button that was hard to read on phones."
       ] }
     ]
   },

   TIPS
   - Keep the quote marks " " around every piece of text, and the commas.
   - If a line needs quote marks inside it, use single ones: 'like this'.
   - Leave out any section you don't need (for example, no FIXES).
   - You can make up your own heading names, e.g. "NEW COMPANIONS".
   - Long lines wrap by themselves, even on phones.
   ===================================================================== */

// A short welcome shown at the top of the notes, like a note from the author.
const PATCH_WELCOME = [
  "Welcome, Traveler!",
  "Here is what has changed on the road so far, newest first.",
  "- @josefeagon"
];

// The list of versions, NEWEST FIRST.
const PATCH_NOTES = [
  {
    version: "0.1.5",
    date: "Dec 15 2026",
    title: "Health in whole points",
    sections: [
      { heading: "CHANGES", lines: [
        "Health is now counted in whole points. Each notch on the health bar is worth 1 health point.",
        "The Traveler and every companion start a journey with 3 health.",
        "Events, hunger, sickness and camp healing now change health by 1 or 2 points.",
        "Stories, perks and unlocks will be able to raise max health a little later on."
      ] }
    ]
  },
  {
    version: "0.1.4",
    date: "Dec 15 2026",
    title: "Fewer fables per journey",
    sections: [
      { heading: "CHANGES", lines: [
        "Each run now has 2 to 5 fables (it was 4 to 6).",
        "The Hare and the Tortoise is no longer guaranteed every run. It is guaranteed only when the Tortoise or the Hare travels with you. Otherwise it can still show up like any other fable."
      ] }
    ]
  },
  {
    version: "0.1.3",
    date: "Dec 14 2026",
    title: "Patch notes",
    sections: [
      { heading: "NEW", lines: [
        "Added a Patch Notes button on the title screen.",
        "A NEW mark shows on the button after each update until you read the notes."
      ] }
    ]
  },
  {
    version: "0.1.2",
    date: "Dec 14 2026",
    title: "Interactive fables and more companions",
    sections: [
      { heading: "NEW FABLES", lines: [
        "Added The Boastful Traveler.",
        "Added The Two Frogs.",
        "There are now 22 fables to find."
      ] },
      { heading: "CHANGES", lines: [
        "Camp now has one action per night.",
        "Each run has 4 to 6 fables, and The Hare and the Tortoise is guaranteed.",
        "You can bring up to 3 companions.",
        "Rivals can't travel together: Hare and Tortoise, Fox and Crow.",
        "Fables are now interactive scenes with three choices. The wise choice means the fable is LEARNED; the others mean it is only seen.",
        "Companions unlock only by learning their fable.",
        "Added 15 new risky encounters."
      ] },
      { heading: "FIXES", lines: [
        "Long choice labels now wrap onto more than one line."
      ] }
    ]
  },
  {
    version: "0.1.1",
    date: "",            // release date not recorded
    title: "First playable release",
    sections: [
      { heading: "NEW", lines: [
        "The first playable version of Fable Quest."
      ] }
    ]
  }
];
