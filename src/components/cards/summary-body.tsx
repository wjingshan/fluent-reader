import * as React from "react"
import intl from "react-intl-universal"
import { SummaryRecord } from "../../scripts/article-summary"
import { cardSummaryError } from "../../scripts/card-summary"
import { MP_EO, MPSpinner } from "../motion/mp"

// The card body with the summary in it. Nothing here is clamped: the card grows
// to whatever the answer needs, which is the whole point of the feature, and the
// hook that owns the button announces the new height to the virtualized feed.
const SummaryBody: React.FunctionComponent<{
    record?: SummaryRecord
    closing?: boolean
}> = ({ record, closing }) => {
    const ref = React.useRef<HTMLDivElement>(null)
    const status = record?.status || "loading"
    const points = record?.points || []
    const details = record?.details || []
    const plain = !record?.tldr && points.length === 0 && record?.text

    // The blocks arrive in reading order rather than all at once: the label
    // leads, the one-line answer follows, then each bullet a beat later. 45ms of
    // stagger is enough to read as "unfolding" without feeling slow.
    React.useEffect(() => {
        const el = ref.current
        if (!el) return
        const reduced = window.matchMedia?.(
            "(prefers-reduced-motion: reduce)"
        )?.matches
        if (reduced) return
        const blocks = Array.from(el.children) as HTMLElement[]
        const animations = blocks.map((block, index) =>
            block.animate(
                [
                    { opacity: 0, transform: "translateY(7px)" },
                    { opacity: 1, transform: "translateY(0)" },
                ],
                {
                    duration: 260,
                    delay: index * 45,
                    easing: MP_EO,
                    fill: "backwards",
                }
            )
        )
        return () => animations.forEach(animation => animation.cancel())
    }, [status, record?.tldr, points.length, details.length, record?.text])

    // The exit is the entrance read backwards and shorter: the whole block
    // lifts a few pixels and fades, and only then does the snippet come back.
    React.useEffect(() => {
        const el = ref.current
        if (!el || !closing) return
        const reduced = window.matchMedia?.(
            "(prefers-reduced-motion: reduce)"
        )?.matches
        if (reduced) return
        const animation = el.animate(
            [
                { opacity: 1, transform: "translateY(0)" },
                { opacity: 0, transform: "translateY(-6px)" },
            ],
            { duration: 150, easing: MP_EO, fill: "forwards" }
        )
        return () => animation.cancel()
    }, [closing])

    return (
        <div className="fr-sum" data-status={status} data-closing={closing || undefined}>
            <div className="fr-sum-inner" ref={ref}>
                {status === "loading" ? (
                    <div className="fr-sum-wait">
                        <MPSpinner
                            size={14}
                            label={intl.get("cardSummary.loading")}
                        />
                        <span>{intl.get("cardSummary.loading")}</span>
                    </div>
                ) : status === "error" ? (
                    <div className="fr-sum-error">
                        {cardSummaryError(record)}
                    </div>
                ) : (
                    <>
                        <div className="fr-sum-label">
                            {intl.get("cardSummary.label")}
                        </div>
                        {record?.tldr ? (
                            <p className="fr-sum-tldr">{record.tldr}</p>
                        ) : null}
                        {points.length > 0 ? (
                            <ul className="fr-sum-points">
                                {points.map((point, index) => (
                                    <li key={index}>{point}</li>
                                ))}
                            </ul>
                        ) : null}
                        {details.length > 0 ? (
                            <ul className="fr-sum-details">
                                {details.map((detail, index) => (
                                    <li key={index}>{detail}</li>
                                ))}
                            </ul>
                        ) : null}
                        {plain ? (
                            <p className="fr-sum-raw">{record.text}</p>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    )
}

export default SummaryBody
