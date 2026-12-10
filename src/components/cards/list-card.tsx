import * as React from "react"
import intl from "react-intl-universal"
import { makeStyles, mergeClasses } from "@griffel/react"
import { Card } from "./card"
import CardInfo from "./info"
import Highlights from "./highlights"
import TranslateButton from "./translate-button"
import SummaryButton from "./summary-button"
import SummaryBody from "./summary-body"
import { ViewConfigs } from "../../schema-types"
import { SourceTextDirection } from "../../scripts/models/source"
import { useCardTranslation } from "../utils/hooks/useCardTranslation"
import { useCardSummary } from "../utils/hooks/useCardSummary"

const useStyles = makeStyles({
    // Reserve the top right corner for the two card buttons, so the source name
    // and time in the info row never run underneath them.
    data: {
        paddingRight: "26px",
        "& .info": { paddingRight: "26px" },
    },
    // The cover stays square, so only one number drives it. Type sizes keep
    // their original leading (+4px for the title, +4px for the snippet).
    metrics: {
        "fontFamily": "var(--fr-card-font-family, inherit)",
        "& div.head": {
            width: "var(--fr-list-cover-height, 80px)",
            height: "var(--fr-list-cover-height, 80px)",
        },
        "& div.head img": {
            width: "var(--fr-list-cover-height, 80px)",
            height: "var(--fr-list-cover-height, 80px)",
        },
        "& h3.title": {
            fontSize: "var(--fr-list-title-size, 14px)",
            lineHeight: "calc(var(--fr-list-title-size, 14px) + 4px)",
        },
        "& p.snippet": {
            "fontSize": "calc(var(--fr-card-snippet-size, 14px) - 2px)",
            "lineHeight": "calc(var(--fr-card-snippet-size, 14px) + 2px)",
            // The static sheet clamps the snippet to 2 lines; the setting moves
            // that clamp instead of the row height, and the row grows with it.
            "-webkit-line-clamp": "var(--fr-list-snippet-lines, 2)",
        },
    },
})

const className = (props: Card.Props, summaryOpen: boolean) => {
    let cn = ["card", "list-card"]
    if (props.item.hidden) cn.push("hidden")
    if (props.selected) cn.push("selected")
    if (summaryOpen) cn.push("summary-on")
    if (props.viewConfigs & ViewConfigs.FadeRead && props.item.hasRead)
        cn.push("read")
    if (props.source.textDir === SourceTextDirection.RTL) cn.push("rtl")
    return cn.join(" ")
}

const ListCard: React.FunctionComponent<Card.Props> = props => {
    const classes = useStyles()
    const { title, snippet, filter } = useCardTranslation(
        props.item,
        props.filter
    )
    const summary = useCardSummary(props.item)
    // The block stays mounted for the exit animation, so the swap back to the
    // snippet happens at the end of the fade instead of before it.
    const showSummary = summary.open || summary.closing

    return (
        <div
            className={mergeClasses(
                className(props, showSummary),
                classes.metrics
            )}
            {...Card.bindEventsToProps(props)}
            data-iid={props.item._id}
            data-is-focusable>
            {props.item.thumb && props.viewConfigs & ViewConfigs.ShowCover ? (
                <div className="head">
                    <img src={props.item.thumb} />
                </div>
            ) : null}
            <div className={mergeClasses("data", classes.data)}>
                <CardInfo source={props.source} item={props.item} />
                <h3 className="title">
                    <Highlights text={title} filter={filter} title />
                </h3>
                {showSummary ? (
                    <SummaryBody
                        record={summary.record}
                        closing={summary.closing}
                    />
                ) : (
                    Boolean(props.viewConfigs & ViewConfigs.ShowSnippet) && (
                        <p className="snippet">
                            <Highlights text={snippet} filter={filter} />
                        </p>
                    )
                )}
            </div>
            <SummaryButton
                summary={summary}
                glyph={intl.get("cardSummary.glyph")}
            />
            <TranslateButton item={props.item} />
        </div>
    )
}

export default ListCard
