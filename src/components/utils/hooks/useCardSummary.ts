import { useCallback, useEffect, useState } from "react"
import intl from "react-intl-universal"
import { RSSItem } from "../../../scripts/models/item"
import { requestSummary, SummaryRecord } from "../../../scripts/article-summary"
import { cardSummaryText } from "../../../scripts/card-summary"
import { useArticleSummary } from "./useArticleSummary"

export interface CardSummaryState {
    // The card body is showing the summary instead of the snippet.
    open: boolean
    // Kept mounted for the length of the exit, so the collapse is animated
    // instead of the block disappearing between two frames.
    closing: boolean
    record?: SummaryRecord
    loading: boolean
    failed: boolean
    // Tooltip/aria text for the corner button.
    hint: string
    toggle: () => void
}

// Long enough to see the block leave, short enough that the card does not feel
// stuck while the snippet is already waiting behind it.
const CLOSE_MS = 150

// The summary itself is cached in the shared renderer store (the same one the
// article panel uses), so a card that is scrolled out and back in keeps its
// answer without paying for a second request. Only "is this card expanded"
// belongs to the card.
export function useCardSummary(item: RSSItem): CardSummaryState {
    const record = useArticleSummary(item._id)
    const [open, setOpen] = useState(false)
    const [closing, setClosing] = useState(false)
    const loading = record?.status === "loading"
    const failed = record?.status === "error"

    useEffect(() => {
        if (!closing) return
        const timer = setTimeout(() => {
            setClosing(false)
            setOpen(false)
        }, CLOSE_MS)
        return () => clearTimeout(timer)
    }, [closing])

    const toggle = useCallback(() => {
        if (loading) return
        // A second click while the block is leaving brings it back rather than
        // queueing another collapse.
        if (closing) {
            setClosing(false)
            return
        }
        // First click expands and asks; a failed answer keeps the card open and
        // the next click retries, so the error line is not a dead end.
        if (open && !failed) {
            setClosing(true)
            return
        }
        setOpen(true)
        if (!record || failed) {
            requestSummary(item._id, item.title, cardSummaryText(item))
        }
    }, [open, closing, loading, failed, record, item])

    // The feeds render through a virtualized Fluent <List>, which caches the
    // height of every page it has measured. A card that grows or shrinks has to
    // be announced, or the rows below keep their old offsets and the summary
    // overlaps them until the next window resize.
    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            window.dispatchEvent(new Event("resize"))
        })
        return () => cancelAnimationFrame(frame)
    }, [open, closing, record?.status, record?.tldr, record?.text])

    const hint = loading
        ? intl.get("cardSummary.loading")
        : open && !failed
        ? intl.get("cardSummary.showOriginal")
        : intl.get("cardSummary.action")

    return { open, closing, record, loading, failed, hint, toggle }
}
