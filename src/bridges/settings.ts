import {
    SourceGroup,
    ViewType,
    ThemeSettings,
    AppIcon,
    SearchEngines,
    ServiceConfigs,
    ViewConfigs,
    StoredRule,
    StoredRules,
    RuleTarget,
    LayoutConfig,
} from "../schema-types"
import { ipcRenderer } from "electron"

const settingsBridge = {
    allocateGroupId: (): number => {
        return ipcRenderer.sendSync("allocate-group-id")
    },
    saveGroups: (groups: SourceGroup[]) => {
        return ipcRenderer.invoke("set-groups", groups)
    },
    loadGroups: (): SourceGroup[] => {
        return ipcRenderer.sendSync("get-groups")
    },

    getDefaultMenu: (): boolean => {
        return ipcRenderer.sendSync("get-menu")
    },
    setDefaultMenu: (state: boolean) => {
        ipcRenderer.invoke("set-menu", state)
    },

    getProxyStatus: (): boolean => {
        return ipcRenderer.sendSync("get-proxy-status")
    },
    toggleProxyStatus: () => {
        ipcRenderer.send("toggle-proxy-status")
    },
    getProxy: (): string => {
        return ipcRenderer.sendSync("get-proxy")
    },
    setProxy: (address: string = null) => {
        ipcRenderer.invoke("set-proxy", address)
    },

    getDefaultView: (): ViewType => {
        return ipcRenderer.sendSync("get-view")
    },
    setDefaultView: (viewType: ViewType) => {
        ipcRenderer.invoke("set-view", viewType)
    },

    getGroupView: (key: string): ViewType | undefined => {
        return ipcRenderer.sendSync("get-group-view", key)
    },
    setGroupView: (key: string, viewType: ViewType) => {
        ipcRenderer.invoke("set-group-view", key, viewType)
    },
    getAllGroupViews: (): Record<string, ViewType> => {
        return ipcRenderer.sendSync("get-group-views")
    },
    clearGroupView: (key: string) => {
        ipcRenderer.invoke("clear-group-view", key)
    },

    getThemeSettings: (): ThemeSettings => {
        return ipcRenderer.sendSync("get-theme")
    },
    setThemeSettings: (theme: ThemeSettings) => {
        ipcRenderer.invoke("set-theme", theme)
    },
    shouldUseDarkColors: (): boolean => {
        return ipcRenderer.sendSync("get-theme-dark-color")
    },
    addThemeUpdateListener: (callback: (shouldDark: boolean) => any) => {
        ipcRenderer.on("theme-updated", (_, shouldDark) => {
            callback(shouldDark)
        })
    },

    getAppIcon: (): AppIcon => {
        return ipcRenderer.sendSync("get-app-icon")
    },
    setAppIcon: (icon: AppIcon) => {
        ipcRenderer.invoke("set-app-icon", icon)
    },

    // 自定义图标：主进程开文件对话框并读文件，栅格化在渲染进程（canvas）里做。
    getCustomIcon: (): string | null => {
        return ipcRenderer.sendSync("get-custom-icon")
    },
    importAppIcon: () => {
        return ipcRenderer.invoke("import-app-icon")
    },
    applyCustomIcon: (payload: {
        png256: string
        frames: { size: number; rgba: Uint8Array }[]
        accent?: string
    }) => {
        return ipcRenderer.invoke("apply-custom-icon", payload)
    },
    clearCustomIcon: () => {
        return ipcRenderer.invoke("clear-custom-icon")
    },

    // 0 = 不闪；其余为本轮新增条数阈值。
    getAttentionThreshold: (): number => {
        return ipcRenderer.sendSync("get-attention-threshold")
    },
    setAttentionThreshold: (threshold: number) => {
        ipcRenderer.invoke("set-attention-threshold", threshold)
    },

    getAppBadge: (): boolean => {
        return ipcRenderer.sendSync("get-app-badge")
    },
    setAppBadge: (enabled: boolean) => {
        ipcRenderer.invoke("set-app-badge", enabled)
    },

    setLocaleSettings: (option: string) => {
        ipcRenderer.invoke("set-locale", option)
    },
    getLocaleSettings: (): string => {
        return ipcRenderer.sendSync("get-locale-settings")
    },
    getCurrentLocale: (): string => {
        return ipcRenderer.sendSync("get-locale")
    },

    getFontSize: (): number => {
        return ipcRenderer.sendSync("get-font-size")
    },
    setFontSize: (size: number) => {
        ipcRenderer.invoke("set-font-size", size)
    },

    getFont: (): string => {
        return ipcRenderer.sendSync("get-font")
    },
    setFont: (font: string) => {
        ipcRenderer.invoke("set-font", font)
    },

    getArticleOverlayWidth: (): number => {
        return ipcRenderer.sendSync("get-article-overlay-width")
    },
    setArticleOverlayWidth: (width: number): Promise<void> => {
        return ipcRenderer.invoke("set-article-overlay-width", width)
    },

    getListViewWidth: (): number => {
        return ipcRenderer.sendSync("get-list-view-width")
    },
    setListViewWidth: (width: number): Promise<void> => {
        return ipcRenderer.invoke("set-list-view-width", width)
    },

    getFetchInterval: (): number => {
        return ipcRenderer.sendSync("get-fetch-interval")
    },
    setFetchInterval: (interval: number) => {
        ipcRenderer.invoke("set-fetch-interval", interval)
    },

    getSearchEngine: (): SearchEngines => {
        return ipcRenderer.sendSync("get-search-engine")
    },
    setSearchEngine: (engine: SearchEngines) => {
        ipcRenderer.invoke("set-search-engine", engine)
    },

    getServiceConfigs: (): ServiceConfigs => {
        return ipcRenderer.sendSync("get-service-configs")
    },
    setServiceConfigs: (configs: ServiceConfigs) => {
        ipcRenderer.invoke("set-service-configs", configs)
    },

    getFilterType: (): number => {
        return ipcRenderer.sendSync("get-filter-type")
    },
    setFilterType: (filterType: number) => {
        ipcRenderer.invoke("set-filter-type", filterType)
    },

    getViewConfigs: (view: ViewType): ViewConfigs => {
        return ipcRenderer.sendSync("get-view-configs", view)
    },
    setViewConfigs: (view: ViewType, configs: ViewConfigs) => {
        ipcRenderer.invoke("set-view-configs", view, configs)
    },

    getAllRules: (): StoredRules => {
        return ipcRenderer.sendSync("get-all-rules")
    },
    setRulesForTarget: (
        target: RuleTarget,
        rules: StoredRule[]
    ): Promise<void> => {
        return ipcRenderer.invoke("set-rules-for-target", target, rules)
    },
    migrateLovefieldRules: (
        sources: Record<string, unknown>[]
    ): Promise<void> => {
        return ipcRenderer.invoke("migrate-lovefield-rules", sources)
    },

    getDBVersion: (): string | null => {
        return ipcRenderer.sendSync("get-db-version")
    },
    setDBVersion: (version: string): Promise<void> => {
        return ipcRenderer.invoke("set-db-version", version)
    },

    getUnreadSourcesOnly: (): boolean => {
        return ipcRenderer.sendSync("get-unread-sources-only")
    },
    setUnreadSourcesOnly: (flag: boolean) => {
        ipcRenderer.invoke("set-unread-sources-only", flag)
    },

    getDuplicateFilter: (): number => {
        return ipcRenderer.sendSync("get-duplicate-filter")
    },
    setDuplicateFilter: (mode: number) => {
        ipcRenderer.invoke("set-duplicate-filter", mode)
    },

    getLayoutConfig: (): LayoutConfig => {
        return ipcRenderer.sendSync("get-layout-config")
    },
    setLayoutConfig: (config: LayoutConfig): Promise<void> => {
        return ipcRenderer.invoke("set-layout-config", config)
    },

    getInheritOnTop: (): boolean => {
        return ipcRenderer.sendSync("get-inherit-on-top")
    },
    setInheritOnTop: (enabled: boolean): Promise<void> => {
        return ipcRenderer.invoke("set-inherit-on-top", enabled)
    },
}

declare global {
    interface Window {
        settings: typeof settingsBridge
    }
    var settings: typeof settingsBridge
}

export default settingsBridge
