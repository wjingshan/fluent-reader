import * as React from "react"
import { useEffect, useRef } from "react"
import intl from "react-intl-universal"
import { makeStyles, mergeClasses } from "@griffel/react"
import { CardSummaryState } from "../utils/hooks/useCardSummary"
import { clearChipPress, noteChipPress } from "../../scripts/card-chip"
import { MP_EO, MPSpinner } from "../motion/mp"

// Same chip as the translate button, parked one slot to its left: 22px, a 3px
// corner radius and the card's own top right corner as the anchor. The metre is
// shared with translate-button.tsx on purpose — the two must line up exactly.
const useStyles = makeStyles({
    button: {
        "position": "absolute",
        "top": "3px",
        "right": "29px",
        "zIndex": 1,
        "width": "22px",
        "height": "22px",
        "minWidth": 0,
        "padding": 0,
        "boxSizing": "border-box",
        "display": "flex",
        "alignItems": "center",
        "justifyContent": "center",
        "borderRadius": "3px",
        "border": "1px solid var(--neutralQuaternaryAlt)",
        "backgroundColor": "var(--neutralLighterAltOpacity)",
        "color": "var(--neutralSecondary)",
        "fontFamily": "inherit",
        "fontSize": "12px",
        "fontWeight": 600,
        "lineHeight": 1,
        "cursor": "pointer",
        "outlineStyle": "none",
        "transition": "background-color 0.1s, color 0.1s, border-color 0.1s",
        ":hover": {
            backgroundColor: "var(--neutralLight)",
            color: "var(--neutralPrimary)",
        },
        ":active": {
            backgroundColor: "var(--neutralQuaternaryAlt)",
        },
        ":focus-visible": {
            border: "1px solid var(--primary)",
        },
        "@media (prefers-reduced-motion: reduce)": {
            transition: "none",
        },
    },
    // The card is showing the summary: the button reads as a pressed toggle.
    active: {
        "border": "1px solid var(--primary)",
        "backgroundColor": "var(--primary)",
        "color": "var(--whiteConstant)",
        ":hover": {
            backgroundColor: "var(--primary)",
            color: "var(--whiteConstant)",
        },
    },
    // The painted chip is 22px, but the card it covers opens the article, so an
    // aim that lands three pixels off has to stay the chip's. The halo grows
    // only into the card's own padding and stops short of the translate chip,
    // which keeps the gap between the two from stealing either of them.
    hitArea: {
        "&::before": {
            "content": '""',
            "position": "absolute",
            "top": "-3px",
            "bottom": "-4px",
            "left": "-4px",
            "right": "-2px",
        },
    },
    // A failed request flashes red, then the next click simply retries.
    failed: {
        "border": "1px solid #c42b1c",
        "backgroundColor": "#c42b1c",
        "color": "var(--whiteConstant)",
        ":hover": {
            backgroundColor: "#c42b1c",
            color: "var(--whiteConstant)",
        },
    },
    busy: {
        cursor: "progress",
    },
})

const SummaryButton: React.FunctionComponent<{
    summary: CardSummaryState
    glyph: string
}> = ({ summary, glyph }) => {
    const classes = useStyles()
    const ref = useRef<HTMLButtonElement>(null)
    const mounted = useRef(false)
    // The press already did the work, so the click that follows is noise for
    // this gesture and must not toggle a second time.
    const lastPress = useRef(0)

    // A 22px chip has no room for a transition that reads, so the press gets a
    // short scale pop instead of a colour fade. It also fires when the card
    // collapses, which is what makes the toggle feel like one switch.
    useEffect(() => {
        if (!mounted.current) {
            mounted.current = true
            return
        }
        const el = ref.current
        if (!el) return
        const reduced = window.matchMedia?.(
            "(prefers-reduced-motion: reduce)"
        )?.matches
        if (reduced) return
        const animation = el.animate(
            [
                { transform: "scale(0.84)" },
                { transform: "scale(1.06)", offset: 0.62 },
                { transform: "scale(1)" },
            ],
            { duration: 260, easing: MP_EO }
        )
        return () => animation.cancel()
    }, [summary.open])

    return (
        <button
            ref={ref}
            type="button"
            title={summary.hint}
            aria-label={summary.hint}
            aria-pressed={summary.open}
            className={mergeClasses(
                classes.button,
                classes.hitArea,
                summary.open && classes.active,
                summary.failed && classes.failed,
                summary.loading && classes.busy
            )}
            onPointerDown={event => {
                if (event.button !== 0) return
                // Press, not click. The card underneath opens the article, and
                // the browser hands a click to the card whenever the pointer
                // drifts off the chip between press and release — with a 22px
                // target that is most shaky clicks. Acting here means the
                // gesture has already done its job by then, and the flag keeps
                // the stray click from opening the article.
                noteChipPress()
                lastPress.current = performance.now()
                summary.toggle()
            }}
            onClick={event => {
                // Keep the click away from the card: it would open the article,
                // mark it read and steal the selection.
                event.preventDefault()
                event.stopPropagation()
                clearChipPress()
                // Pointer presses were handled on the press; what reaches here
                // is keyboard activation (Enter / Space).
                if (performance.now() - lastPress.current < 400) return
                summary.toggle()
            }}
            onMouseUp={event => {
                if (event.button === 2) return
                event.preventDefault()
                event.stopPropagation()
            }}
            onDoubleClick={event => {
                event.preventDefault()
                event.stopPropagation()
            }}>
            {summary.loading ? (
                <MPSpinner size={12} label={intl.get("cardSummary.loading")} />
            ) : summary.failed ? (
                "!"
            ) : (
                glyph
            )}
        </button>
    )
}

export default SummaryButton
