import * as React from "react"
import { useState, useEffect, useCallback } from "react"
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
} from "../scripts/models/app"
import { toggleSearch, switchFilter } from "../scripts/models/page"
import { FilterType } from "../scripts/models/feed"
import { WindowStateListenerType } from "../schema-types"
import { FlatButton } from "./utils/FlatButton"
import { FlatButtonGroup } from "./utils/FlatButtonGroup"
import { FlatButtonSeparator } from "./utils/FlatButtonSeparator"
import { useIsWideScreen } from "./utils/hooks/useIsWideScreen"
import { useArticleOverlayOpen } from "./utils/hooks/useArticleOverlayOpen"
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
    // The unread state of the view button. The icon font this build ships has
    // no solid circle in it, so the dot is drawn instead of typed: 7px keeps it
    // the same optical weight as the eye it replaces.
    unreadDot: {
        "display": "inline-block",
        "width": "7px",
        "height": "7px",
        "borderRadius": "50%",
        "backgroundColor": "currentColor",
        "verticalAlign": "middle",
    },
})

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
        if (canFetch()) dispatch(fetchItems())
    }, [canFetch, dispatch])

    const menu = useCallback(() => dispatch(toggleMenu()), [dispatch])
    const logs = useCallback(() => dispatch(toggleLogMenu()), [dispatch])
    const search = useCallback(() => dispatch(toggleSearch()), [dispatch])
    const settings = useCallback(() => dispatch(toggleSettings()), [dispatch])
    const markAll = useCallback(() => dispatch(openMarkAllMenu()), [dispatch])
    const markAllDirect = useCallback(() => dispatch(markAllRead()), [dispatch])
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
                                <Icon iconName="InboxCheck" />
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
                                {unreadOnly ? (
                                    <span className={classes.unreadDot} />
                                ) : (
                                    <Icon iconName="View" />
                                )}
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
