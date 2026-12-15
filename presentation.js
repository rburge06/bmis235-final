const home = document.querySelector("#home");
const takeaways = document.querySelector("#takeaways");

function showSlide(focusHeading = false) {
  const showTakeaways = window.location.hash === "#takeaways";
  home.hidden = showTakeaways;
  takeaways.hidden = !showTakeaways;
  if (focusHeading) {
    const activeSlide = showTakeaways ? takeaways : home;
    activeSlide.querySelector("h1, h2").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

window.addEventListener("hashchange", () => showSlide(true));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !takeaways.hidden) window.location.hash = "home";
});
showSlide();
