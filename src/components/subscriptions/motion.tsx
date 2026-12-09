import * as React from "react"

// The manager's opening motion now comes from the motion-prompt library:
// #050 Drawer (see `motion-prompt` #050 and `root` in ./styles.ts). The old
// hand-built Fluent-token version (surface fade + three staggered bands) is
// gone, so this file keeps the two names the manager imports as pass-throughs.
//
// Motion Prompt #050 · MIT License (c) 2026 Shohei Ohtaki
// https://showheyohtaki.github.io/motion-prompt/#050
export const ManagerSurface: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => <>{children}</>

// #050 is one panel move; the element has no per-band stagger, so the delay and
// distance props stay in the call sites but do nothing.
export const ManagerBand: React.FC<{
    delay?: number
    distance?: number
    children: React.ReactNode
}> = ({ children }) => <>{children}</>
