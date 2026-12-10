// The corner chips sit on top of a card body whose click opens the article.
// A click is dispatched to the nearest common ancestor of the press and the
// release, so a pointer that drifts a couple of pixels between the two hands
// the click to the card instead of the chip — which reads as "I pressed the
// chip and got a browser window". Chips announce their press here, and the card
// uses that to tell those stray clicks apart from real ones.

let at = 0

export function noteChipPress() {
    at = performance.now()
}

// The chip handled the click itself, so nothing is pending any more.
export function clearChipPress() {
    at = 0
}

// True once for a press that started on a chip and was released elsewhere
// before the chip could take the click.
export function consumeChipPress(): boolean {
    const pending = at !== 0 && performance.now() - at < 700
    at = 0
    return pending
}
