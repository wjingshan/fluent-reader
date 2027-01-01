import intl from "react-intl-universal"
import {
    INIT_SOURCES,
    SourceActionTypes,
    ADD_SOURCE,
    UPDATE_SOURCE,
    DELETE_SOURCE,
    initSources,
    SourceOpenTarget,
    updateFavicon,
} from "./source"
import { RSSItem, ItemActionTypes, FETCH_ITEMS, fetchItems } from "./item"
import {
    ActionStatus,
    AppThunk,
    getWindowBreakpoint,
    initTouchBarWithTexts,
    openExternalForSource,
} from "../utils"
import { INIT_FEEDS, FeedActionTypes, ALL, initFeeds } from "./feed"
import {
    SourceGroupActionTypes,
    UPDATE_SOURCE_GROUP,
    ADD_SOURCE_TO_GROUP,
    DELETE_SOURCE_GROUP,
    REMOVE_SOURCE_FROM_GROUP,
    REORDER_SOURCE_GROUPS,
} from "./group"
import {
    PageActionTypes,
    SELECT_PAGE,
    PageType,
    selectAllArticles,
    showItemFromId,
} from "./page"
import { getCurrentLocale } from "../settings"
import locales from "../i18n/_locales"
import { SYNC_SERVICE, ServiceActionTypes } from "./service"
import {
    DEFAULT_LAYOUT_CONFIG,
    LayoutConfig,
    normalizeLayoutConfig,
} from "../../schema-types"

export const enum ContextMenuType {
    Hidden,
    Item,
    Text,
    View,
    Group,
    Image,
    MarkRead,
}

export const enum AppLogType {
    Info,
    Warning,
    Failure,
    Article,
}

export class AppLog {
    type: AppLogType
    title: string
    details?: string
    iid?: number
    time: Date

    constructor(
        type: AppLogType,
        title: string,
        details: string = null,
        iid: number = null
    ) {
        this.type = type
        this.title = title
        this.details = details
        this.iid = iid
        this.time = new Date()
    }
}

export class AppState {
    locale = null as string
    sourceInit = false
    feedInit = false
    syncing = false
    fetchingItems = false
    fetchingProgress = 0
    fetchingTotal = 0
    lastFetched = new Date()
    menu = getWindowBreakpoint() && window.settings.getDefaultMenu()
    menuKey = ALL
    title = ""
    settings = {
        display: false,
        changed: false,
        sids: new Array<number>(),
        saving: false,
    }

    // Full-screen subscription manager. focusGid selects a group when the page
    // is opened from a group context menu; null means "all subscriptions".
    manager = {
        display: false,
        focusGid: null as number,
    }

    // Lightweight per-source settings dialog, opened from the sidebar context
    // menu so a single source can be adjusted without entering the manager.
    // null means the dialog is closed.
    sourceDialog = null as number

    // Last fetch error per source, keyed by sid. Written when a fetch fails and
    // cleared as soon as that source fetches successfully. Runtime only: after a
    // restart there are no known failures until the next fetch runs.
    fetchErrors = {} as Record<number, string>

    logMenu = {
        display: false,
        notify: false,
        logs: new Array<AppLog>(),
    }

    // Card-list display metrics. Loaded once at startup so every view can read
    // them synchronously; changes are applied through updateLayoutConfig.
    layout: LayoutConfig = normalizeLayoutConfig(
        globalThis.settings.getLayoutConfig()
    )

    // Item ids that the most recent "mark all as read" actually changed, so the
    // action can be undone. null means there is nothing to undo.
    lastMarkAll = null as number[]

    // Bumped when the user rebuilds the list they are looking at: a manual
    // refresh, or "mark all as read". The picture groups a reader expanded live
    // in WaterfallFeed's own state, so the actions that own the item list cannot
    // fold them; they announce "the list just changed" here and the view folds
    // itself. The background auto-fetch deliberately does not bump this — folding
    // a group the user is reading for no visible reason would be a surprise.
    groupEpoch = 0

    contextMenu: {
        type: ContextMenuType
        event?: MouseEvent | string
        position?: [number, number]
        target?: [RSSItem, string] | number[] | [string, string]
        // sidebar entry the menu belongs to, for menus that act on one entry
        menuKey?: string
    }

    constructor() {
        this.contextMenu = {
            type: ContextMenuType.Hidden,
        }
    }
}

export const CLOSE_CONTEXT_MENU = "CLOSE_CONTEXT_MENU"
export const OPEN_ITEM_MENU = "OPEN_ITEM_MENU"
export const OPEN_TEXT_MENU = "OPEN_TEXT_MENU"
export const OPEN_VIEW_MENU = "OPEN_VIEW_MENU"
export const OPEN_GROUP_MENU = "OPEN_GROUP_MENU"
export const OPEN_IMAGE_MENU = "OPEN_IMAGE_MENU"
export const OPEN_MARK_ALL_MENU = "OPEN_MARK_ALL_MENU"
export const SET_LAST_MARK_ALL = "SET_LAST_MARK_ALL"
export const CLEAR_LAST_MARK_ALL = "CLEAR_LAST_MARK_ALL"

interface CloseContextMenuAction {
    type: typeof CLOSE_CONTEXT_MENU
}

interface OpenItemMenuAction {
    type: typeof OPEN_ITEM_MENU
    event: MouseEvent
    item: RSSItem
    feedId: string
}

interface OpenTextMenuAction {
    type: typeof OPEN_TEXT_MENU
    position: [number, number]
    item: [string, string]
}

interface OpenViewMenuAction {
    type: typeof OPEN_VIEW_MENU
}

interface OpenMarkAllMenuAction {
    type: typeof OPEN_MARK_ALL_MENU
}

interface SetLastMarkAllAction {
    type: typeof SET_LAST_MARK_ALL
    iids: number[]
}

interface ClearLastMarkAllAction {
    type: typeof CLEAR_LAST_MARK_ALL
}

interface OpenGroupMenuAction {
    type: typeof OPEN_GROUP_MENU
    event: MouseEvent
    sids: number[]
    // the sidebar entry this menu was opened on ("g-<gid>" / "s-<sid>")
    menuKey?: string
}

interface OpenImageMenuAction {
    type: typeof OPEN_IMAGE_MENU
    position: [number, number]
}

export type ContextMenuActionTypes =
    | CloseContextMenuAction
    | OpenItemMenuAction
    | OpenTextMenuAction
    | OpenViewMenuAction
    | OpenGroupMenuAction
    | OpenImageMenuAction
    | OpenMarkAllMenuAction

// Bookkeeping for undoing the last "mark all as read".
export type MarkAllUndoActionTypes =
    | SetLastMarkAllAction
    | ClearLastMarkAllAction

export const setLastMarkAll = (iids: number[]): MarkAllUndoActionTypes => ({
    type: SET_LAST_MARK_ALL,
    iids: iids,
})

export const clearLastMarkAll = (): MarkAllUndoActionTypes => ({
    type: CLEAR_LAST_MARK_ALL,
})

// Fold every picture group the reader expanded in the current view. Dispatched
// by the refresh and "mark all as read" entry points right before they touch the
// item list, so the folded layout arrives together with the new items.
export const RESET_GROUP_EXPANSION = "RESET_GROUP_EXPANSION"

export interface ResetGroupExpansionAction {
    type: typeof RESET_GROUP_EXPANSION
}

export const resetGroupExpansion = (): ResetGroupExpansionAction => ({
    type: RESET_GROUP_EXPANSION,
})

export const TOGGLE_LOGS = "TOGGLE_LOGS"
export const PUSH_NOTIFICATION = "PUSH_NOTIFICATION"

interface ToggleLogMenuAction {
    type: typeof TOGGLE_LOGS
}

interface PushNotificationAction {
    type: typeof PUSH_NOTIFICATION
    iid: number
    title: string
    source: string
}

export type LogMenuActionType = ToggleLogMenuAction | PushNotificationAction

export const TOGGLE_MENU = "TOGGLE_MENU"

export interface MenuActionTypes {
    type: typeof TOGGLE_MENU
}

export const TOGGLE_SETTINGS = "TOGGLE_SETTINGS"
export const TOGGLE_MANAGER = "TOGGLE_MANAGER"
export const TOGGLE_SOURCE_DIALOG = "TOGGLE_SOURCE_DIALOG"
export const SAVE_SETTINGS = "SAVE_SETTINGS"
export const FREE_MEMORY = "FREE_MEMORY"
export const SET_LAYOUT_CONFIG = "SET_LAYOUT_CONFIG"
export const SET_FETCH_ERROR = "SET_FETCH_ERROR"
export const CLEAR_FETCH_ERROR = "CLEAR_FETCH_ERROR"

interface ToggleSettingsAction {
    type: typeof TOGGLE_SETTINGS
    open: boolean
    sids: number[]
}
interface ToggleManagerAction {
    type: typeof TOGGLE_MANAGER
    open: boolean
    focusGid?: number
}
interface ToggleSourceDialogAction {
    type: typeof TOGGLE_SOURCE_DIALOG
    sid: number | null
}
interface SaveSettingsAction {
    type: typeof SAVE_SETTINGS
}
interface FreeMemoryAction {
    type: typeof FREE_MEMORY
    iids: Set<number>
}
interface SetLayoutConfigAction {
    type: typeof SET_LAYOUT_CONFIG
    config: LayoutConfig
}
interface SetFetchErrorAction {
    type: typeof SET_FETCH_ERROR
    sid: number
    error: string
}
interface ClearFetchErrorAction {
    type: typeof CLEAR_FETCH_ERROR
    sid: number
}
export type SettingsActionTypes =
    | ToggleSettingsAction
    | ToggleManagerAction
    | ToggleSourceDialogAction
    | SaveSettingsAction
    | FreeMemoryAction
    | SetFetchErrorAction
    | ClearFetchErrorAction

export type LayoutActionTypes = SetLayoutConfigAction

// Dragging a slider emits one change per step, so the electron-store write is
// coalesced while the Redux store still updates on every step (the feeds and
// the preview follow live). Leaving settings flushes whatever is pending.
let layoutSaveTimer: NodeJS.Timeout = null
let pendingLayout: LayoutConfig = null

function persistLayout(config: LayoutConfig, immediate = false) {
    pendingLayout = config
    if (layoutSaveTimer) clearTimeout(layoutSaveTimer)
    layoutSaveTimer = null
    if (immediate) {
        pendingLayout = null
        globalThis.settings.setLayoutConfig(config)
        return
    }
    layoutSaveTimer = setTimeout(() => {
        layoutSaveTimer = null
        const pending = pendingLayout
        pendingLayout = null
        if (pending) globalThis.settings.setLayoutConfig(pending)
    }, 150)
}

export function flushLayoutConfig() {
    if (!layoutSaveTimer || !pendingLayout) return
    clearTimeout(layoutSaveTimer)
    layoutSaveTimer = null
    const pending = pendingLayout
    pendingLayout = null
    globalThis.settings.setLayoutConfig(pending)
}

export function updateLayoutConfig(patch: Partial<LayoutConfig>): AppThunk {
    return (dispatch, getState) => {
        const next = normalizeLayoutConfig({
            ...getState().app.layout,
            ...patch,
        })
        dispatch({ type: SET_LAYOUT_CONFIG, config: next })
        persistLayout(next)
    }
}

// Passing keys resets only that group; omitting them restores the whole tab.
export function resetLayoutConfig(keys?: (keyof LayoutConfig)[]): AppThunk {
    return (dispatch, getState) => {
        const next = { ...getState().app.layout }
        const target = next as unknown as Record<string, number | string>
        const source = DEFAULT_LAYOUT_CONFIG as unknown as Record<
            string,
            number | string
        >
        const targets =
            keys ||
            (Object.keys(DEFAULT_LAYOUT_CONFIG) as (keyof LayoutConfig)[])
        for (const key of targets) target[key] = source[key]
        const normalized = normalizeLayoutConfig(next)
        dispatch({ type: SET_LAYOUT_CONFIG, config: normalized })
        persistLayout(normalized, true)
    }
}

export function closeContextMenu(): AppThunk {
    return (dispatch, getState) => {
        if (getState().app.contextMenu.type !== ContextMenuType.Hidden) {
            dispatch({ type: CLOSE_CONTEXT_MENU })
        }
    }
}

export function openItemMenu(
    item: RSSItem,
    feedId: string,
    event: React.MouseEvent
): ContextMenuActionTypes {
    return {
        type: OPEN_ITEM_MENU,
        event: event.nativeEvent,
        item: item,
        feedId: feedId,
    }
}

export function openTextMenu(
    position: [number, number],
    text: string,
    url: string = null
): ContextMenuActionTypes {
    return {
        type: OPEN_TEXT_MENU,
        position: position,
        item: [text, url],
    }
}

export const openViewMenu = (): ContextMenuActionTypes => ({
    type: OPEN_VIEW_MENU,
})

export function openGroupMenu(
    sids: number[],
    event: React.MouseEvent,
    menuKey?: string
): ContextMenuActionTypes {
    return {
        type: OPEN_GROUP_MENU,
        event: event.nativeEvent,
        sids: sids,
        menuKey: menuKey,
    }
}

export function openImageMenu(
    position: [number, number]
): ContextMenuActionTypes {
    return {
        type: OPEN_IMAGE_MENU,
        position: position,
    }
}

export const openMarkAllMenu = (): ContextMenuActionTypes => ({
    type: OPEN_MARK_ALL_MENU,
})

export function toggleMenu(): AppThunk {
    return (dispatch, getState) => {
        dispatch({ type: TOGGLE_MENU })
        window.settings.setDefaultMenu(getState().app.menu)
    }
}

export const toggleLogMenu = () => ({ type: TOGGLE_LOGS })
export const saveSettings = () => ({ type: SAVE_SETTINGS })

export const toggleSettings = (open = true, sids = new Array<number>()) => ({
    type: TOGGLE_SETTINGS,
    open: open,
    sids: sids,
})

export const toggleManager = (open = true, focusGid: number = null) => ({
    type: TOGGLE_MANAGER,
    open: open,
    focusGid: focusGid,
})

export const openSourceDialog = (sid: number) => ({
    type: TOGGLE_SOURCE_DIALOG,
    sid: sid,
})

export const closeSourceDialog = () => ({
    type: TOGGLE_SOURCE_DIALOG,
    sid: null,
})

// Fetch health bookkeeping. A failure is recorded per source and cleared as
// soon as the same source fetches successfully.
export const setFetchError = (sid: number, error: string) => ({
    type: SET_FETCH_ERROR,
    sid: sid,
    error: error,
})

export const clearFetchError = (sid: number) => ({
    type: CLEAR_FETCH_ERROR,
    sid: sid,
})

// Opens the manager page. When it is entered from the settings overlay, flush
// and close that overlay first so pending settings changes are not lost and
// only one full-screen surface is visible at a time.
export function openManager(focusGid: number = null): AppThunk<Promise<void>> {
    return async (dispatch, getState) => {
        if (getState().app.settings.display) {
            await dispatch(exitSettings())
        }
        dispatch(toggleManager(true, focusGid))
    }
}

export function closeManager(): AppThunk {
    return dispatch => {
        dispatch(toggleManager(false))
    }
}

export function exitSettings(): AppThunk<Promise<void>> {
    return async (dispatch, getState) => {
        flushLayoutConfig()
        if (!getState().app.settings.saving) {
            if (getState().app.settings.changed) {
                dispatch(saveSettings())
                dispatch(selectAllArticles(true))
                await dispatch(initFeeds(true))
                dispatch(toggleSettings(false))
                freeMemory()
            } else {
                dispatch(toggleSettings(false))
            }
        }
    }
}

function freeMemory(): AppThunk {
    return (dispatch, getState) => {
        const iids = new Set<number>()
        for (let feed of Object.values(getState().feeds)) {
            if (feed.loaded) feed.iids.forEach(iids.add, iids)
        }
        dispatch({
            type: FREE_MEMORY,
            iids: iids,
        })
    }
}

let fetchTimeout: NodeJS.Timeout
export function setupAutoFetch(): AppThunk {
    return (dispatch, getState) => {
        clearTimeout(fetchTimeout)
        const setupTimeout = (interval?: number) => {
            if (!interval) interval = window.settings.getFetchInterval()
            if (interval) {
                fetchTimeout = setTimeout(() => {
                    let state = getState()
                    if (!state.app.settings.display) {
                        if (!state.app.fetchingItems) dispatch(fetchItems(true))
                    } else {
                        setupTimeout(1)
                    }
                }, interval * 60000)
            }
        }
        setupTimeout()
    }
}

export function pushNotification(item: RSSItem): AppThunk {
    return (dispatch, getState) => {
        const sourceName = getState().sources[item.source].name
        if (!window.utils.isFocused()) {
            const options = { body: sourceName } as any
            if (item.thumb) options.icon = item.thumb
            const notification = new Notification(item.title, options)
            notification.onclick = () => {
                const state = getState()
                if (
                    state.sources[item.source].openTarget ===
                    SourceOpenTarget.External
                ) {
                    openExternalForSource(item.link, item.source)
                } else if (!state.app.settings.display) {
                    window.utils.focus()
                    dispatch(showItemFromId(item._id))
                }
            }
        }
        dispatch({
            type: PUSH_NOTIFICATION,
            iid: item._id,
            title: item.title,
            source: sourceName,
        })
    }
}

export const INIT_INTL = "INIT_INTL"
export interface InitIntlAction {
    type: typeof INIT_INTL
    locale: string
}
export const initIntlDone = (locale: string): InitIntlAction => {
    document.documentElement.lang = locale
    return {
        type: INIT_INTL,
        locale: locale,
    }
}

export function initIntl(): AppThunk<Promise<void>> {
    return dispatch => {
        let locale = getCurrentLocale()
        return intl
            .init({
                currentLocale: locale,
                locales: locales,
                fallbackLocale: "en-US",
            })
            .then(() => {
                dispatch(initIntlDone(locale))
            })
    }
}

export function initApp(): AppThunk<Promise<void>> {
    return async dispatch => {
        document.body.classList.add(window.utils.platform)
        await dispatch(initIntl())
        if (window.utils.platform === "darwin") initTouchBarWithTexts()
        try {
            await dispatch(initSources())
        } catch (err) {
            console.error("Failed to initialize sources:", err)
            const details =
                err instanceof Error && err.cause
                    ? String(err.cause)
                    : String(err)
            await window.utils.showErrorBox(
                "An error has occurred during update. Please report this error on GitHub.",
                `${details}\n\nYour existing data has been preserved. Restart Fluent Reader to retry.`
            )
            window.utils.closeWindow()
            return
        }
        await dispatch(initFeeds())
        dispatch(selectAllArticles())
        await dispatch(fetchItems())
        dispatch(updateFavicon())
    }
}

export function appReducer(
    state = new AppState(),
    action:
        | SourceActionTypes
        | ItemActionTypes
        | ContextMenuActionTypes
        | SettingsActionTypes
        | InitIntlAction
        | MenuActionTypes
        | LogMenuActionType
        | FeedActionTypes
        | PageActionTypes
        | SourceGroupActionTypes
        | ServiceActionTypes
        | MarkAllUndoActionTypes
        | LayoutActionTypes
        | ResetGroupExpansionAction
): AppState {
    switch (action.type) {
        case RESET_GROUP_EXPANSION:
            return {
                ...state,
                groupEpoch: state.groupEpoch + 1,
            }
        case INIT_INTL:
            return {
                ...state,
                locale: action.locale,
            }
        case INIT_SOURCES:
            switch (action.status) {
                case ActionStatus.Success:
                    return {
                        ...state,
                        sourceInit: true,
                    }
                default:
                    return state
            }
        case ADD_SOURCE:
            switch (action.status) {
                case ActionStatus.Request:
                    return {
                        ...state,
                        fetchingItems: true,
                        settings: {
                            ...state.settings,
                            changed: true,
                            saving: true,
                        },
                    }
                default:
                    return {
                        ...state,
                        fetchingItems: state.fetchingTotal !== 0,
                        settings: {
                            ...state.settings,
                            saving: action.batch,
                        },
                    }
            }
        case UPDATE_SOURCE:
        case DELETE_SOURCE:
        case UPDATE_SOURCE_GROUP:
        case ADD_SOURCE_TO_GROUP:
        case REMOVE_SOURCE_FROM_GROUP:
        case REORDER_SOURCE_GROUPS:
        case DELETE_SOURCE_GROUP:
            return {
                ...state,
                settings: {
                    ...state.settings,
                    changed: true,
                },
            }
        case INIT_FEEDS:
            switch (action.status) {
                case ActionStatus.Request:
                    return state
                default:
                    return {
                        ...state,
                        feedInit: true,
                    }
            }
        case SYNC_SERVICE:
            switch (action.status) {
                case ActionStatus.Request:
                    return {
                        ...state,
                        syncing: true,
                    }
                case ActionStatus.Failure:
                    return {
                        ...state,
                        syncing: false,
                        logMenu: {
                            ...state.logMenu,
                            notify: true,
                            logs: [
                                ...state.logMenu.logs,
                                new AppLog(
                                    AppLogType.Failure,
                                    intl.get("log.syncFailure"),
                                    String(action.err)
                                ),
                            ],
                        },
                    }
                default:
                    return {
                        ...state,
                        syncing: false,
                    }
            }
        case FETCH_ITEMS:
            switch (action.status) {
                case ActionStatus.Request:
                    return {
                        ...state,
                        fetchingItems: true,
                        fetchingProgress: 0,
                        fetchingTotal: action.fetchCount,
                    }
                case ActionStatus.Failure:
                    return {
                        ...state,
                        fetchErrors: {
                            ...state.fetchErrors,
                            [action.errSource.sid]: String(action.err),
                        },
                        logMenu: {
                            ...state.logMenu,
                            notify: !state.logMenu.display,
                            logs: [
                                ...state.logMenu.logs,
                                new AppLog(
                                    AppLogType.Failure,
                                    intl.get("log.fetchFailure", {
                                        name: action.errSource.name,
                                    }),
                                    String(action.err)
                                ),
                            ],
                        },
                    }
                case ActionStatus.Success:
                    return {
                        ...state,
                        fetchingItems: false,
                        fetchingTotal: 0,
                        logMenu:
                            action.items.length == 0
                                ? state.logMenu
                                : {
                                      ...state.logMenu,
                                      logs: [
                                          ...state.logMenu.logs,
                                          new AppLog(
                                              AppLogType.Info,
                                              intl.get("log.fetchSuccess", {
                                                  count: action.items.length,
                                              })
                                          ),
                                      ],
                                  },
                    }
                case ActionStatus.Intermediate:
                    return {
                        ...state,
                        fetchingProgress: state.fetchingProgress + 1,
                    }
                default:
                    return state
            }
        case SELECT_PAGE:
            switch (action.pageType) {
                case PageType.AllArticles:
                    return {
                        ...state,
                        menu: state.menu && action.keepMenu,
                        menuKey: ALL,
                        title: intl.get("allArticles"),
                    }
                case PageType.Sources:
                    return {
                        ...state,
                        menu: state.menu && action.keepMenu,
                        menuKey: action.menuKey,
                        title: action.title,
                    }
            }
        case CLOSE_CONTEXT_MENU:
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.Hidden,
                },
            }
        case OPEN_ITEM_MENU:
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.Item,
                    event: action.event,
                    target: [action.item, action.feedId],
                },
            }
        case OPEN_TEXT_MENU:
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.Text,
                    position: action.position,
                    target: action.item,
                },
            }
        case OPEN_VIEW_MENU:
            // Always open: the button's left click is the unread switch now, so
            // this menu is only reached by right-clicking it.
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.View,
                    event: "#view-toggle",
                },
            }
        case OPEN_GROUP_MENU:
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.Group,
                    event: action.event,
                    target: action.sids,
                    menuKey: action.menuKey,
                },
            }
        case OPEN_IMAGE_MENU:
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.Image,
                    position: action.position,
                },
            }
        case OPEN_MARK_ALL_MENU:
            // Always open: this menu is now reached by right-clicking the button,
            // so a toggle would close it on the second right-click.
            return {
                ...state,
                contextMenu: {
                    type: ContextMenuType.MarkRead,
                    event: "#mark-all-toggle",
                },
            }
        case SET_LAST_MARK_ALL:
            return {
                ...state,
                lastMarkAll: action.iids.length > 0 ? action.iids : null,
            }
        case CLEAR_LAST_MARK_ALL:
            return {
                ...state,
                lastMarkAll: null,
            }
        case TOGGLE_MENU:
            return {
                ...state,
                menu: !state.menu,
            }
        case SAVE_SETTINGS:
            return {
                ...state,
                settings: {
                    ...state.settings,
                    display: true,
                    changed: true,
                    saving: !state.settings.saving,
                },
            }
        case TOGGLE_SETTINGS:
            return {
                ...state,
                settings: {
                    display: action.open,
                    changed: false,
                    sids: action.sids,
                    saving: false,
                },
            }
        case TOGGLE_MANAGER:
            return {
                ...state,
                manager: {
                    display: action.open,
                    focusGid: action.open ? action.focusGid : null,
                },
            }
        case TOGGLE_SOURCE_DIALOG:
            return {
                ...state,
                sourceDialog: action.sid,
            }
        case SET_LAYOUT_CONFIG:
            return {
                ...state,
                layout: action.config,
            }
        case SET_FETCH_ERROR:
            if (state.fetchErrors[action.sid] === action.error) return state
            return {
                ...state,
                fetchErrors: {
                    ...state.fetchErrors,
                    [action.sid]: action.error,
                },
            }
        case CLEAR_FETCH_ERROR: {
            if (!(action.sid in state.fetchErrors)) return state
            const fetchErrors = { ...state.fetchErrors }
            delete fetchErrors[action.sid]
            return { ...state, fetchErrors }
        }
        case TOGGLE_LOGS:
            return {
                ...state,
                logMenu: {
                    ...state.logMenu,
                    display: !state.logMenu.display,
                    notify: false,
                },
            }
        case PUSH_NOTIFICATION:
            return {
                ...state,
                logMenu: {
                    ...state.logMenu,
                    notify: true,
                    logs: [
                        ...state.logMenu.logs,
                        new AppLog(
                            AppLogType.Article,
                            action.title,
                            action.source,
                            action.iid
                        ),
                    ],
                },
            }
        default:
            return state
    }
}
