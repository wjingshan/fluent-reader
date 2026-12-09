import * as React from "react"
import { createMotionComponent, motionTokens } from "@fluentui/react-components"

const {
    durationFaster,
    durationGentle,
    curveDecelerateMid,
    curveDecelerateMin,
} = motionTokens

/**
 * Entrance motion for the subscription manager, built on
 * `@fluentui/react-motion` so the timing and curves come from the Fluent
 * motion tokens and `prefers-reduced-motion` is handled by the library.
 *
 * `ManagerSurface` carries the whole panel: it lifts from 55% opacity to full
 * in ~100ms so the screen is legible almost immediately, and keeps rising the
 * last 34px on a slower curve, so the reader view is replaced by something
 * that settles into place instead of cutting. Each `ManagerBand` adds a few
 * pixels of its own travel with a small stagger — header first, toolbar, body
 * last — which reads as parallax depth rather than a second animation.
 *
 * `fill: "backwards"` matters twice: it holds the first keyframe during the
 * delay (the library default `forwards` would let a delayed band sit at full
 * opacity), and it releases the style once the motion ends, so no element is
 * left with a `transform` — a lingering transform would make the panel the
 * containing block for any `position: fixed` descendant.
 */
export const ManagerSurface = createMotionComponent([
    {
        keyframes: [{ opacity: 0.55 }, { opacity: 1 }],
        duration: durationFaster,
        easing: curveDecelerateMid,
        fill: "backwards",
    },
    {
        keyframes: [
            { transform: "translateY(34px)" },
            { transform: "translateY(0px)" },
        ],
        duration: durationGentle,
        easing: curveDecelerateMin,
        fill: "backwards",
    },
])

export const ManagerBand = createMotionComponent<{
    delay: number
    distance: number
}>(({ delay, distance }) => ({
    keyframes: [
        { transform: `translateY(${distance}px)` },
        { transform: "translateY(0px)" },
    ],
    duration: durationGentle,
    delay,
    easing: curveDecelerateMin,
    fill: "backwards",
}))
