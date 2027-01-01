import * as React from "react"
import { useState, useEffect, useCallback, useRef } from "react"
import intl from "react-intl-universal"
import { Icon } from "@fluentui/react/lib/Icon"
import { IObjectWithKey } from "@fluentui/react"
import { useAppDispatch, useAppSelector } from "../scripts/reducer"
import { fetchItems, markAllRead } from "../scripts/models/item"
import {
    makeStyles,
    mergeClasses,
    ProgressBar,
} from "@fluentui/react-components"
import {
    toggleMenu,
    toggleLogMenu,
    toggleSettings,
    openManager,
    openViewMenu,
    openMarkAllMenu,
    resetGroupExpansion,
} from "../scripts/models/app"
import { toggleSearch, switchFilter } from "../scripts/models/page"
import { FilterType } from "../scripts/models/feed"
import { WindowStateListenerType } from "../schema-types"
import { FlatButton } from "./utils/FlatButton"
import { FlatButtonGroup } from "./utils/FlatButtonGroup"
import { FlatButtonSeparator } from "./utils/FlatButtonSeparator"
import { useIsWideScreen } from "./utils/hooks/useIsWideScreen"
import { useArticleOverlayOpen } from "./utils/hooks/useArticleOverlayOpen"
import { MP_EO, MP_LINEAR } from "./motion/mp"
import {
    AppWindowFocusChangeEvent,
    useIsBlurred,
} from "./utils/hooks/useIsBlurred"

const useClasses = makeStyles({
    nav: {
        display: "flex",
    },
    navContent: {
        flexGrow: 1,
        minWidth: 0,
    },
    windowControls: {
        flexShrink: 0,
    },
    progress: {
        position: "fixed",
        top: 0,
        left: 0,
        zIndex: 10,
        width: "100%",
        overflow: "hidden",
        background: "none",
    },
    navBlurred: {
        "--black": "var(--neutralSecondaryAlt)",
    },
    navContentBlurred: {
        position: "relative",
        zIndex: 1,
        filter: "var(--blur)",
    },
    navBtn: {
        height: "var(--navHeight)",
        lineHeight: "var(--navHeight)",
        zIndex: 1,
        position: "relative",
    },
    navBtnSystem: {
        position: "relative",
        zIndex: 10,
    },
    navBtnSystemItemOn: {
        color: "var(--whiteConstant)",
    },
    navBtnMinimize: {
        fontSize: "12px",
    },
    navGroupFirst: {
        marginLeft: "72px",
    },
    navGroupRight: {
        float: "right",
    },
    // 图标和动画层叠在同一格里（grid 单格重叠），这样不用绝对定位也能让
    // 动画层正好落在字形墨迹上，且描边加粗/溢出不会撑开按钮排版。
    markAllIcon: {
        display: "inline-grid",
        gridTemplateAreas: '"cell"',
        placeItems: "center",
        width: "14px",
        height: "14px",
        lineHeight: 1,
    },
    markAllGlyph: {
        gridArea: "cell",
        lineHeight: 1,
    },
    // 字形墨迹框在 14px 图标盒里的实测位置：左 0、上 0.594、13.142×12.556。
    markAllSvg: {
        gridArea: "cell",
        alignSelf: "start",
        justifySelf: "start",
        marginTop: "0.594px",
        width: "13.142px",
        height: "12.556px",
        overflow: "visible",
        pointerEvents: "none",
    },
    markAllGlyphOff: {
        visibility: "hidden",
    },
    // Both states of the view button are the same eye: an arc plus a pupil that
    // is a hollow ring for "all articles" and a filled disc for "unread". The
    // icon font this build ships has no filled-pupil variant (nor any solid
    // circle), so the eye is drawn inline from the font's own outline instead of
    // typed as a glyph. 14px keeps it exactly the size the glyph rendered at.
    viewIcon: {
        "display": "block",
        "position": "absolute",
        "top": "50%",
        "left": "50%",
        "width": "14px",
        "height": "14px",
        "marginTop": "-7px",
        "marginLeft": "-7px",
    },
})

// Outlines of the View glyph (E890) lifted from fabric-icons-a13498cf.woff: the
// arc, and the pupil ring (outer + inner circle). The filled variant reuses the
// arc and swaps the ring for a disc of the same outer radius (384 at 1024,896).
const VIEW_ARC =
    "M1024 256Q1167 256 1308 291.5Q1449 327 1574 396Q1699 465 1800.5 566.5Q1902 668 1966 800Q2006 883 2027 971.5Q2048 1060 2048 1152H1920Q1920 1034 1884 931Q1848 828 1784.5 743Q1721 658 1635 591Q1549 524 1449.5 478Q1350 432 1241 408Q1132 384 1024 384Q916 384 807 408Q698 432 598.5 478Q499 524 413 591Q327 658 263.5 743Q200 828 164 931Q128 1034 128 1152H0Q0 1060 21 971.5Q42 883 82 800Q146 668 247.5 566.5Q349 465 474 396Q599 327 740 291.5Q881 256 1024 256Z"
const VIEW_RING =
    "M1024 768Q1103 768 1173 798Q1243 828 1295.5 880.5Q1348 933 1378 1003Q1408 1073 1408 1152Q1408 1232 1378 1301.5Q1348 1371 1295.5 1423.5Q1243 1476 1173 1506Q1103 1536 1024 1536Q944 1536 874.5 1506Q805 1476 752.5 1423.5Q700 1371 670 1301.5Q640 1232 640 1152Q640 1073 670 1003Q700 933 752.5 880.5Q805 828 874.5 798Q944 768 1024 768ZM1024 1408Q1077 1408 1123.5 1388Q1170 1368 1205 1333Q1240 1298 1260 1251.5Q1280 1205 1280 1152Q1280 1099 1260 1052.5Q1240 1006 1205 971Q1170 936 1123.5 916Q1077 896 1024 896Q971 896 924.5 916Q878 936 843 971Q808 1006 788 1052.5Q768 1099 768 1152Q768 1205 788 1251.5Q808 1298 843 1333Q878 1368 924.5 1388Q971 1408 1024 1408Z"

// The InboxCheck glyph (EF64, fabric-icons-7) redrawn as strokes: the tray is a
// U plus a top edge with a dip, plus the two flaps rising from the top corners,
// and the tick above them. Units are the font's own (2048 em, ink 1922x1837),
// y already flipped for SVG; stroke weight is the glyph's 128.
const MARK_U = "M64 1261 L64 1773 L1856 1773 L1856 1261"
const MARK_TOP =
    "M64 1261 L512 1261 L640 1517 L1280 1517 L1408 1261 L1856 1261"
const MARK_FLAP_L = "M64 1261 L288 530"
const MARK_FLAP_R = "M1856 1261 L1567 338"
const MARK_TICK = "M512 301 L832 621 L1408 45"
const MARK_STROKE = 128
// easeInOutCubic, the easing #004 is drawn with.
const MARK_EIO = "cubic-bezier(0.645, 0.045, 0.355, 1)"

const Nav: React.FC = () => {
    const classes = useClasses()
    const dispatch = useAppDispatch()
    const state = useAppSelector(state => state.app)
    const articleOverlayOpen = useArticleOverlayOpen()
    const [maximized, setMaximized] = useState(globalThis.utils.isMaximized())
    const isWideScreen = useIsWideScreen()
    const isBlurred = useIsBlurred()
    const [isFullscreen, setIsFullscreen] = useState(() =>
        globalThis.utils.isFullscreen()
    )
    // Mirror of the main process state; the renderer never owns this flag.
    const [alwaysOnTop, setAlwaysOnTopState] = useState(() =>
        globalThis.utils.isAlwaysOnTop()
    )
    const isDarwin = globalThis.utils.platform === "darwin"

    const setBodyFullscreenState = useCallback((fullscreen: boolean) => {
        if (fullscreen) document.body.classList.remove("not-fullscreen")
        else document.body.classList.add("not-fullscreen")
    }, [])

    const windowStateListener = useCallback(
        (type: WindowStateListenerType, windowState: boolean) => {
            switch (type) {
                case WindowStateListenerType.Maximized:
                    setMaximized(windowState)
                    break
                case WindowStateListenerType.Fullscreen:
                    setIsFullscreen(windowState)
                    setBodyFullscreenState(windowState)
                    break
                case WindowStateListenerType.Focused:
                    globalThis.dispatchEvent(
                        new CustomEvent<AppWindowFocusChangeEvent["detail"]>(
                            "app-window-focus-change",
                            { detail: { focused: windowState } }
                        )
                    )
                    break
                case WindowStateListenerType.AlwaysOnTop:
                    setAlwaysOnTopState(windowState)
                    break
            }
        },
        [setBodyFullscreenState]
    )

    const canFetch = useCallback(
        () =>
            state.sourceInit &&
            state.feedInit &&
            !state.syncing &&
            !state.fetchingItems,
        [state.sourceInit, state.feedInit, state.syncing, state.fetchingItems]
    )

    const fetch = useCallback(() => {
        if (canFetch()) {
            // A manual refresh rebuilds the list, so fold whatever picture group
            // the reader had expanded instead of leaving it spread out.
            dispatch(resetGroupExpansion())
            dispatch(fetchItems())
        }
    }, [canFetch, dispatch])

    const menu = useCallback(() => dispatch(toggleMenu()), [dispatch])
    const logs = useCallback(() => dispatch(toggleLogMenu()), [dispatch])
    const search = useCallback(() => dispatch(toggleSearch()), [dispatch])
    const settings = useCallback(() => dispatch(toggleSettings()), [dispatch])
    const markAll = useCallback(() => dispatch(openMarkAllMenu()), [dispatch])
    // 非 0 时挂上描边动画层；动画放完自己归零，回到字体字形。
    const [markStamp, setMarkStamp] = useState(0)
    const markSvg = useRef<SVGSVGElement | null>(null)
    const markAllDirect = useCallback(() => {
        dispatch(markAllRead())
        setMarkStamp(stamp => stamp + 1)
    }, [dispatch])
    // The click is played on a stroke copy of the icon: Motion Prompt #004 Line
    // draw — the strokes write themselves in, hold, then wipe away from their
    // starting end. Both the stroke copy and this timeline exist only while the
    // click is running; the font glyph comes back afterwards.
    useEffect(() => {
        if (!markStamp) return
        const svg = markSvg.current
        if (!svg) return
        const group = svg.querySelector("[data-layer='stroke']")
        if (!group) return
        const paths = Array.from(group.querySelectorAll("path"))
        if (paths.length < 5) return
        const [tray, top, flapL, flapR, tick] = paths as SVGPathElement[]
        const anims: Animation[] = []
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
        let total: number
        if (reduced) {
            total = 0
        } else {
            const draw = { easing: MARK_EIO, fill: "forwards" as const }
            const write = (p: SVGPathElement, at: number) =>
                anims.push(
                    p.animate(
                        [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }],
                        { duration: 260, delay: at, ...draw }
                    )
                )
            const wipe = (p: SVGPathElement, at: number) =>
                anims.push(
                    p.animate(
                        [{ strokeDashoffset: 0 }, { strokeDashoffset: -100 }],
                        { duration: 260, delay: at, ...draw }
                    )
                )
            // tray U, then the top edge, then the flaps, then the tick lands last.
            write(tray, 0)
            write(top, 100)
            write(flapL, 180)
            write(flapR, 180)
            write(tick, 300)
            // hold, then erase from the starting end in the same order.
            wipe(tick, 720)
            wipe(flapL, 800)
            wipe(flapR, 800)
            wipe(top, 860)
            wipe(tray, 920)
            total = 1200
        }
        const clear = window.setTimeout(() => setMarkStamp(0), total)
        return () => {
            window.clearTimeout(clear)
            anims.forEach(a => a.cancel())
        }
    }, [markStamp])
    const pin = useCallback(() => {
        // The returned value is read back from the window itself.
        globalThis.utils.toggleAlwaysOnTop().then(setAlwaysOnTopState)
    }, [])
    const views = useCallback(() => {
        dispatch(openViewMenu())
    }, [dispatch])
    // The view button doubles as the unread switch: its left click flips the
    // article filter between "all articles" and "unread only", and the icon
    // says which of the two is on (eye = everything, dot = unread).
    const filter = useAppSelector(s => s.page.filter)
    const unreadOnly =
        (filter.type & ~FilterType.Toggles) === FilterType.UnreadOnly
    const toggleUnread = useCallback(() => {
        dispatch(
            switchFilter(unreadOnly ? FilterType.Default : FilterType.UnreadOnly)
        )
    }, [unreadOnly, dispatch])
    const allTitle = intl.get("allArticles")
    const unreadOnlyTitle = intl.get("context.unreadOnly")

    const navShortcutsHandler = useCallback(
        (e: KeyboardEvent | IObjectWithKey) => {
            if (!state.settings.display) {
                switch (e.key) {
                    case "F1":
                        menu()
                        break
                    case "F2":
                        search()
                        break
                    case "F5":
                        fetch()
                        break
                    case "F6":
                        markAllDirect()
                        break
                    case "F7":
                        if (!articleOverlayOpen) logs()
                        break
                    case "F8":
                        if (!articleOverlayOpen) views()
                        break
                    case "F9":
                        if (!articleOverlayOpen) settings()
                        break
                }
            }
        },
        [
            state.settings.display,
            articleOverlayOpen,
            menu,
            search,
            fetch,
            markAllDirect,
            logs,
            views,
            settings,
        ]
    )

    useEffect(() => {
        setBodyFullscreenState(globalThis.utils.isFullscreen())
        globalThis.utils.addWindowStateListener(windowStateListener)

        return () => {
            // Cleanup will be handled by the event listener removal effect
        }
    }, [setBodyFullscreenState, windowStateListener])

    useEffect(() => {
        document.addEventListener("keydown", navShortcutsHandler)
        if (globalThis.utils.platform === "darwin")
            globalThis.utils.addTouchBarEventsListener(navShortcutsHandler)

        return () => {
            document.removeEventListener("keydown", navShortcutsHandler)
        }
    }, [navShortcutsHandler])

    const minimize = () => {
        globalThis.utils.minimizeWindow()
    }

    const maximize = () => {
        globalThis.utils.maximizeWindow()
        setMaximized(!maximized)
    }

    const close = () => {
        globalThis.utils.closeWindow()
    }

    const isFetching = !canFetch()

    const getProgress = () => {
        return state.fetchingTotal > 0
            ? state.fetchingProgress / state.fetchingTotal
            : undefined
    }

    const isNonNavButtonShown = !state.settings.display
    const menuOn = state.menu
    const systemItemOnClass = articleOverlayOpen
        ? classes.navBtnSystemItemOn
        : undefined
    const firstGroupClass = mergeClasses(
        isDarwin && !isFullscreen ? classes.navGroupFirst : undefined
    )

    return (
        <nav
            className={mergeClasses(
                classes.nav,
                state.settings.display && "hide-btns",
                state.menu && "menu-on",
                articleOverlayOpen && "item-on",
                isBlurred && classes.navBlurred
            )}>
            <div
                className={mergeClasses(
                    classes.navContent,
                    articleOverlayOpen && classes.navContentBlurred
                )}>
                {(!isWideScreen || !menuOn) && isNonNavButtonShown && (
                    <FlatButtonGroup styleClass={firstGroupClass}>
                        <FlatButton
                            styleClass={classes.navBtn}
                            title={intl.get("nav.menu")}
                            onClick={menu}>
                            <Icon
                                iconName={
                                    isDarwin ? "SidePanel" : "GlobalNavButton"
                                }
                            />
                        </FlatButton>
                    </FlatButtonGroup>
                )}
                <span className="title">{state.title}</span>
                <FlatButtonGroup styleClass={classes.navGroupRight}>
                    {isNonNavButtonShown && (
                        <>
                            <FlatButton
                                styleClass={classes.navBtn}
                                id="pin-toggle"
                                onClick={pin}
                                title={
                                    alwaysOnTop
                                        ? intl.get("nav.unpin")
                                        : intl.get("nav.pin")
                                }>
                                <Icon
                                    iconName={
                                        alwaysOnTop ? "PinnedFill" : "Pin"
                                    }
                                    style={
                                        alwaysOnTop
                                            ? { color: "var(--primary)" }
                                            : undefined
                                    }
                                />
                            </FlatButton>
                            <FlatButton
                                styleClass={classes.navBtn}
                                fetching={isFetching}
                                disabled={isFetching}
                                onClick={fetch}
                                title={intl.get("nav.refresh")}>
                                <Icon iconName="Refresh" />
                            </FlatButton>
                            <FlatButton
                                styleClass={classes.navBtn}
                                id="mark-all-toggle"
                                onClick={markAllDirect}
                                onContextMenu={e => {
                                    // left click acts immediately; right click
                                    // opens the dated variants and undo
                                    e.preventDefault()
                                    markAll()
                                }}
                                title={intl.get("nav.markAllRead")}
                                onMouseDown={e => {
                                    if (
                                        state.contextMenu.event ===
                                        "#mark-all-toggle"
                                    )
                                        e.stopPropagation()
                                }}>
                                <span className={classes.markAllIcon}>
                                    <span
                                        className={
                                            markStamp
                                                ? classes.markAllGlyphOff
                                                : classes.markAllGlyph
                                        }>
                                        <Icon iconName="InboxCheck" />
                                    </span>
                                    {markStamp > 0 && (
                                        <svg
                                            key={markStamp}
                                            ref={markSvg}
                                            className={classes.markAllSvg}
                                            viewBox="0 0 1922 1837"
                                            aria-hidden="true">
                                            <g data-layer="stroke">
                                                {[
                                                    MARK_U,
                                                    MARK_TOP,
                                                    MARK_FLAP_L,
                                                    MARK_FLAP_R,
                                                    MARK_TICK,
                                                ].map((d, i) => (
                                                    <path
                                                        key={i}
                                                        d={d}
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth={MARK_STROKE}
                                                        strokeLinecap="butt"
                                                        strokeLinejoin="miter"
                                                        pathLength={100}
                                                        strokeDasharray="100 100"
                                                        // hidden until its own
                                                        // step of the timeline
                                                        // starts drawing it
                                                        strokeDashoffset={100}
                                                    />
                                                ))}
                                            </g>
                                        </svg>
                                    )}
                                </span>
                            </FlatButton>
                            <FlatButton
                                styleClass={classes.navBtn}
                                id="log-toggle"
                                title={intl.get("nav.notifications")}
                                onClick={logs}>
                                {state.logMenu.notify ? (
                                    <Icon iconName="RingerSolid" />
                                ) : (
                                    <Icon iconName="Ringer" />
                                )}
                            </FlatButton>
                            <FlatButton
                                styleClass={classes.navBtn}
                                id="view-toggle"
                                title={unreadOnly ? unreadOnlyTitle : allTitle}
                                onClick={toggleUnread}
                                onContextMenu={e => {
                                    // Left click flips the article filter; the
                                    // full view/filter menu lives on right
                                    // click, the same split the mark-all
                                    // button uses.
                                    e.preventDefault()
                                    dispatch(openViewMenu())
                                }}
                                onMouseDown={e => {
                                    if (
                                        state.contextMenu.event ===
                                        "#view-toggle"
                                    )
                                        e.stopPropagation()
                                }}>
                                <svg
                                    className={classes.viewIcon}
                                    viewBox="0 0 2048 2048"
                                    aria-hidden="true">
                                    <path d={VIEW_ARC} fill="currentColor" />
                                    {unreadOnly ? (
                                        <circle
                                            cx="1024"
                                            cy="1152"
                                            r="384"
                                            fill="currentColor"
                                        />
                                    ) : (
                                        <path d={VIEW_RING} fill="currentColor" />
                                    )}
                                </svg>
                            </FlatButton>
                            <FlatButton
                                styleClass={classes.navBtn}
                                title={intl.get("subs.title")}
                                onClick={() => dispatch(openManager())}>
                                <Icon iconName="List" />
                            </FlatButton>
                            <FlatButton
                                styleClass={classes.navBtn}
                                title={intl.get("nav.settings")}
                                onClick={settings}>
                                <Icon iconName="Settings" />
                            </FlatButton>
                        </>
                    )}
                    {!isDarwin && <FlatButtonSeparator />}
                </FlatButtonGroup>
            </div>
            {/* Window controls must remain sharp and above the article overlay. */}
            {!isDarwin && (
                <FlatButtonGroup styleClass={classes.windowControls}>
                    <FlatButton
                        variant="system"
                        styleClass={mergeClasses(
                            classes.navBtn,
                            classes.navBtnSystem,
                            classes.navBtnMinimize,
                            systemItemOnClass
                        )}
                        title={intl.get("nav.minimize")}
                        onClick={minimize}>
                        <Icon iconName="Remove" />
                    </FlatButton>
                    <FlatButton
                        variant="system"
                        styleClass={mergeClasses(
                            classes.navBtn,
                            classes.navBtnSystem,
                            systemItemOnClass
                        )}
                        title={intl.get("nav.maximize")}
                        onClick={maximize}>
                        {maximized ? (
                            <Icon
                                iconName="ChromeRestore"
                                style={{ fontSize: 11 }}
                            />
                        ) : (
                            <Icon
                                iconName="Checkbox"
                                style={{ fontSize: 10 }}
                            />
                        )}
                    </FlatButton>
                    <FlatButton
                        variant="close"
                        styleClass={mergeClasses(
                            classes.navBtn,
                            classes.navBtnSystem,
                            systemItemOnClass
                        )}
                        title={intl.get("close")}
                        onClick={close}>
                        <Icon iconName="Cancel" />
                    </FlatButton>
                </FlatButtonGroup>
            )}
            {isFetching && (
                <ProgressBar
                    className={classes.progress}
                    shape="square"
                    value={getProgress()}
                />
            )}
        </nav>
    )
}

export default Nav
