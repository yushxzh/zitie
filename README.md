# 小字帖

按小学语文教材选课，或自由输入 1～4 个汉字，生成带拼音、逐笔笔顺和描红练习的字帖。可在手机或电脑上看演示，也可按 A4 纸打印，每个字一页。

## 使用

- 点击「按教材选字」，选择版本、年级、上下册和会写字或会认字。可按单元筛选，点击课名即可练习整课，切换字表或按本册课序翻课。
- 点击「自由输入」可回到手动输入和示例。输入多个字时可逐字切换。
- 大字演示可以暂停、继续和重播。点击下方任意笔顺小格，查看这一笔的写法。
- 教材模式采用字表读音，自由输入按整个词语注音。点击读音可选择其他读音或手动填写，重复字也能分别修改。
- 选择田字格或米字格后点击「打印字帖」，也可在浏览器打印界面存为 PDF。
- 字库未收录或加载失败的字会单独提示，其余字仍可练习和打印。

## 教材范围

两版各含小学一至六年级上下册。仅列出所选字表有任务的课次，保留原课号和语文园地。六年级没有单列识字表，只提供会写字。打印时按当前字表顺序输出全部已加载的字。

| 统编语文 | 有字表的课次 | 会写字次 | 会认字次 |
| --- | ---: | ---: | ---: |
| 2024 年起修订的新版 | 352 | 2,500 | 3,161 |
| 2016 年起使用的旧版 | 356 | 2,500 | 3,000 |

新版识字统计包含 161 个旧字新读音，旧版未单列此类复习项。**新版四、五、六年级下册为早期版**，尚待与正式教材比对，课名未核实处只列课号。实际练习请以手中教材为准。

## 本地运行

在仓库根目录执行以下命令，然后打开 [本地预览](http://localhost:8000/)。

```sh
python3 -m http.server 8000
```

网站通过相对路径加载资源，支持部署在子目录。请通过 HTTP 访问，直接打开 HTML 文件可能无法读取字形。网页运行时不需要后端、数据库或 Node.js。

拼音和动画在浏览器内处理。选课时按版本加载本站 `curriculum/` 中的目录，按字请求本站的 `data/<汉字>.json`。请求路径可能出现在托管服务的访问日志中。页面不保存练习记录，也不加载外部统计脚本。

修改教材数据后可用 `node scripts/check-curriculum.cjs` 检查册次、单元顺序、字音数量和本地笔顺文件。

## 部署

推送到 `main` 后，GitHub Actions 检查并打包静态文件，分别发布到 GitHub Pages 和 GitHub Releases。也可以在 Actions 中手动运行工作流。仓库的 Pages 发布源应选择 GitHub Actions。

- **Pages** 仅从 `main` 部署。工作流根据实际站址生成 `sitemap.xml` 和对应的 `robots.txt` 声明。
- **独立部署** 从 Releases 下载 `zitie-static.zip`，解压到静态网站目录即可。压缩包使用相对链接，不绑定域名。

## 资源和许可

- `index.html`、`styles.css`、`app.js`、`courses.js` 为页面、样式和交互，`icon.svg`、`landscape.svg` 为站点图标和插图。
- `curriculum/2024.json` 改编自[吉娜教育 / Milo Ding：小学语文识字与写字知识库](https://github.com/miloding/primary-chinese-kb)。按课合并[识字和写字表](https://github.com/miloding/primary-chinese-kb/tree/f4f681ebaa208ed428512041fda566423b552272/primary/data/characters)，整理课号和字音，保留早期版标记。改编数据沿用 [CC BY-NC-SA 4.0](licenses/CURRICULUM_2024.txt)，须署名、仅限非商业使用，并以相同许可共享改编数据。
- `curriculum/2016.json` 从 [feischi / panda-strokes](https://github.com/feischi/panda-strokes/blob/aaa1cf6d9bbac5e3476798bc5b5efffb08eb161a/server/seed/curriculum.json) 提取课序、字表和读音，见 [MIT 许可](licenses/CURRICULUM_2016.txt)。
- `vendor/` 包含 [Hanzi Writer](licenses/HANZI_WRITER_LICENSE.txt) 和 [pinyin-pro](licenses/PINYIN_PRO_LICENSE.txt)。
- `data/` 包含 Hanzi Writer Data 的 9,574 份字形资料。站点图标使用其中的「字」字形，许可见 [文鼎公众授权书](licenses/ARPHICPL.TXT)。
