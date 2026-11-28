// 任务栏角标：把未读数画成「彩色圆底 + 白色数字」，交给主进程 setOverlayIcon。
// 主进程没有 canvas，所以图片在渲染进程画好，只把 dataURL 传过去。
import intl from "react-intl-universal"

export const BADGE_MAX = 99

// 数量分三档配色，越堆越多越刺眼。0 表示未读清零（不画）。
const BADGE_TIERS: { upto: number; color: string }[] = [
    { upto: 9, color: "#1F6FEB" },
    { upto: 49, color: "#E8590C" },
    { upto: Infinity, color: "#C42B1C" },
]

export function badgeColor(count: number): string {
    const tier = BADGE_TIERS.find(t => count <= t.upto) || BADGE_TIERS[2]
    return tier.color
}

export function drawBadge(canvas: HTMLCanvasElement, count: number) {
    const size = 64
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, size, size)

    const shown = Math.max(1, Math.min(Math.floor(count) || 1, BADGE_MAX))
    // 圆留一点透明外边，系统缩到任务栏上时不顶边。
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2)
    ctx.fillStyle = badgeColor(shown)
    ctx.fill()
    // 白圈：叠在深浅不同的图标上都分得开。
    ctx.lineWidth = size * 0.07
    ctx.strokeStyle = "rgba(255,255,255,0.95)"
    ctx.stroke()

    const text = String(shown)
    const fontSize = size * (text.length >= 3 ? 0.42 : text.length === 2 ? 0.52 : 0.62)
    ctx.font = `700 ${fontSize}px "Segoe UI", "Microsoft YaHei", sans-serif`
    ctx.fillStyle = "#FFFFFF"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText(text, size / 2, size / 2 + size * 0.02)
}

let currentCount = 0
// undefined = 还没发过，null = 已经清过一次
let lastPayload: string | null | undefined = undefined

function applyBadge() {
    const enabled = window.settings.getAppBadge()
    let payload: string | null = null
    let description = ""
    if (enabled && currentCount > 0) {
        const canvas = document.createElement("canvas")
        drawBadge(canvas, currentCount)
        payload = canvas.toDataURL("image/png")
        description = intl.get("app.badgeDescription", {
            count: Math.min(currentCount, BADGE_MAX),
        })
    }
    if (payload === lastPayload) return
    lastPayload = payload
    window.utils.setAppBadgeImage(payload, description)
}

// 未读数变化时调用；数值不变时不会重复发 IPC。
export function setUnreadBadge(count: number) {
    const next = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
    if (next === currentCount) return
    currentCount = next
    applyBadge()
}

// 设置里开关角标后立刻重画/清掉，不用等下一次未读数变化。
export function refreshAppBadge() {
    lastPayload = undefined
    applyBadge()
}
