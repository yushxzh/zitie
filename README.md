# 小字帖

<a href="https://yushxzh.github.io/zitie/"><img align="right" width="111" src="docs/pages-qr.png" alt="扫码打开小字帖"></a>

**[打开小字帖 · 在线使用](https://yushxzh.github.io/zitie/)**

给小学生和家长用的汉字练习工具。写作文时可以说词查笔顺，放学后可以按课打印生字，周末可以把不同课的难字放在一起复习。

手机扫码或点上方链接即可使用，无需安装或注册。

<br clear="right">

<p align="center">
  <img src="docs/lookup.png" width="31%" alt="查看永字的拼音、笔顺动画和逐笔写法">
  <img src="docs/course.png" width="31%" alt="二年级上册《我是什么》的会写字和会认字">
  <img src="docs/print.png" width="31%" alt="挑选练习字并预览 A4 版面">
</p>

## 第一次用，试试这三件事

1. **查一个不会写的字**　点「说词查字」→「开始说话」，说“银行”，选中识别出的词，再点“行”看 `háng` 的笔顺。也可以输入 `hang`、`hang2` 或 `háng`，按声调挑字。点笔顺小格能单看一笔。
2. **打印今天的作业**　点「按教材选字」，选统编新版、二年级上册，搜索“我是什么”。选择会写字或会认字，点「打印预览」。这课的 8 个会写字可以排成一页，17 个会认字也能排成一页认读卡。
3. **留下需要复习的字**　点字旁的星标，周末在「复习本」里跨课挑字。读音不同的“行”可以分别收藏。下次打开网站，点「继续练习」就能回到上次的课。

老师单独发了字词清单时，可以直接粘贴 1～24 个汉字，用空格、换行或标点分隔。教材采用字表读音，自由输入按词语注音，点拼音可以改读音。

## 打印与保存 PDF

在「打印预览」里全选、只选当前字或逐字挑选。确认字数和页数后，点「打印 / 存为 PDF」。建议选 A4 纵向并关闭浏览器页眉页脚。

| 版式 | 每页容量 | 练习方式 |
| --- | --- | --- |
| 每字一行 | 12 字 | 一个范字、两个描红格、五个临写格 |
| 认读卡 | 20 张 | 默认遮住拼音，沿虚线裁剪 |
| 单字详练 | 1 字 | 看逐笔笔顺，反复描红和临写 |

两种书写版式都可选田字格或米字格，三种版式都可以开关拼音。修改输入后请重新查字。字形未收录或加载失败时，页面会列出缺字，可重试或确认只印已加载的字。

## 教材范围

统编语文新旧两版都覆盖小学一至六年级上下册。目录按原课序列出有字表的课次和语文园地，可按单元、课名、课号或生字找课。六年级未单列识字表，仅提供会写字。

| 版本 | 册数 | 有字表的课次 | 会写字次 | 会认字次 |
| --- | ---: | ---: | ---: | ---: |
| 新版（2024 年起修订） | 12 | 352 | 2,500 | 3,161 |
| 旧版（2016 年起使用） | 12 | 356 | 2,500 | 3,000 |

**新版四、五、六年级下册为早期版**，课次和字表请以手中教材为准。课名未核实处只列课号。新版识字统计含 161 个旧字新读音，旧版未单列此类复习项。

## 语音和隐私

- 仅在点「开始说话」后调用浏览器的 [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)。浏览器可能把语音交给识别服务处理。网站不保存录音或查询历史。遇到浏览器不支持或识别失败，可用手机输入法的麦克风，或直接输入单个音节的拼音。
- 最近一次选课和手动收藏的复习字只保存在当前浏览器。可在「使用帮助」清除课次，在「复习本」逐个移除或清空。记录不跨设备同步，清除浏览器数据也会删除记录。
- 拼音和动画在本机处理。网站按版本加载教材，按字请求 `data/<汉字>.json`。请求路径可能出现在托管服务的访问日志中。

## 本地运行与部署

纯静态网站，可部署在子目录。下载 GitHub Releases 中的 `zitie-static.zip` 并解压，或在源码根目录运行以下命令。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

打开[本地预览](http://127.0.0.1:8000/)。直接双击 HTML 文件可能无法读取字形。网站运行无需后端、数据库或 Node.js。

<details>
<summary>开发检查与发布流程</summary>

- 修改教材后运行 `node scripts/check-curriculum.cjs`，核对册次、单元顺序、字音数量和本地笔顺文件。
- 修改字库或旧版教材后运行 `node scripts/build-lookup.cjs`，更新 `characters.txt`。页面首次使用拼音查字时才加载它。
- 开发环境装有 Playwright 和 Chromium 时，启动本地预览后执行 `node scripts/check-family.cjs`。也可传入其他本地预览地址作为第一个参数。脚本模拟语音和打印，无需真实麦克风或打印机。
- 推送到 `main` 后，[GitHub Actions 工作流](.github/workflows/build-static-site.yml) 检查并打包静态文件，发布 GitHub Pages 和 GitHub Release。Pages 发布源需选择 GitHub Actions。站点地图随 Pages 地址生成，独立压缩包不绑定域名。
- [家庭练字需求与产品评审](PRODUCT.md) 记录了使用场景、版式选择和验收方法。

</details>

## 资源和许可

- 根目录的 HTML、CSS 和 JavaScript 负责页面和交互，`icon.svg`、`landscape.svg` 为站点图标和插图。`characters.txt` 根据旧版字表和本地字形文件名生成。
- `curriculum/2024.json` 改编自[吉娜教育 / Milo Ding：小学语文识字与写字知识库](https://github.com/miloding/primary-chinese-kb)。按课合并[识字和写字表](https://github.com/miloding/primary-chinese-kb/tree/f4f681ebaa208ed428512041fda566423b552272/primary/data/characters)，整理课号和字音，保留早期版标记。改编数据沿用 [CC BY-NC-SA 4.0](licenses/CURRICULUM_2024.txt)，须署名、仅限非商业使用，并以相同许可共享改编数据。
- `curriculum/2016.json` 从 [feischi / panda-strokes](https://github.com/feischi/panda-strokes/blob/aaa1cf6d9bbac5e3476798bc5b5efffb08eb161a/server/seed/curriculum.json) 提取课序、字表和读音，见 [MIT 许可](licenses/CURRICULUM_2016.txt)。
- `vendor/` 包含 [Hanzi Writer](licenses/HANZI_WRITER_LICENSE.txt) 和 [pinyin-pro](licenses/PINYIN_PRO_LICENSE.txt)。
- `data/` 包含 Hanzi Writer Data 的 9,574 份字形资料。站点图标使用其中的「字」字形，许可见 [文鼎公众授权书](licenses/ARPHICPL.TXT)。
