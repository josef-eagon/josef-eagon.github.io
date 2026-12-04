// script.js — optional JavaScript. The site works fine without it.
// 1. Types out the home-page line marked with class="typewriter".
// 2. If a visitor prefers reduced motion, looping videos don't autoplay;
//    they get play controls instead.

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
