import * as React from "react"
import { useEffect, useRef, useCallback, useState } from "react"
import intl from "react-intl-universal"
import { Icon } from "@fluentui/react/lib/Icon"
import { AnimationClassNames } from "@fluentui/react/lib/Styling"
import AboutTab from "./settings/about"
import { Pivot, PivotItem, FocusTrapZone } from "@fluentui/react"
import AppTabContainer from "../containers/settings/app-container"
import RulesTab from "./settings/rules"
import ServiceTabContainer from "../containers/settings/service-container"
import LayoutTab from "./settings/layout"
import { initTouchBarWithTexts } from "../scripts/utils"
import { useAppSelector, useAppDispatch } from "../scripts/reducer"
import { exitSettings } from "../scripts/models/app"
import { makeStyles, Spinner } from "@fluentui/react-components"
import { FlatButton } from "./utils/FlatButton"
import { FlatButtonGroup } from "./utils/FlatButtonGroup"
import { MPTabPanel } from "./motion/mp"

const useSettingsClasses = makeStyles({
    pivot: { height: "100%" },
    settingsGroup: {
        position: "absolute",
        top: "70px",
        left: "calc(50% - 404px)",
    },
})

const Settings: React.FC = () => {
    const dispatch = useAppDispatch()
    const settingsClasses = useSettingsClasses()
    // #057: the selected tab drives the panel's entrance.
    const [tab, setTab] = useState<string>("rules")

    const display = useAppSelector(s => s.app.settings.display)
    // 后台拉取订阅源（fetchingItems）不锁设置：刷新是只读的网络过程，
    // 规则/服务/偏好等页签不依赖最新拉取结果，不应被遮罩挡住操作。
    const blocked = useAppSelector(
        s =>
            !s.app.sourceInit ||
            s.app.syncing ||
            s.app.settings.saving
    )
    const exitting = useAppSelector(s => s.app.settings.saving)

    const exittingRef = useRef(exitting)
    exittingRef.current = exitting

    const close = useCallback(() => dispatch(exitSettings()), [])

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !exittingRef.current) close()
        }
        if (display) {
            if (globalThis.utils.platform === "darwin")
                globalThis.utils.destroyTouchBar()
            document.body.addEventListener("keydown", onKeyDown)
        } else if (globalThis.utils.platform === "darwin") {
            initTouchBarWithTexts()
        }
        return () => {
            document.body.removeEventListener("keydown", onKeyDown)
        }
    }, [display])

    return (
        display && (
            <div className="settings-container">
                <FlatButtonGroup styleClass={settingsClasses.settingsGroup}>
                    <FlatButton
                        disabled={exitting}
                        title={intl.get("settings.exit")}
                        ariaLabel={intl.get("settings.exit")}
                        onClick={close}>
                        <Icon iconName="Back" />
                    </FlatButton>
                </FlatButtonGroup>
                <div className={"settings " + AnimationClassNames.slideUpIn20}>
                    {blocked && (
                        <FocusTrapZone
                            isClickableOutsideFocusTrap={true}
                            className="loading">
                            <Spinner
                                label={intl.get("settings.fetching")}
                                labelPosition="below"
                                size="tiny"
                                tabIndex={0}
                            />
                        </FocusTrapZone>
                    )}
                    <Pivot
                        className={settingsClasses.pivot}
                        selectedKey={tab}
                        onLinkClick={item =>
                            setTab(item.props.itemKey || "rules")
                        }>
                        <PivotItem
                            itemKey="rules"
                            headerText={intl.get("settings.rules")}
                            itemIcon="FilterSettings">
                            <MPTabPanel active={tab === "rules"}>
                                <RulesTab />
                            </MPTabPanel>
                        </PivotItem>
                        <PivotItem
                            itemKey="service"
                            headerText={intl.get("settings.service")}
                            itemIcon="CloudImportExport">
                            <MPTabPanel active={tab === "service"}>
                                <ServiceTabContainer />
                            </MPTabPanel>
                        </PivotItem>
                        <PivotItem
                            itemKey="app"
                            headerText={intl.get("settings.app")}
                            itemIcon="Settings">
                            <MPTabPanel active={tab === "app"}>
                                <AppTabContainer />
                            </MPTabPanel>
                        </PivotItem>
                        <PivotItem
                            itemKey="layout"
                            headerText={intl.get("settings.layout")}
                            itemIcon="ViewAll">
                            <MPTabPanel active={tab === "layout"}>
                                <LayoutTab />
                            </MPTabPanel>
                        </PivotItem>
                        <PivotItem
                            itemKey="about"
                            headerText={intl.get("settings.about")}
                            itemIcon="Info">
                            <MPTabPanel active={tab === "about"}>
                                <AboutTab />
                            </MPTabPanel>
                        </PivotItem>
                    </Pivot>
                </div>
            </div>
        )
    )
}

export default Settings
