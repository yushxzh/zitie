# 小字帖

输入 1～4 个汉字，生成带拼音、逐笔笔顺和描红练习的字帖。可在手机或电脑上看演示，也可按 A4 纸打印，每个字一页。

## 使用

- 输入词语或点击示例生成字帖。多个字可逐字切换，打印时按输入顺序输出。
- 大字演示可以暂停、继续和重播。点击下方任意笔顺小格，查看这一笔的写法。
- 拼音按整个词语生成。点击读音可选择其他读音或手动填写，重复字也能分别修改。
- 选择田字格或米字格后点击「打印字帖」，也可在浏览器打印界面存为 PDF。
- 字库未收录或加载失败的字会单独提示，其余字仍可练习和打印。

## 本地运行

在仓库根目录执行以下命令，然后打开 [本地预览](http://localhost:8000/)。

```sh
python3 -m http.server 8000
```

网站通过相对路径加载资源，支持部署在子目录。请通过 HTTP 访问，直接打开 HTML 文件可能无法读取字形。网页运行时不需要后端、数据库或 Node.js。

拼音和动画在浏览器内处理。浏览器会按字请求本站的 `data/<汉字>.json`，请求路径可能出现在托管服务的访问日志中。页面不保存练习记录，也不加载外部统计脚本。

## 部署

推送到 `main` 后，GitHub Actions 检查并打包静态文件，分别发布到 GitHub Pages 和 GitHub Releases。也可以在 Actions 中手动运行工作流。仓库的 Pages 发布源应选择 GitHub Actions。

- **Pages** 仅从 `main` 部署。工作流根据实际站址生成 `sitemap.xml` 和对应的 `robots.txt` 声明。
- **独立部署** 从 Releases 下载 `zitie-static.zip`，解压到静态网站目录即可。压缩包使用相对链接，不绑定域名。

## 资源和许可

- `index.html`、`styles.css`、`app.js` 为页面、样式和交互，`icon.svg`、`landscape.svg` 为站点图标和插图。
- `vendor/` 包含 [Hanzi Writer](licenses/HANZI_WRITER_LICENSE.txt) 和 [pinyin-pro](licenses/PINYIN_PRO_LICENSE.txt)。
- `data/` 包含 Hanzi Writer Data 的 9,574 份字形资料。站点图标使用其中的「字」字形，许可见 [文鼎公众授权书](licenses/ARPHICPL.TXT)。
