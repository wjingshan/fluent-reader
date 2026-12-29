// Repository URLs for this fork. The branch comes from webpack's DefinePlugin
// (see webpack.config.js); fall back to master when built without those defines.
declare const __FR_GIT_BRANCH__: string

const branch =
    typeof __FR_GIT_BRANCH__ !== "undefined" && __FR_GIT_BRANCH__
        ? __FR_GIT_BRANCH__
        : "master"

export const REPO = "https://github.com/wjingshan/fluent-reader"
export const ISSUES = `${REPO}/issues`
export const SUPPORT_DOC = `${REPO}/blob/${branch}/docs/wiki/Support.md`
