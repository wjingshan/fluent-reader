import { makeStyles, tokens } from "@fluentui/react-components"

// Styles for the subscription manager. Everything is scoped here so the page
// does not depend on the global settings CSS.
export const useManagerStyles = makeStyles({
    // Motion Prompt #050 · MIT License (c) 2026 Shohei Ohtaki
    // https://showheyohtaki.github.io/motion-prompt/#050
    // The panel slides in from the left edge over 0.38 s easeOutCubic
    // (x = −100% + 100%·a). The element dims the page behind with a 0.36 scrim;
    // here the drawer is the whole window, so there is nothing left to dim.
    root: {
        "position": "fixed",
        "top": "0",
        "left": "0",
        "right": "0",
        "bottom": "0",
        "zIndex": 60,
        "display": "flex",
        "flexDirection": "column",
        "backgroundColor": tokens.colorNeutralBackground3,
        "color": tokens.colorNeutralForeground1,
        "fontSize": tokens.fontSizeBase300,
        "overflow": "hidden",
        "animationName": {
            from: { transform: "translateX(-100%)" },
            to: { transform: "translateX(0)" },
        },
        "animationDuration": "0.38s",
        "animationTimingFunction": "cubic-bezier(0.215, 0.61, 0.355, 1)",
        "animationFillMode": "backwards",
        "@media (prefers-reduced-motion: reduce)": {
            animationDuration: "1ms",
        },
    },
    header: {
        display: "flex",
        alignItems: "center",
        gap: "14px",
        flex: "0 0 62px",
        padding: "0 16px",
        borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
        backgroundColor: tokens.colorNeutralBackground1,
        boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
        zIndex: 2,
    },
    backButton: {
        minWidth: "auto",
        paddingLeft: "8px",
        paddingRight: "10px",
    },
    titles: {
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        minWidth: "0",
    },
    title: {
        fontSize: tokens.fontSizeBase500,
        fontWeight: tokens.fontWeightSemibold,
        lineHeight: "22px",
        whiteSpace: "nowrap",
    },
    subtitle: {
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground3,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    headerActions: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        marginLeft: "auto",
    },
    search: {
        width: "248px",
        minWidth: "120px",
    },
    addBar: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flex: "0 0 50px",
        padding: "0 16px",
        borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
        backgroundColor: tokens.colorNeutralBackground3,
    },
    addInput: {
        width: "420px",
        maxWidth: "60%",
    },
    body: {
        display: "grid",
        gridTemplateColumns: "264px minmax(0, 1fr) 348px",
        flex: "1 1 auto",
        minHeight: "0",
    },
    pane: {
        display: "flex",
        flexDirection: "column",
        minHeight: "0",
        minWidth: "0",
        backgroundColor: tokens.colorNeutralBackground1,
    },
    treePane: {
        borderRight: `1px solid ${tokens.colorNeutralStroke1}`,
        backgroundColor: tokens.colorNeutralBackground3,
    },
    inspectorPane: {
        borderLeft: `1px solid ${tokens.colorNeutralStroke1}`,
        backgroundColor: tokens.colorNeutralBackground3,
    },

    /* ---------- group tree ---------- */
    treeHead: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 14px 8px",
        borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
        fontSize: tokens.fontSizeBase100,
        fontWeight: tokens.fontWeightSemibold,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        color: tokens.colorNeutralForeground3,
    },
    treeScroll: {
        flex: "1 1 auto",
        minHeight: "0",
        overflowY: "auto",
        padding: "2px 8px 10px",
    },
    treeItem: {
        "display": "flex",
        "alignItems": "center",
        "gap": "6px",
        "height": "34px",
        "paddingLeft": "6px",
        "paddingRight": "4px",
        "borderRadius": "5px",
        "cursor": "pointer",
        "color": tokens.colorNeutralForeground2,
        "position": "relative",
        "userSelect": "none",
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground3Hover,
        },
    },
    treeItemActive: {
        "backgroundColor": tokens.colorNeutralBackground1,
        "color": tokens.colorNeutralForeground1,
        "fontWeight": tokens.fontWeightSemibold,
        "boxShadow": `inset 3px 0 0 0 ${tokens.colorBrandBackground}, 0 1px 2px rgba(0, 0, 0, 0.05)`,
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground1,
        },
    },
    // Motion Prompt #052 · MIT License (c) 2026 Shohei Ohtaki
    // https://showheyohtaki.github.io/motion-prompt/#052
    // The row grows and pushes the rows below it down over 0.35 s
    // easeInOutCubic; the chevron turns with it. (The element rotates 180°
    // because its chevron points down; this tree's points right, so it is the
    // same swing to 90°.)
    treeChevron: {
        width: "14px",
        height: "14px",
        flexShrink: 0,
        color: tokens.colorNeutralForeground3,
        transitionProperty: "transform, color",
        transitionDuration: "0.35s",
        transitionTimingFunction: "cubic-bezier(0.645, 0.045, 0.355, 1)",
        "@media (prefers-reduced-motion: reduce)": {
            transitionDuration: "1ms",
        },
    },
    treeChevronOpen: {
        transform: "rotate(90deg)",
        color: tokens.colorBrandForeground1,
    },
    treeChildren: {
        "display": "grid",
        "gridTemplateRows": "0fr",
        "transitionProperty": "grid-template-rows",
        "transitionDuration": "0.35s",
        "transitionTimingFunction": "cubic-bezier(0.645, 0.045, 0.355, 1)",
        "@media (prefers-reduced-motion: reduce)": {
            transitionDuration: "1ms",
        },
    },
    treeChildrenOpen: {
        gridTemplateRows: "1fr",
    },
    treeChildrenInner: {
        "minHeight": "0",
        "overflow": "hidden",
        "opacity": 0,
        "transitionProperty": "opacity",
        "transitionDuration": "0.35s",
        "transitionTimingFunction": "cubic-bezier(0.645, 0.045, 0.355, 1)",
    },
    // The element fades the revealed lines in with the same amount it opens by.
    treeChildrenInnerOpen: {
        opacity: 1,
    },
    treeDot: {
        width: "7px",
        height: "7px",
        borderRadius: "2px",
        flexShrink: 0,
    },
    // Solid, always-visible accent bar per group: the quickest way to tell
    // categories apart while scanning the tree.
    treeGroupBar: {
        width: "3px",
        height: "16px",
        borderRadius: "2px",
        flexShrink: 0,
        marginLeft: "1px",
        marginRight: "-1px",
    },
    treeLabel: {
        flex: "1 1 auto",
        minWidth: "0",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        fontSize: tokens.fontSizeBase200,
    },
    treeCount: {
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        fontVariantNumeric: "tabular-nums",
        flexShrink: 0,
    },
    treeChild: {
        paddingLeft: "26px",
        height: "30px",
    },
    treeChildLabel: {
        fontSize: tokens.fontSizeBase200,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        flex: "1 1 auto",
        minWidth: "0",
    },
    treeIconButton: {
        minWidth: "20px",
        width: "20px",
        height: "20px",
        padding: "0",
        flexShrink: 0,
        color: tokens.colorNeutralForeground3,
        opacity: 0.65,
    },
    treeSep: {
        height: "1px",
        backgroundColor: tokens.colorNeutralStroke1,
        margin: "8px 6px",
    },
    treeInput: {
        minWidth: "0",
        flex: "1 1 auto",
    },
    newGroupButton: {
        justifyContent: "flex-start",
        margin: "4px 8px 6px",
        color: tokens.colorNeutralForeground3,
        border: `1px dashed ${tokens.colorNeutralStroke2}`,
    },

    /* ---------- filters + table ---------- */
    filters: {
        display: "flex",
        alignItems: "center",
        gap: "6px",
        flex: "0 0 48px",
        padding: "0 12px",
        borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
        backgroundColor: tokens.colorNeutralBackground1,
        overflowX: "auto",
    },
    // Motion Prompt #061 · MIT License (c) 2026 Shohei Ohtaki
    // https://showheyohtaki.github.io/motion-prompt/#061
    // Each change takes 0.15 s easeOutCubic: the chip widens 18 px to make room
    // for a check mark, and its fill, border and text turn brand blue.
    chip: {
        "height": "28px",
        "padding": "0 11px",
        "borderRadius": "14px",
        "border": "1px solid transparent",
        "backgroundColor": tokens.colorNeutralBackground3,
        "color": tokens.colorNeutralForeground2,
        "fontSize": tokens.fontSizeBase200,
        "whiteSpace": "nowrap",
        "cursor": "pointer",
        "display": "inline-flex",
        "alignItems": "center",
        "flexShrink": 0,
        "transitionProperty":
            "background-color, border-color, color, padding-left",
        "transitionDuration": "0.15s",
        "transitionTimingFunction": "cubic-bezier(0.215, 0.61, 0.355, 1)",
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground4,
        },
        "@media (prefers-reduced-motion: reduce)": {
            transitionDuration: "1ms",
        },
    },
    // 12 px check + 6 px gap = the 18 px the chip grows by when it turns on.
    // Kept mounted at zero width so the chip's own width can transition.
    chipCheck: {
        "display": "inline-flex",
        "alignItems": "center",
        "justifyContent": "center",
        "width": "0px",
        "overflow": "hidden",
        "opacity": 0,
        "color": tokens.colorBrandForeground1,
        "transitionProperty": "width, opacity, margin-right",
        "transitionDuration": "0.15s",
        "transitionTimingFunction": "cubic-bezier(0.215, 0.61, 0.355, 1)",
        "@media (prefers-reduced-motion: reduce)": {
            transitionDuration: "1ms",
        },
    },
    chipCheckOn: {
        width: "12px",
        opacity: 1,
        marginRight: "6px",
    },
    chipActive: {
        "backgroundColor": tokens.colorNeutralBackground1,
        "color": tokens.colorBrandForeground1,
        "border": `1px solid ${tokens.colorBrandStroke1}`,
        "fontWeight": tokens.fontWeightSemibold,
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground1,
        },
    },
    chipCount: {
        marginLeft: "4px",
        color: tokens.colorNeutralForeground3,
        fontSize: tokens.fontSizeBase100,
    },
    sortWrap: {
        display: "flex",
        alignItems: "center",
        gap: "6px",
        marginLeft: "auto",
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground3,
        flexShrink: 0,
    },
    sortDropdown: {
        minWidth: "132px",
    },
    tableScroll: {
        flex: "1 1 auto",
        minHeight: "0",
        overflowY: "auto",
    },
    tableHead: {
        position: "sticky",
        top: "0",
        zIndex: 1,
        display: "grid",
        gridTemplateColumns: "26px minmax(0,1fr) 112px 58px 96px 86px",
        columnGap: "10px",
        alignItems: "center",
        height: "32px",
        padding: "0 14px",
        backgroundColor: tokens.colorNeutralBackground3,
        borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
    },
    thButton: {
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: "4px",
        padding: "0",
        border: "none",
        background: "none",
        color: "inherit",
        cursor: "pointer",
        fontSize: "inherit",
        letterSpacing: "inherit",
        textTransform: "inherit",
    },
    thButtonRight: {
        justifyContent: "flex-end",
    },
    thSorted: {
        color: tokens.colorBrandForeground1,
    },
    row: {
        "display": "grid",
        "gridTemplateColumns": "26px minmax(0,1fr) 112px 58px 96px 86px",
        "columnGap": "10px",
        "alignItems": "center",
        "height": "52px",
        "padding": "0 14px",
        "borderBottom": `1px solid ${tokens.colorNeutralStroke2}`,
        "cursor": "pointer",
        "position": "relative",
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground2,
        },
    },
    // Very light zebra striping so dense rows stay scannable. Deliberately one
    // step softer than the hover token, otherwise alternating rows read like
    // selected rows on dark surfaces.
    rowAlt: {
        "backgroundColor": tokens.colorNeutralBackground2,
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground2Hover,
        },
    },
    rowActive: {
        backgroundColor: tokens.colorNeutralBackground3,
        boxShadow: `inset 3px 0 0 ${tokens.colorBrandBackground}`,
    },
    feed: {
        display: "flex",
        alignItems: "center",
        gap: "9px",
        minWidth: "0",
    },
    avatar: {
        width: "24px",
        height: "24px",
        borderRadius: "5px",
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
        fontSize: "11px",
        fontWeight: tokens.fontWeightBold,
        overflow: "hidden",
    },
    avatarImage: {
        width: "100%",
        height: "100%",
        objectFit: "cover",
    },
    feedMeta: {
        display: "flex",
        flexDirection: "column",
        gap: "1px",
        minWidth: "0",
    },
    feedName: {
        fontSize: tokens.fontSizeBase300,
        fontWeight: tokens.fontWeightMedium,
        lineHeight: "18px",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    feedUrl: {
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        lineHeight: "14px",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    groupChip: {
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        maxWidth: "100%",
        padding: "2px 7px",
        borderRadius: "5px",
        border: "1px solid transparent",
        color: tokens.colorNeutralForeground2,
        fontSize: tokens.fontSizeBase100,
        fontWeight: tokens.fontWeightMedium,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    groupChipEmpty: {
        backgroundColor: "transparent",
        border: `1px dashed ${tokens.colorNeutralStroke2}`,
        color: tokens.colorNeutralForeground3,
    },
    groupDot: {
        width: "5px",
        height: "5px",
        borderRadius: "1.5px",
        flexShrink: 0,
    },
    unread: {
        textAlign: "right",
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground2,
        fontVariantNumeric: "tabular-nums",
    },
    unreadZero: {
        color: tokens.colorNeutralForeground4,
    },
    updated: {
        textAlign: "right",
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground3,
        fontVariantNumeric: "tabular-nums",
    },
    status: {
        display: "flex",
        alignItems: "center",
        gap: "5px",
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        whiteSpace: "nowrap",
    },
    statusDot: {
        width: "6px",
        height: "6px",
        borderRadius: "50%",
        flexShrink: 0,
        backgroundColor: tokens.colorStatusSuccessForeground1,
    },
    statusStale: {
        color: tokens.colorStatusWarningForeground1,
    },
    statusStaleDot: {
        backgroundColor: tokens.colorStatusWarningForeground1,
    },
    statusError: {
        color: tokens.colorStatusDangerForeground1,
    },
    statusErrorDot: {
        backgroundColor: tokens.colorStatusDangerForeground1,
    },
    statusHidden: {
        color: tokens.colorNeutralForeground3,
    },
    statusHiddenDot: {
        backgroundColor: tokens.colorNeutralForeground3,
    },
    empty: {
        flex: "1 1 auto",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        color: tokens.colorNeutralForeground3,
        padding: "40px",
        textAlign: "center",
    },
    emptyTitle: {
        fontSize: tokens.fontSizeBase400,
        fontWeight: tokens.fontWeightSemibold,
        color: tokens.colorNeutralForeground1,
    },
    listFoot: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flex: "0 0 36px",
        padding: "0 14px",
        borderTop: `1px solid ${tokens.colorNeutralStroke1}`,
        backgroundColor: tokens.colorNeutralBackground3,
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
    },

    /* ---------- inspector ---------- */
    inspectorHead: {
        display: "flex",
        alignItems: "flex-start",
        gap: "10px",
        padding: "14px 16px 12px",
        borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
        backgroundColor: tokens.colorNeutralBackground1,
    },
    inspectorAvatar: {
        width: "36px",
        height: "36px",
        borderRadius: "8px",
        fontSize: "14px",
    },
    inspectorMeta: {
        flex: "1 1 auto",
        minWidth: "0",
    },
    inspectorTitle: {
        fontSize: tokens.fontSizeBase400,
        fontWeight: tokens.fontWeightSemibold,
        lineHeight: "20px",
        wordBreak: "break-word",
    },
    inspectorUrl: {
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        marginTop: "2px",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
    },
    inspectorScroll: {
        flex: "1 1 auto",
        minHeight: "0",
        overflowY: "auto",
        padding: "8px",
    },
    section: {
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        marginBottom: "8px",
        padding: "12px 14px",
        borderRadius: "8px",
        border: `1px solid ${tokens.colorNeutralStroke2}`,
        backgroundColor: tokens.colorNeutralBackground1,
        boxShadow: "0 1px 2px rgba(0, 0, 0, 0.03)",
    },
    sectionTitle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontSize: tokens.fontSizeBase100,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color: tokens.colorNeutralForeground3,
        fontWeight: tokens.fontWeightSemibold,
    },
    field: {
        display: "flex",
        flexDirection: "column",
        gap: "4px",
    },
    fieldRow: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px",
        minHeight: "30px",
    },
    fieldLabel: {
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground2,
        flexShrink: 0,
    },
    control: {
        width: "100%",
        minWidth: "0",
    },
    metrics: {
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "8px",
    },
    metric: {
        border: `1px solid ${tokens.colorNeutralStroke2}`,
        borderRadius: "6px",
        padding: "8px 9px",
        backgroundColor: tokens.colorNeutralBackground2,
    },
    metricValue: {
        fontSize: tokens.fontSizeBase400,
        fontWeight: tokens.fontWeightSemibold,
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    metricLabel: {
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        marginTop: "1px",
    },
    notice: {
        padding: "8px 10px",
        borderRadius: "6px",
        backgroundColor: tokens.colorNeutralBackground2,
        border: `1px solid ${tokens.colorNeutralStroke1}`,
        color: tokens.colorNeutralForeground2,
        fontSize: tokens.fontSizeBase100,
        lineHeight: "18px",
    },
    savedHint: {
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorStatusSuccessForeground1,
        opacity: 0,
        transitionProperty: "opacity",
        transitionDuration: "0.2s",
    },
    savedHintVisible: {
        opacity: 1,
    },
    dangerButton: {
        color: tokens.colorStatusDangerForeground1,
        border: `1px solid ${tokens.colorStatusDangerBorder1}`,
        justifyContent: "flex-start",
    },
    placeholder: {
        flex: "1 1 auto",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        color: tokens.colorNeutralForeground3,
        padding: "24px",
        textAlign: "center",
        fontSize: tokens.fontSizeBase200,
    },

    /* ---------- bulk selection ---------- */
    rowCheckbox: {
        minWidth: "26px",
    },
    rowSelected: {
        "backgroundColor": tokens.colorBrandBackground2,
        ":hover": {
            backgroundColor: tokens.colorBrandBackground2Hover,
        },
    },
    bulkBar: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flex: "0 0 50px",
        padding: "0 14px",
        borderTop: `1px solid ${tokens.colorNeutralStroke1}`,
        backgroundColor: tokens.colorNeutralBackground3,
        boxShadow: "0 -1px 3px rgba(0, 0, 0, 0.04)",
    },
    bulkCount: {
        fontSize: tokens.fontSizeBase200,
        fontWeight: tokens.fontWeightSemibold,
        color: tokens.colorBrandForeground1,
        marginRight: "6px",
        whiteSpace: "nowrap",
    },
    bulkMoveDropdown: {
        minWidth: "150px",
    },
    bulkSpacer: {
        flex: "1 1 auto",
    },

    /* ---------- undo toast ---------- */
    // Motion Prompt #056 · MIT License (c) 2026 Shohei Ohtaki
    // https://showheyohtaki.github.io/motion-prompt/#056
    // Slides in 240 px from the right over 0.35 s easeOutCubic, holds while a
    // 3 px time bar shrinks linearly, then slides out over 0.35 s
    // easeInOutCubic (see toastClosing).
    toast: {
        "position": "absolute",
        "left": "50%",
        "bottom": "64px",
        "transform": "translateX(-50%)",
        "zIndex": 5,
        "display": "flex",
        "alignItems": "center",
        "gap": "10px",
        "padding": "8px 10px 8px 16px",
        "borderRadius": "8px",
        "backgroundColor": tokens.colorNeutralBackgroundInverted,
        "color": tokens.colorNeutralForegroundInverted,
        "boxShadow": tokens.shadow16,
        "fontSize": tokens.fontSizeBase200,
        "maxWidth": "560px",
        "whiteSpace": "nowrap",
        "overflow": "hidden",
        "animationName": {
            from: { transform: "translateX(calc(-50% + 240px))" },
            to: { transform: "translateX(-50%)" },
        },
        "animationDuration": "0.35s",
        "animationTimingFunction": "cubic-bezier(0.215, 0.61, 0.355, 1)",
        "animationFillMode": "backwards",
        "transitionProperty": "transform",
        "transitionDuration": "0.35s",
        "transitionTimingFunction": "cubic-bezier(0.645, 0.045, 0.355, 1)",
        "@media (prefers-reduced-motion: reduce)": {
            animationDuration: "1ms",
            transitionDuration: "1ms",
        },
    },
    toastClosing: {
        transform: "translateX(calc(-50% + 240px))",
    },
    // The time-left line: shrinks over the toast's visible life (TOAST_MS minus
    // the 0.35 s exit), linearly, as in the element.
    toastLife: {
        position: "absolute",
        left: "10px",
        right: "10px",
        bottom: "4px",
        height: "3px",
        borderRadius: "1.5px",
        backgroundColor: tokens.colorBrandStroke2,
        transformOrigin: "left center",
        animationName: {
            from: { transform: "scaleX(1)" },
            to: { transform: "scaleX(0)" },
        },
        animationDuration: "5.65s",
        animationTimingFunction: "linear",
        animationFillMode: "forwards",
        "@media (prefers-reduced-motion: reduce)": {
            animationDuration: "5.65s",
            animationName: "none",
        },
    },
    toastUndo: {
        "background": "none",
        "border": "none",
        "cursor": "pointer",
        "padding": "4px 8px",
        "borderRadius": "4px",
        "fontFamily": "inherit",
        "fontSize": tokens.fontSizeBase200,
        "fontWeight": tokens.fontWeightSemibold,
        "color": tokens.colorBrandForegroundInverted,
        ":hover": {
            backgroundColor: "rgba(255,255,255,0.12)",
            color: tokens.colorBrandForegroundInvertedHover,
        },
    },
    toastClose: {
        "background": "none",
        "border": "none",
        "cursor": "pointer",
        "padding": "4px 6px",
        "borderRadius": "4px",
        "display": "flex",
        "alignItems": "center",
        "color": tokens.colorNeutralForegroundInverted,
        ":hover": {
            backgroundColor: "rgba(255,255,255,0.12)",
        },
    },

    /* ---------- drag & drop ---------- */
    rowDragging: {
        opacity: 0.5,
    },
    treeDropTarget: {
        backgroundColor: tokens.colorBrandBackground2,
        boxShadow: `inset 0 0 0 1.5px ${tokens.colorBrandStroke1}`,
        borderRadius: "6px",
    },

    /* ---------- health cards ---------- */
    healthCards: {
        display: "grid",
        gridTemplateColumns: "repeat(5, 1fr)",
        gap: "10px",
        padding: "12px 14px 4px",
        flexShrink: 0,
    },
    healthCard: {
        "display": "flex",
        "flexDirection": "column",
        "gap": "2px",
        "padding": "11px 12px",
        "borderRadius": "8px",
        "border": "1px solid transparent",
        "cursor": "pointer",
        "textAlign": "left",
        "fontFamily": "inherit",
        ":hover": {
            opacity: 0.9,
        },
    },
    healthCardActive: {
        border: "1.5px solid transparent",
        fontWeight: tokens.fontWeightSemibold,
    },
    healthValue: {
        fontSize: tokens.fontSizeBase500,
        fontWeight: tokens.fontWeightSemibold,
        fontVariantNumeric: "tabular-nums",
        color: tokens.colorNeutralForeground1,
    },
    healthValueWarn: {
        color: tokens.colorStatusWarningForeground1,
    },
    healthLabel: {
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
    },

    /* ---------- fetch failure ---------- */
    chipDangerCount: {
        color: tokens.colorStatusDangerForeground1,
        fontWeight: tokens.fontWeightSemibold,
    },
    healthValueDanger: {
        color: tokens.colorStatusDangerForeground1,
    },

    /* ---------- group reordering ---------- */
    treeGroupDragging: {
        opacity: 0.45,
    },
    treeInsertBefore: {
        boxShadow: `inset 0 2px 0 0 ${tokens.colorBrandStroke1}`,
    },
    treeInsertAfter: {
        boxShadow: `inset 0 -2px 0 0 ${tokens.colorBrandStroke1}`,
    },
    treeGrip: {
        opacity: 0.4,
        cursor: "grab",
        fontSize: "10px",
        color: tokens.colorNeutralForeground3,
        flexShrink: 0,
    },

    /* ---------- inspector error ---------- */
    errorBox: {
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        padding: "10px 12px",
        borderRadius: "8px",
        border: `1px solid ${tokens.colorStatusDangerBorder1}`,
        backgroundColor: tokens.colorStatusDangerBackground1,
        color: tokens.colorStatusDangerForeground1,
        fontSize: tokens.fontSizeBase200,
        overflowWrap: "anywhere",
    },
    errorTitle: {
        display: "flex",
        alignItems: "center",
        gap: "6px",
        fontWeight: tokens.fontWeightSemibold,
        fontSize: tokens.fontSizeBase200,
    },
    errorText: {
        color: tokens.colorNeutralForeground2,
        fontFamily: "Consolas, monospace",
        fontSize: tokens.fontSizeBase100,
        maxHeight: "96px",
        overflow: "auto",
        whiteSpace: "pre-wrap",
    },
    errorActions: {
        display: "flex",
        gap: "8px",
    },

    /* ---------- command palette ---------- */
    // Motion Prompt #049 · MIT License (c) 2026 Shohei Ohtaki
    // https://showheyohtaki.github.io/motion-prompt/#049
    // Scrim rgba(18,20,28) to 0.42 opacity; the window scales 0.9 → 1 with it,
    // both over 0.32 s easeOutCubic.
    paletteBackdrop: {
        position: "absolute",
        top: "0",
        left: "0",
        right: "0",
        bottom: "0",
        zIndex: 8,
        backgroundColor: "rgba(18,20,28,0.42)",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        paddingTop: "12vh",
        animationName: {
            from: { opacity: 0 },
            to: { opacity: 1 },
        },
        animationDuration: "0.32s",
        animationTimingFunction: "cubic-bezier(0.215, 0.61, 0.355, 1)",
        animationFillMode: "backwards",
        "@media (prefers-reduced-motion: reduce)": {
            animationDuration: "1ms",
        },
    },
    palette: {
        width: "560px",
        maxWidth: "calc(100vw - 48px)",
        borderRadius: "10px",
        backgroundColor: tokens.colorNeutralBackground1,
        boxShadow: tokens.shadow28,
        border: `1px solid ${tokens.colorNeutralStroke1}`,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        animationName: {
            from: { opacity: 0, transform: "scale(0.9)" },
            to: { opacity: 1, transform: "scale(1)" },
        },
        animationDuration: "0.32s",
        animationTimingFunction: "cubic-bezier(0.215, 0.61, 0.355, 1)",
        animationFillMode: "backwards",
        "@media (prefers-reduced-motion: reduce)": {
            animationDuration: "1ms",
        },
    },
    paletteInput: {
        border: "none",
        borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
        padding: "12px 14px",
        fontSize: tokens.fontSizeBase300,
        fontFamily: "inherit",
        outline: "none",
        color: tokens.colorNeutralForeground1,
        backgroundColor: tokens.colorNeutralBackground1,
    },
    paletteList: {
        maxHeight: "320px",
        overflowY: "auto",
        padding: "6px",
        display: "flex",
        flexDirection: "column",
    },
    paletteItem: {
        "display": "flex",
        "alignItems": "center",
        "gap": "10px",
        "padding": "8px 10px",
        "borderRadius": "6px",
        "border": "none",
        "background": "none",
        "cursor": "pointer",
        "textAlign": "left",
        "fontFamily": "inherit",
        "fontSize": tokens.fontSizeBase200,
        "color": tokens.colorNeutralForeground1,
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground1Hover,
        },
    },
    paletteItemActive: {
        backgroundColor: tokens.colorBrandBackground2,
        color: tokens.colorBrandForeground1,
    },
    paletteFoot: {
        padding: "6px 12px 8px",
        fontSize: tokens.fontSizeBase100,
        color: tokens.colorNeutralForeground3,
        borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    },
    paletteHint: {
        flex: "1 1 auto",
        color: tokens.colorNeutralForeground3,
        fontSize: tokens.fontSizeBase100,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
    },
    paletteKey: {
        fontSize: tokens.fontSizeBase100,
        padding: "1px 6px",
        borderRadius: "4px",
        border: `1px solid ${tokens.colorNeutralStroke1}`,
        color: tokens.colorNeutralForeground3,
        backgroundColor: tokens.colorNeutralBackground2,
        fontFamily: "Consolas, monospace",
    },
})
