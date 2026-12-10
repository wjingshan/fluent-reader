import * as React from "react"
import intl from "react-intl-universal"
import { makeStyles, mergeClasses } from "@griffel/react"
import { Card } from "./card"
import CardInfo from "./info"
import Highlights from "./highlights"
import TranslateButton from "./translate-button"
import SummaryButton from "./summary-button"
import SummaryBody from "./summary-body"
import { SourceTextDirection } from "../../scripts/models/source"
import { useCardTranslation } from "../utils/hooks/useCardTranslation"
import { useCardSummary } from "../utils/hooks/useCardSummary"

const useStyles = makeStyles({
    // The cover keeps its 200:160 shape (1.25) as its height moves. The static
    // sheet caps the row at 160px, which is exactly the cover height and would
    // clip the text once the type scales up, so the cap is lifted: the row now
    // follows whichever of cover and text is taller, unchanged at the defaults.
    metrics: {
        "maxHeight": "none",
        // The card fills the window minus the inset on each side: inset 0 means
        // edge to edge, and a large inset pulls it back to a comfortable
        // reading width on a wide screen. The old fixed 700px cap is gone on
        // purpose — it made every inset value a no-op on a wide window.
        "width": "calc(100% - 2 * var(--fr-magazine-inset, 0px))",
        // The cell is now full width, so the card centres itself and the inset
        // ends up equal on both sides. Without this the inset only showed on
        // the right, with the card glued to the left edge.
        "marginLeft": "auto",
        "marginRight": "auto",
        // The static sheet leaves the card content-box, so a percentage width
        // plus 48px of padding would overflow the window by exactly the padding
        // and push the centring off by half of it.
        "boxSizing": "border-box",
        "fontFamily": "var(--fr-card-font-family, inherit)",
        // The static sheet only sets a background on :hover, so the rest state
        // has to come from here. Both are variables: following the theme yields
        // transparent / white, a chosen colour yields the same colour twice.
        "backgroundColor": "var(--fr-magazine-bg, transparent)",
        ":hover": {
            backgroundColor: "var(--fr-magazine-bg-hover, var(--white))",
        },
        // The static sheet clears the background while pressed; keeping the
        // variable here means a chosen colour does not blink away on click.
        ":active": {
            backgroundColor: "var(--fr-magazine-bg, transparent)",
        },
        "& div.head": {
            width: "calc(var(--fr-magazine-cover-height, 160px) * 1.25)",
            height: "var(--fr-magazine-cover-height, 160px)",
        },
        "& div.head img": {
            width: "calc(var(--fr-magazine-cover-height, 160px) * 1.25)",
            height: "var(--fr-magazine-cover-height, 160px)",
        },
        // Magazine type rides 2px above the shared card title size, so the
        // 18px default is preserved while one slider still moves both.
        "& h3.title": {
            fontSize: "calc(var(--fr-card-title-size, 16px) + 2px)",
            lineHeight: "calc(var(--fr-card-title-size, 16px) + 11px)",
        },
        "& p.snippet": {
            fontSize: "var(--fr-card-snippet-size, 14px)",
            lineHeight: "calc(var(--fr-card-snippet-size, 14px) + 7px)",
        },
    },
})

const className = (props: Card.Props, summaryOpen: boolean) => {
    let cn = ["card", "magazine-card"]
    if (props.item.hasRead) cn.push("read")
    if (props.item.hidden) cn.push("hidden")
    if (summaryOpen) cn.push("summary-on")
    if (props.source.textDir === SourceTextDirection.RTL) cn.push("rtl")
    return cn.join(" ")
}

const MagazineCard: React.FunctionComponent<Card.Props> = props => {
    const classes = useStyles()
    // The card's 24px padding is empty space, so the button sits in its top
    // right corner without covering either the cover image or the title.
    const { title, snippet, filter } = useCardTranslation(
        props.item,
        props.filter
    )
    // The summary replaces the snippet in place; the card grows downwards with
    // it instead of staying at the row's static height.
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
            {props.item.thumb ? (
                <div className="head">
                    <img src={props.item.thumb} />
                </div>
            ) : null}
            <div className="data">
                <div>
                    <h3 className="title">
                        <Highlights text={title} filter={filter} title />
                    </h3>
                    {showSummary ? (
                        <SummaryBody
                            record={summary.record}
                            closing={summary.closing}
                        />
                    ) : (
                        <p className="snippet">
                            <Highlights text={snippet} filter={filter} />
                        </p>
                    )}
                </div>
                <CardInfo source={props.source} item={props.item} showCreator />
            </div>
            <SummaryButton
                summary={summary}
                glyph={intl.get("cardSummary.glyph")}
            />
            <TranslateButton item={props.item} />
        </div>
    )
}

export default MagazineCard
