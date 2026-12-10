import intl from "react-intl-universal"
import { SummaryRecord } from "./article-summary"
import { RSSItem } from "./models/item"
import { domParser, htmlDecode } from "./utils"

// A card has no <webview> to read from, so the text to summarize comes out of
// the feed itself: the item's own content with the markup taken off, falling
// back to the teaser the list already shows. The main process caps its input
// anyway; this cap only keeps the IPC hop small.
const MAX_CARD_CHARS = 8000

// Blocks whose text is never part of the article.
const DROPPED = "script,style,noscript,template,iframe,svg,figure,form"

function plain(markup: string): string {
    if (!markup) return ""
    // Most snippets arrive already decoded and without a single tag; parsing
    // those would only cost time.
    if (!/[<&]/.test(markup)) return markup.trim()
    const doc = domParser.parseFromString(markup, "text/html")
    doc.querySelectorAll(DROPPED).forEach(node => node.parentNode?.removeChild(node))
    const text = doc.body?.textContent || ""
    return text.replace(/\s+/g, " ").trim()
}

export function cardSummaryText(item: RSSItem): string {
    let text = plain(item.content || "")
    const snippet = plain(item.snippet || "")
    if (snippet.length > text.length) text = snippet
    if (!text) text = htmlDecode(item.title || "")
    return text.slice(0, MAX_CARD_CHARS)
}

// The card has no room for a whole error dialog, so the reason is folded into
// one short line with the same wording the article panel uses.
export function cardSummaryError(record: SummaryRecord): string {
    if (record.code === "no-key") return intl.get("summary.noKey")
    return intl.get("summary.failed", {
        error: record.message || record.code || "",
    })
}
