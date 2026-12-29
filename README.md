> **这是 [wjingshan](https://github.com/wjingshan) 的本地修改版分支（`master-Rae`）。**
> 在上游 1.3.2 之上加了瀑布流多图折叠/展开/翻页、按需翻译、窗口置顶、分组拖拽排序等本地功能，
> 并附带一层运行时补丁（Referer 注入、悬停播放视频、Eagle 导入）。
> 从源码构建与打包见 [BUILDING.md](BUILDING.md)，补丁说明见 [local-patch/README.md](local-patch/README.md)。
> 本分支不再向上游提交 PR。

<p align="center">
  <img width="120" height="120" src="https://github.com/wjingshan/fluent-reader/raw/master/build/icon.png">
</p>
<h3 align="center">Fluent Reader</h3>
<p align="center">A modern desktop RSS reader</p>
<p align="center">
  <img src="https://img.shields.io/github/v/release/wjingshan/fluent-reader?label=version" />
  <img src="https://img.shields.io/github/downloads/wjingshan/fluent-reader/total" />
  <img src="https://github.com/wjingshan/fluent-reader/workflows/CI%2FCD%20Release/badge.svg" />
</p>
<hr />

## Download

For Windows 10 users, the recommended way of installation is through [Microsoft Store](https://www.microsoft.com/store/apps/9P71FC94LRH8?cid=github). 
This enables auto-update and experimental ARM64 support. 
macOS users can also get Fluent Reader from the [Mac App Store](https://apps.apple.com/app/id6761698838).

If you are using Linux or an older version of Windows, you can [get Fluent Reader from GitHub releases](https://github.com/wjingshan/fluent-reader/releases).

### Mobile App

The repo of the mobile version of this app [can be found here](https://github.com/yang991178/fluent-reader-lite).

## Features

<p align="center">
  <img src="https://github.com/wjingshan/fluent-reader/raw/feat/subscription-manager/docs/imgs/screenshot.jpg">
</p>

- A modern UI inspired by Fluent Design System with full dark mode support.
- Read locally or sync with self-hosted services compatible with Fever or Google Reader API.
- Sync with RSS Services including Inoreader, Feedbin, The Old Reader, BazQux Reader, and more.
- Importing or exporting OPML files, full application data backup & restoration.
- Read the full content with the built-in article view or load webpages by default.
- Search for articles with regular expressions or filter by read status.
- Organize your subscriptions with folder-like groupings.
- Single-key [keyboard shortcuts](https://github.com/wjingshan/fluent-reader/blob/feat/subscription-manager/docs/wiki/Support.md#keyboard-shortcuts).
- Hide, mark as read, or star articles automatically as they arrive with regular expression rules.
- Fetch articles in the background and send push notifications.

Support for other RSS services are [tracked in issues](https://github.com/wjingshan/fluent-reader/issues).

## Development

### Contribute

Help make Fluent Reader better by reporting bugs or opening feature requests through [GitHub issues](https://github.com/wjingshan/fluent-reader/issues). 

You can also help internationalize the app by providing [translations into additional languages](https://github.com/wjingshan/fluent-reader/tree/feat/subscription-manager/src/scripts/i18n). 
Refer to the repo of [react-intl-universal](https://github.com/alibaba/react-intl-universal) to get started on internationalization. 

If you enjoy using this app, consider supporting its development by donating through [Paypal](https://www.paypal.me/wjingshan) or Alipay:

<img src="docs/imgs/alipay.jpg" alt="Alipay QR code" width="240" />

### Build from source
```bash
# Install dependencies
npm install

# Compile ts & dependencies
npm run build

# Start the application
npm run electron

# Generate certificate for signature
electron-builder create-self-signed-cert
# Package the app for Windows
npm run package-win

```

### Developed with

- [Electron](https://github.com/electron/electron)
- [React](https://github.com/facebook/react)
- [Redux](https://github.com/reduxjs/redux)
- [Fluent UI](https://github.com/microsoft/fluentui)
- [Lovefield](https://github.com/google/lovefield)
- [Mercury Parser](https://github.com/jocmp/mercury-parser)

### License

BSD
