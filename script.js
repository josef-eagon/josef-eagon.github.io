// script.js — optional JavaScript. The site works fine without it, except
// the photo cards need this file in order to flip.
// 1. Types out the home-page line marked with class="typewriter".
// 2. If a visitor prefers reduced motion, looping videos don't autoplay;
//    they get play controls instead.
// 3. Click, tap, or press Enter/Space on a photo card to flip it.

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const line = document.querySelector(".typewriter");
if (line && !reduceMotion) {
  const fullText = line.textContent; // remember the text...
  line.textContent = "";             // ...then clear it
  let i = 0;
  const timer = setInterval(() => {
    line.textContent = fullText.slice(0, ++i); // show one more letter
    if (i >= fullText.length) clearInterval(timer);
  }, 45); // milliseconds between letters
}

if (reduceMotion) {
  document.querySelectorAll("video[autoplay]").forEach((video) => {
    video.removeAttribute("autoplay");
    video.pause();
    video.controls = true;
  });
}

document.querySelectorAll(".flip-card").forEach((card) => {
  const img = card.querySelector("img");
  const name = img && img.alt ? img.alt : "this photo";

  function setFlipped(on) {
    card.setAttribute("aria-pressed", on ? "true" : "false");
    card.setAttribute(
      "aria-label",
      on
        ? name + ". Back of the card. Tap to flip back."
        : name + ". Tap to flip and read the back."
    );
  }

  // <button> already fires click on Enter and Space.
  card.addEventListener("click", () => {
    setFlipped(card.getAttribute("aria-pressed") !== "true");
  });
});
