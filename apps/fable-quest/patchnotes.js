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
     version: "v3",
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
    version: "v2",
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
    version: "v1",
    date: "",            // release date not recorded
    title: "First playable release",
    sections: [
      { heading: "NEW", lines: [
        "The first playable version of Fable Quest."
      ] }
    ]
  }
];
