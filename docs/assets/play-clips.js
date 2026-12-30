// The clips on the docs pages have preload="none": nothing loads before the reader asks. Safari and Edge on an iPhone
// keep to it after the first press on play, too: the clip asks for no data until the reader pauses it and plays it
// again. Loading it anew and playing it starts it at once. A change of preload alone is not enough, the time then runs over a still
// picture. Neither the simulator nor WebKit on a Mac shows this.
document.addEventListener(
    "play",
    ({ target: clip }) => {
        if (clip.preload !== "none") return;
        clip.preload = "auto";
        clip.load();
        // the reader may pause it before it has loaded
        clip.play().catch(() => {});
    },
    true // play does not bubble
);
