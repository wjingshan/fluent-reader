import * as React from "react"
import { useEffect, useState } from "react"
import intl from "react-intl-universal"
import {
    urlTest,
    byteToMB,
    calculateItemSize,
    getSearchEngineName,
} from "../../scripts/utils"
import {
    ThemeSettings,
    SearchEngines,
    AppIcon,
    ATTENTION_THRESHOLD_OPTIONS,
} from "../../schema-types"
import { drawBadge, refreshAppBadge } from "../../scripts/badge"
import {
    getThemeSettings,
    setThemeSettings,
    exportAll,
} from "../../scripts/settings"
import {
    Button,
    Dropdown,
    Field,
    Input,
    Option,
    RadioGroup,
    Radio,
    Switch,
    Text,
    tokens,
} from "@fluentui/react-components"
import { makeStyles, mergeClasses } from "@griffel/react"
import { DangerButton } from "../utils/DangerButton"

type AppTabProps = {
    setLanguage: (option: string) => void
    setFetchInterval: (interval: number) => void
    setDuplicateFilter: (mode: number) => void
    deleteArticles: (days: number) => Promise<void>
    importAll: () => Promise<void>
}

const useStyles = makeStyles({
    root: { display: "flex", flexDirection: "column", gap: "16px" },
    row: { display: "flex", gap: "8px", alignItems: "flex-start" },
    section: { display: "flex", flexDirection: "column", gap: "4px" },
    grow: { flex: 1, minWidth: 0 },
    dropdown: { width: "200px", minWidth: 0 },
    cleanup: { width: "100%", minWidth: 0 },
    proxy: { gridTemplateColumns: "1fr auto", alignItems: "center" },
    hint: { color: tokens.colorNeutralForeground3 },
    iconChoice: { display: "flex", alignItems: "center", gap: "6px" },
    iconPreview: {
        width: "20px",
        height: "20px",
        borderRadius: "4px",
        flexShrink: 0,
    },
    badgeRow: {
        display: "flex",
        alignItems: "center",
        gap: "16px",
        flexWrap: "wrap",
    },
    badgePreview: {
        display: "flex",
        alignItems: "center",
        gap: "6px",
    },
    badgeCanvas: {
        width: "20px",
        height: "20px",
    },
})

const APP_ICON_OPTIONS: { value: AppIcon; file: string; key: string }[] = [
    {
        value: AppIcon.Default,
        file: "icons/app-icon.png",
        key: "app.appIconBlue",
    },
    {
        value: AppIcon.Orange,
        file: "icons/app-icon-orange.png",
        key: "app.appIconOrange",
    },
]

const ATTENTION_OPTIONS: { value: number; key: string }[] =
    ATTENTION_THRESHOLD_OPTIONS.map(value => ({
        value,
        key:
            value === 0
                ? "app.attentionOff"
                : value === 1
                  ? "app.attentionAny"
                  : "app.attentionAtLeast",
    }))

function attentionLabel(value: number): string {
    if (value <= 0) return intl.get("app.attentionOff")
    if (value === 1) return intl.get("app.attentionAny")
    return intl.get("app.attentionAtLeast", { count: value })
}

// 角标预览：三种数量档位的实际画法。
function BadgePreview() {
    const classes = useStyles()
    return (
        <span className={classes.badgePreview}>
            {[3, 24, 99].map(count => (
                <canvas
                    key={count}
                    className={classes.badgeCanvas}
                    ref={node => {
                        if (node) drawBadge(node, count)
                    }}
                />
            ))}
        </span>
    )
}

function AppTab({
    setLanguage,
    setFetchInterval,
    setDuplicateFilter,
    deleteArticles,
    importAll,
}: AppTabProps) {
    const classes = useStyles()
    const [locale, setLocale] = useState(() =>
        window.settings.getLocaleSettings()
    )
    const [theme, setTheme] = useState(getThemeSettings)
    const [appIcon, setAppIconState] = useState<AppIcon>(() =>
        window.settings.getAppIcon()
    )
    const [attentionThreshold, setAttentionThresholdState] = useState(() =>
        window.settings.getAttentionThreshold()
    )
    const [appBadge, setAppBadgeState] = useState(() =>
        window.settings.getAppBadge()
    )
    const [fetchInterval, setSelectedFetchInterval] = useState(() =>
        String(window.settings.getFetchInterval())
    )
    const [mergeDuplicates, setMergeDuplicates] = useState(
        () => window.settings.getDuplicateFilter() === 1
    )
    const [searchEngine, setSearchEngine] = useState(() =>
        window.settings.getSearchEngine()
    )
    const [pacStatus, setPacStatus] = useState(() =>
        window.settings.getProxyStatus()
    )
    const [pacUrl, setPacUrl] = useState(() => window.settings.getProxy())
    const [apiKey, setApiKey] = useState("")
    const [keyVisible, setKeyVisible] = useState(false)
    const [keyFromEnv, setKeyFromEnv] = useState(false)
    const [itemSize, setItemSize] = useState<string>(null)
    const [cacheSize, setCacheSize] = useState<string>(null)
    const [deleteIndex, setDeleteIndex] = useState<string>(null)

    useEffect(() => {
        let active = true
        calculateItemSize().then(size => {
            if (active) setItemSize(byteToMB(size))
        })
        window.utils.getCacheSize().then(size => {
            if (active) setCacheSize(byteToMB(size))
        })
        if (window.translation) {
            window.translation.getApiKey().then(state => {
                if (!active) return
                setApiKey(state.key)
                setKeyFromEnv(state.fromEnvironment)
            })
        }
        return () => {
            active = false
        }
    }, [])

    function saveApiKey() {
        if (window.translation) window.translation.setApiKey(apiKey.trim())
    }

    const languageOptions = [
        { value: "default", text: intl.get("followSystem") },
        { value: "de", text: "Deutsch" },
        { value: "en-US", text: "English" },
        { value: "es", text: "Español" },
        { value: "cs", text: "Čeština" },
        { value: "fr-FR", text: "Français" },
        { value: "it", text: "Italiano" },
        { value: "nl", text: "Nederlands" },
        { value: "pt-BR", text: "Português do Brasil" },
        { value: "pt-PT", text: "Português de Portugal" },
        { value: "sk-SK", text: "Slovenčina" },
        { value: "fi-FI", text: "Suomi" },
        { value: "sv", text: "Svenska" },
        { value: "tr", text: "Türkçe" },
        { value: "uk", text: "Українська" },
        { value: "ru", text: "Русский" },
        { value: "ko", text: "한글" },
        { value: "ja", text: "日本語" },
        { value: "zh-CN", text: "中文（简体）" },
        { value: "zh-TW", text: "中文（繁體）" },
    ]
    const fetchIntervalOptions = [0, 10, 15, 20, 30, 45, 60].map(minutes => ({
        value: String(minutes),
        text:
            minutes === 0
                ? intl.get("app.never")
                : minutes === 60
                ? intl.get("time.hour", { h: 1 })
                : intl.get("time.minute", { m: minutes }),
    }))
    const searchEngineOptions = [
        SearchEngines.Google,
        SearchEngines.Bing,
        SearchEngines.Baidu,
        SearchEngines.DuckDuckGo,
    ]
    const deleteOptions = [7, 14, 21, 28, 0].map(days => ({
        value: String(days),
        text: days
            ? intl.get("app.daysAgo", { days })
            : intl.get("app.deleteAll"),
    }))
    const validPacUrl = urlTest(pacUrl)
    const pacError = pacUrl && !validPacUrl ? intl.get("app.badUrl") : ""
    const apiKeyHint =
        keyFromEnv && !apiKey.trim()
            ? `${intl.get("translate.apiKeyHint")} ${intl.get(
                  "translate.apiKeyFromEnv"
              )}`
            : intl.get("translate.apiKeyHint")

    function toggleProxy() {
        window.settings.toggleProxyStatus()
        setPacStatus(window.settings.getProxyStatus())
        setPacUrl(window.settings.getProxy())
    }

    function setProxy(event: React.FormEvent) {
        event.preventDefault()
        if (validPacUrl) window.settings.setProxy(pacUrl)
    }

    async function confirmDelete() {
        if (itemSize === null || deleteIndex === null) return
        setItemSize(null)
        await deleteArticles(Number(deleteIndex))
        setItemSize(byteToMB(await calculateItemSize()))
    }

    async function clearCache() {
        await window.utils.clearCache()
        setCacheSize(byteToMB(await window.utils.getCacheSize()))
    }

    return (
        <div className={mergeClasses("tab-body", classes.root)}>
            <Field label={intl.get("app.language")}>
                <Dropdown
                    inlinePopup
                    className={classes.dropdown}
                    selectedOptions={[locale]}
                    value={
                        languageOptions.find(option => option.value === locale)
                            ?.text || ""
                    }
                    onOptionSelect={(_, data) => {
                        if (!data.optionValue) return
                        setLocale(data.optionValue)
                        setLanguage(data.optionValue)
                    }}>
                    {languageOptions.map(option => (
                        <Option key={option.value} value={option.value}>
                            {option.text}
                        </Option>
                    ))}
                </Dropdown>
            </Field>

            <Field label={intl.get("app.theme")}>
                <RadioGroup
                    value={theme}
                    onChange={(_, data) => {
                        const value = data.value as ThemeSettings
                        setThemeSettings(value)
                        setTheme(value)
                    }}>
                    <Radio
                        value={ThemeSettings.Default}
                        label={intl.get("followSystem")}
                    />
                    <Radio
                        value={ThemeSettings.Light}
                        label={intl.get("app.lightTheme")}
                    />
                    <Radio
                        value={ThemeSettings.Dark}
                        label={intl.get("app.darkTheme")}
                    />
                </RadioGroup>
            </Field>

            <Field
                label={intl.get("app.appIcon")}
                hint={intl.get("app.appIconHint")}>
                <RadioGroup
                    layout="horizontal"
                    value={appIcon}
                    onChange={(_, data) => {
                        const value = data.value as AppIcon
                        window.settings.setAppIcon(value)
                        setAppIconState(value)
                    }}>
                    {APP_ICON_OPTIONS.map(option => (
                        <Radio
                            key={option.value}
                            value={option.value}
                            label={
                                <span className={classes.iconChoice}>
                                    <img
                                        className={classes.iconPreview}
                                        src={option.file}
                                        alt=""
                                        draggable={false}
                                    />
                                    {intl.get(option.key)}
                                </span>
                            }
                        />
                    ))}
                </RadioGroup>
            </Field>

            <Field
                label={intl.get("app.attention")}
                hint={intl.get("app.attentionHint")}>
                <Dropdown
                    inlinePopup
                    className={classes.dropdown}
                    selectedOptions={[String(attentionThreshold)]}
                    value={attentionLabel(attentionThreshold)}
                    onOptionSelect={(_, data) => {
                        if (!data.optionValue) return
                        const value = Number(data.optionValue)
                        window.settings.setAttentionThreshold(value)
                        setAttentionThresholdState(value)
                    }}>
                    {ATTENTION_OPTIONS.map(option => (
                        <Option
                            key={option.value}
                            value={String(option.value)}
                            text={attentionLabel(option.value)}>
                            {attentionLabel(option.value)}
                        </Option>
                    ))}
                </Dropdown>
            </Field>

            <Field
                label={intl.get("app.badge")}
                hint={intl.get("app.badgeHint")}>
                <div className={classes.badgeRow}>
                    <Switch
                        checked={appBadge}
                        onChange={(_, data) => {
                            const enabled = data.checked
                            window.settings.setAppBadge(enabled)
                            setAppBadgeState(enabled)
                            refreshAppBadge()
                        }}
                    />
                    <BadgePreview />
                </div>
            </Field>

            <Field
                className={classes.proxy}
                orientation="horizontal"
                label={intl.get("app.duplicateFilter")}
                hint={intl.get("app.duplicateFilterHint")}>
                <Switch
                    checked={mergeDuplicates}
                    onChange={(_, data) => {
                        const enabled = data.checked
                        setMergeDuplicates(enabled)
                        setDuplicateFilter(enabled ? 1 : 0)
                    }}
                />
            </Field>

            <Field label={intl.get("app.fetchInterval")}>
                <Dropdown
                    inlinePopup
                    className={classes.dropdown}
                    selectedOptions={[fetchInterval]}
                    value={
                        fetchIntervalOptions.find(
                            option => option.value === fetchInterval
                        )?.text || ""
                    }
                    onOptionSelect={(_, data) => {
                        if (!data.optionValue) return
                        setSelectedFetchInterval(data.optionValue)
                        setFetchInterval(Number(data.optionValue))
                    }}>
                    {fetchIntervalOptions.map(option => (
                        <Option key={option.value} value={option.value}>
                            {option.text}
                        </Option>
                    ))}
                </Dropdown>
            </Field>

            <Field label={intl.get("searchEngine.name")}>
                <Dropdown
                    inlinePopup
                    className={classes.dropdown}
                    selectedOptions={[String(searchEngine)]}
                    value={getSearchEngineName(searchEngine)}
                    onOptionSelect={(_, data) => {
                        if (!data.optionValue) return
                        const value = Number(data.optionValue)
                        setSearchEngine(value)
                        window.settings.setSearchEngine(value)
                    }}>
                    {searchEngineOptions.map(engine => (
                        <Option key={engine} value={String(engine)}>
                            {getSearchEngineName(engine)}
                        </Option>
                    ))}
                </Dropdown>
            </Field>

            <Field label={intl.get("translate.apiKey")} hint={apiKeyHint}>
                <div className={classes.row}>
                    <Input
                        className={classes.grow}
                        type={keyVisible ? "text" : "password"}
                        value={apiKey}
                        placeholder={intl.get("translate.apiKeyPlaceholder")}
                        aria-label={intl.get("translate.apiKey")}
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(_, data) => setApiKey(data.value)}
                        onBlur={saveApiKey}
                        onKeyDown={event => {
                            if (event.key === "Enter") saveApiKey()
                        }}
                    />
                    <Button onClick={() => setKeyVisible(visible => !visible)}>
                        {keyVisible
                            ? intl.get("translate.hideKey")
                            : intl.get("translate.showKey")}
                    </Button>
                </div>
            </Field>

            <Field
                className={classes.proxy}
                orientation="horizontal"
                label={intl.get("app.enableProxy")}>
                <Switch checked={pacStatus} onChange={toggleProxy} />
            </Field>
            {pacStatus && (
                <form onSubmit={setProxy}>
                    <Field
                        validationState={pacError ? "error" : "none"}
                        validationMessage={pacError}
                        hint={intl.get("app.pacHint")}>
                        <div className={classes.row}>
                            <Input
                                required
                                className={classes.grow}
                                aria-label={intl.get("app.pac")}
                                placeholder={intl.get("app.pac")}
                                name="pacUrl"
                                value={pacUrl}
                                onChange={(_, data) =>
                                    setPacUrl(data.value.trim())
                                }
                            />
                            <Button disabled={!validPacUrl} type="submit">
                                {intl.get("app.setPac")}
                            </Button>
                        </div>
                    </Field>
                </form>
            )}

            <Field
                label={intl.get("app.cleanup")}
                hint={
                    itemSize
                        ? intl.get("app.itemSize", { size: itemSize })
                        : intl.get("app.calculatingSize")
                }>
                <div className={classes.row}>
                    <Dropdown
                        inlinePopup
                        className={mergeClasses(classes.grow, classes.cleanup)}
                        placeholder={intl.get("app.deleteChoices")}
                        selectedOptions={
                            deleteIndex === null ? [] : [deleteIndex]
                        }
                        value={
                            deleteOptions.find(
                                option => option.value === deleteIndex
                            )?.text || ""
                        }
                        onOptionSelect={(_, data) =>
                            setDeleteIndex(data.optionValue ?? null)
                        }>
                        {deleteOptions.map(option => (
                            <Option key={option.value} value={option.value}>
                                {option.text}
                            </Option>
                        ))}
                    </Dropdown>
                    <DangerButton
                        disabled={itemSize === null || deleteIndex === null}
                        text={intl.get("app.confirmDelete")}
                        onClick={confirmDelete}
                    />
                </div>
            </Field>
            <div className={classes.section}>
                <div className={classes.row}>
                    <Button
                        disabled={cacheSize === null || cacheSize === "0MB"}
                        onClick={clearCache}>
                        {intl.get("app.cache")}
                    </Button>
                </div>
                <Text size={200} className={classes.hint}>
                    {cacheSize
                        ? intl.get("app.cacheSize", { size: cacheSize })
                        : intl.get("app.calculatingSize")}
                </Text>
            </div>

            <div className={classes.section}>
                <Text weight="semibold">{intl.get("app.data")}</Text>
                <div className={classes.row}>
                    <Button appearance="primary" onClick={exportAll}>
                        {intl.get("app.backup")}
                    </Button>
                    <Button onClick={importAll}>
                        {intl.get("app.restore")}
                    </Button>
                </div>
            </div>
        </div>
    )
}

export default AppTab
