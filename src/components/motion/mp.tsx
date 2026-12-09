// Motion Prompt · pack "ui" · MIT License (c) 2026 Shohei Ohtaki
// https://showheyohtaki.github.io/motion-prompt/
//
// Elements ported in this file (see references/porting.md §3 "Moving the
// numbers to CSS"): only the durations, easing curves, distances and scale
// from the library are carried over, and the move is rebuilt with this app's
// own components and CSS.
//   #054 Tooltip        https://showheyohtaki.github.io/motion-prompt/#054
//   #057 Tabs           https://showheyohtaki.github.io/motion-prompt/#057
//   #070 Spinner        https://showheyohtaki.github.io/motion-prompt/#070
//   #071 Badge          https://showheyohtaki.github.io/motion-prompt/#071
//   #072 Empty state    https://showheyohtaki.github.io/motion-prompt/#072
//
// Palette mapping: the ui kit's C.blue (#1f5ae8) and C.lb (#eef3fe) are the
// app's brand tokens, C.dark (#26282c) is the inverted neutral used by the
// toast, C.line/C.line2 are the neutral stroke tokens.
import * as React from "react"
import { makeStyles, mergeClasses } from "@griffel/react"
import { tokens } from "@fluentui/react-components"

// eo() and eio() from the ui kit as CSS curves: easeOutCubic and
// easeInOutCubic. Every element below reads its timing from here.
export const MP_EO = "cubic-bezier(0.215, 0.61, 0.355, 1)"
export const MP_EIO = "cubic-bezier(0.645, 0.045, 0.355, 1)"
export const MP_LINEAR = "linear"

const REDUCED = { animationDuration: "1ms", transitionDuration: "1ms" }

/* ---------- #070 Spinner ---------- */
// Pale ring r 26 with a blue 243° arc on top, turning 468°/s (1.3 turns a
// second). Scaled down to the size the app asks for; the ratios stay.
const useSpinnerStyles = makeStyles({
    spin: {
        "animationName": {
            from: { transform: "rotate(0deg)" },
            to: { transform: "rotate(360deg)" },
        },
        // 360° / 468° per second = 0.7692 s per turn
        "animationDuration": "0.769s",
        "animationIterationCount": "infinite",
        "animationTimingFunction": MP_LINEAR,
        "@media (prefers-reduced-motion: reduce)": {
            animationDuration: "2.4s",
        },
    },
})

export const MPSpinner: React.FC<{
    size?: number
    label?: string
}> = ({ size = 20, label }) => {
    const c = useSpinnerStyles()
    const r = (26 / 58) * size
    const width = (6 / 58) * size
    const circumference = 2 * Math.PI * r
    const mid = size / 2
    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="progressbar"
            aria-label={label}>
            <circle
                cx={mid}
                cy={mid}
                r={r}
                fill="none"
                stroke={tokens.colorNeutralStroke2}
                strokeWidth={width}
            />
            <g
                className={c.spin}
                style={{ transformOrigin: `${mid}px ${mid}px` }}>
                <circle
                    cx={mid}
                    cy={mid}
                    r={r}
                    fill="none"
                    stroke={tokens.colorBrandBackground}
                    strokeWidth={width}
                    strokeLinecap="round"
                    // 243° = 1.35π of the ring
                    strokeDasharray={`${circumference * 0.675} ${circumference}`}
                    transform={`rotate(-90 ${mid} ${mid})`}
                />
            </g>
        </svg>
    )
}

/* ---------- #072 Empty state ---------- */
// The empty state fades in while rising 8 px over 0.35 s (linear), led by a
// blue line drawing of an inbox tray. The tray is 52×38 on the element's card;
// the proportions are kept and the lines are drawn with the brand colour.
const useEmptyStyles = makeStyles({
    root: {
        "display": "flex",
        "flexDirection": "column",
        "alignItems": "center",
        "justifyContent": "center",
        "gap": "10px",
        "height": "100%",
        "color": tokens.colorNeutralForeground2,
        "userSelect": "none",
        "animationName": {
            from: { opacity: 0, transform: "translateY(8px)" },
            to: { opacity: 1, transform: "translateY(0)" },
        },
        "animationDuration": "0.35s",
        "animationTimingFunction": MP_LINEAR,
        "animationFillMode": "backwards",
        "@media (prefers-reduced-motion: reduce)": REDUCED,
    },
    tray: {
        width: "52px",
        height: "38px",
    },
    text: {
        fontSize: tokens.fontSizeBase300,
        fontWeight: tokens.fontWeightSemibold,
    },
    hint: {
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground3,
        textAlign: "center",
        maxWidth: "280px",
    },
})

export const MPEmpty: React.FC<{
    text: string
    hint?: string
    action?: React.ReactNode
    className?: string
}> = ({ text, hint, action, className }) => {
    const c = useEmptyStyles()
    return (
        <div className={mergeClasses(c.root, className)}>
            <svg className={c.tray} viewBox="0 0 52 38" aria-hidden="true">
                <g
                    fill="none"
                    stroke={tokens.colorBrandStroke1}
                    strokeWidth="2.6"
                    strokeLinejoin="round">
                    <path d="M0 18 L8 0 L44 0 L52 18 L52 38 L0 38 Z" />
                    <path d="M0 18 L17 18 L20 25 L32 25 L35 18 L52 18" />
                </g>
            </svg>
            <span className={c.text}>{text}</span>
            {hint && <span className={c.hint}>{hint}</span>}
            {action}
        </div>
    )
}

/* ---------- #071 Badge ---------- */
// A count that arrives pops its scale from 1.3 back to 1 over 0.3 s and sends
// out a ripple ring (r 12 → 28, opacity 0.5 → 0) over 0.5 s.
const useCountStyles = makeStyles({
    wrap: {
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
    },
    pop: {
        "display": "inline-block",
        "animationName": {
            from: { transform: "scale(1.3)" },
            to: { transform: "scale(1)" },
        },
        "animationDuration": "0.3s",
        "animationTimingFunction": MP_EO,
        "@media (prefers-reduced-motion: reduce)": REDUCED,
    },
    ripple: {
        "position": "absolute",
        "left": "50%",
        "top": "50%",
        "width": "12px",
        "height": "12px",
        "marginLeft": "-6px",
        "marginTop": "-6px",
        "borderRadius": "50%",
        "border": `2.5px solid ${tokens.colorBrandStroke1}`,
        "pointerEvents": "none",
        // The ring must be gone once it has played: without `forwards` the
        // element snaps back to the base style and stays as a stray circle
        // around the number.
        "opacity": 0,
        "animationName": {
            from: { transform: "scale(1)", opacity: 0.5 },
            to: { transform: "scale(2.33)", opacity: 0 },
        },
        // r 12 → 28 = ×2.33, over 0.5 s
        "animationDuration": "0.5s",
        "animationTimingFunction": MP_LINEAR,
        "animationFillMode": "forwards",
        "@media (prefers-reduced-motion: reduce)": { display: "none" },
    },
})

export const MPCount: React.FC<{ value: number; className?: string }> = ({
    value,
    className,
}) => {
    const c = useCountStyles()
    const previous = React.useRef(value)
    const [pulse, setPulse] = React.useState(0)

    React.useEffect(() => {
        // Only an arrival (the count going up) is announced.
        if (value > previous.current) setPulse(p => p + 1)
        previous.current = value
    }, [value])

    return (
        <span className={mergeClasses(c.wrap, className)}>
            <span key={pulse} className={pulse ? c.pop : undefined}>
                {value >= 1000 ? "999+" : String(value)}
            </span>
            {pulse > 0 && <span key={`r${pulse}`} className={c.ripple} />}
        </span>
    )
}

/* ---------- #054 Tooltip ---------- */
// Hovering shows a dark bubble 0.1 s later: 0→1 over 0.2 s with easeOutCubic
// while rising 6 px into place; leaving fades it out linearly over 0.2 s.
// The bubble sits above the target on the element's card; in this app's top
// bar it has to hang below the button instead (see the `side` prop).
const useTooltipStyles = makeStyles({
    host: {
        position: "relative",
        display: "inline-flex",
    },
    bubble: {
        "position": "absolute",
        "left": "50%",
        "zIndex": 20,
        "padding": "5px 9px",
        "borderRadius": "8px",
        "backgroundColor": tokens.colorNeutralBackgroundInverted,
        "color": tokens.colorNeutralForegroundInverted,
        "fontSize": tokens.fontSizeBase200,
        "fontWeight": tokens.fontWeightSemibold,
        "whiteSpace": "nowrap",
        "pointerEvents": "none",
        "opacity": 0,
        "transitionProperty": "opacity, transform",
        "transitionDuration": "0.2s",
        "transitionTimingFunction": MP_LINEAR,
    },
    bubbleTop: {
        "bottom": "calc(100% + 8px)",
        "transform": "translate(-50%, 6px)",
    },
    bubbleBottom: {
        "top": "calc(100% + 8px)",
        "transform": "translate(-50%, -6px)",
    },
    shown: {
        "opacity": 1,
        "transform": "translate(-50%, 0)",
        "transitionTimingFunction": MP_EO,
    },
    arrowTop: {
        position: "absolute",
        left: "50%",
        top: "100%",
        marginLeft: "-5px",
        width: 0,
        height: 0,
        borderLeft: "5px solid transparent",
        borderRight: "5px solid transparent",
        borderTop: `5px solid ${tokens.colorNeutralBackgroundInverted}`,
    },
    arrowBottom: {
        position: "absolute",
        left: "50%",
        bottom: "100%",
        marginLeft: "-5px",
        width: 0,
        height: 0,
        borderLeft: "5px solid transparent",
        borderRight: "5px solid transparent",
        borderBottom: `5px solid ${tokens.colorNeutralBackgroundInverted}`,
    },
})

export const MPTooltip: React.FC<{
    text: string
    side?: "top" | "bottom"
    children: React.ReactNode
}> = ({ text, side = "top", children }) => {
    const c = useTooltipStyles()
    const [shown, setShown] = React.useState(false)
    const timer = React.useRef<number>(null)

    const enter = () => {
        window.clearTimeout(timer.current)
        // the cursor reaches the "?" at 1.05 s and the bubble starts at 1.15 s
        timer.current = window.setTimeout(() => setShown(true), 100)
    }
    const leave = () => {
        window.clearTimeout(timer.current)
        setShown(false)
    }
    React.useEffect(() => () => window.clearTimeout(timer.current), [])

    return (
        <span
            className={c.host}
            onMouseEnter={enter}
            onMouseLeave={leave}
            onMouseDown={leave}>
            {children}
            <span
                role="tooltip"
                className={mergeClasses(
                    c.bubble,
                    side === "top" ? c.bubbleTop : c.bubbleBottom,
                    shown && c.shown
                )}>
                {text}
                <span
                    className={side === "top" ? c.arrowTop : c.arrowBottom}
                />
            </span>
        </span>
    )
}

/* ---------- #057 Tabs ---------- */
// The panel that comes in after a tab switch: fades in over 0.2 s while rising
// 8 px. (The element also slides its underline over 0.25 s; Fluent's Pivot
// owns that ink bar, so only the content half is ported here.)
const usePanelStyles = makeStyles({
    root: {
        "@media (prefers-reduced-motion: reduce)": REDUCED,
    },
})

// Fluent's Pivot keeps every panel mounted, so a CSS animation would only run
// once on mount. The entrance is replayed with the Web Animations API whenever
// the panel becomes the active one; the children keep their state.
export const MPTabPanel: React.FC<{
    active?: boolean
    children: React.ReactNode
    className?: string
}> = ({ active, children, className }) => {
    const c = usePanelStyles()
    const ref = React.useRef<HTMLDivElement>(null)

    React.useEffect(() => {
        const el = ref.current
        if (!el || !active) return
        const reduced = window.matchMedia?.(
            "(prefers-reduced-motion: reduce)"
        )?.matches
        const animation = el.animate(
            [
                { opacity: 0, transform: "translateY(8px)" },
                { opacity: 1, transform: "translateY(0)" },
            ],
            {
                duration: reduced ? 1 : 200,
                easing: "linear",
                fill: "backwards",
            }
        )
        return () => animation.cancel()
    }, [active])

    return (
        <div ref={ref} className={mergeClasses(c.root, className)}>
            {children}
        </div>
    )
}
