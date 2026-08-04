# 八字命书｜免费排盘与真人解盘

手机优先的获客网页 App：用户输入公历出生资料后，浏览器完成确定性排盘，同站私人规则服务再按老师规则库生成命盘特点、全部大运、近五年回看和当年概要，最后整理咨询资料并引导用户联系真人老师。

第一阶段不使用 OpenAI API、不提供 AI 聊天、不要求注册、不接在线支付。出生资料只在用户点击生成后提交给同站规则服务即时分析，不写数据库、不建立客户档案，也不长期保存。

## 已完成范围

- 公历出生日期、时间、国家／地区、城市、性别、真太阳时表单
- 城市中心经纬度与 IANA 历史时区自动映射
- 标准时间、真太阳时、前后节气、四柱、藏干、十神
- 大运顺逆、起运年龄、交运日期、十步大运、当前大运、流年
- 3–5 项公开命盘特点，综合月令、十神、根气、合冲与当前大运
- 最近五年逐年验证及“很符合／部分符合／不太符合”反馈
- 当前年份的机会、风险、注意领域和整体趋势
- 真人咨询主题、具体问题、咨询摘要、复制和外部联系方式
- 手机／平板／桌面响应式页面、免责声明和隐私说明
- 运行时固定命例安全闸门、自动化测试和生产构建

浏览器只接收最终中文结论，不包含 Rule ID、喜忌推导、规则权重或老师原始资料。私人判断实现在 `server/private-analysis.mjs`，不会进入 `dist` 浏览器产物；Word、Excel 和临时提取文件也不会进入部署。项目必须使用私有代码仓库，不能把服务端规则源码上传到公开仓库。

## 1994 台南固定验收

引擎必须先通过以下命例，网页才允许生成任何后续命书内容：

```text
输入：1994-05-24 08:35，台湾台南，男，采用真太阳时
真太阳时：1994-05-24 08:39:07（约 08:39）
四柱：甲戌、己巳、庚戌、庚辰
大运：顺排
起运：约 4 岁 3 个月 17 天，1998-09-10 交运
序列：庚午、辛未、壬申、癸酉、甲戌、乙亥、丙子、丁丑
2026：壬申大运、丙午流年
```

固定验收既存在于测试，也存在于 `src/lib/bazi/acceptance.ts` 的运行时安全闸门。未来修改引擎后，只要其中一项不一致，用户提交表单时会看到停止提示，报告不会继续生成。

单独运行验收：

```powershell
pnpm test:acceptance
```

## 本机安装与运行

要求：Node.js 20 或更新版本，推荐使用 pnpm 9 或更新版本。

```powershell
# 进入本项目目录后
corepack enable
pnpm install

# 必须先运行固定命例与全部回归测试
pnpm test:acceptance
pnpm test

# 启动本机开发服务
pnpm dev
```

浏览器打开终端显示的地址，默认是 [http://localhost:5173](http://localhost:5173)。首页的“填入台南验收示例”可以一键完成固定命例的端到端检查。

生产模式本机检查：

```powershell
pnpm build
pnpm preview
```

默认预览地址是 [http://localhost:4173](http://localhost:4173)。`pnpm preview` 会同时提供 `dist/` 页面和 `/api/analyze` 私人规则接口，不能只用普通静态文件服务器代替。

## 联系方式配置

复制示例配置，并填写需要启用的公开联系方式：

```powershell
Copy-Item .env.example .env.local
```

```dotenv
VITE_CONTACT_LINE_URL=https://line.me/R/ti/p/@445vswqi
VITE_CONTACT_WECHAT_ID=your-wechat-id
VITE_CONTACT_WHATSAPP_URL=https://wa.me/886900000000
VITE_CONTACT_INSTAGRAM_URL=https://instagram.com/your-account
VITE_CONTACT_EMAIL=teacher@example.com
VITE_TEACHER_NAME=真人八字老师
```

所有 `VITE_` 值都会出现在浏览器产物中，因此这里只能填写公开联系方式，不能填写密钥、私人规则或后台凭证。未填写任何联系方式时，页面仍可复制完整咨询摘要，并明确提示管理员尚未配置渠道。

官方 LINE 已预设为 `https://line.me/R/ti/p/@445vswqi`。按钮会先复制完整咨询资料，再打开 LINE 好友加入页；WhatsApp 会自动附带整理好的咨询文本，其他社交渠道会先复制文本再打开相应页面。微信只显示公开账号，电子邮件会自动填入主题和正文。

## 安装成手机 App

本项目已经包含 PWA 应用清单、主屏幕图标、独立显示模式和基础离线页面。部署到 HTTPS 网站后：

- Android / Chrome：点击页面右上角“安装 App”，或在浏览器菜单选择“安装应用”。
- iPhone / Safari：点击“分享”，再选择“加入主画面”。
- 已安装后会以独立窗口启动，不显示普通浏览器地址栏。

排盘页面可以从主屏幕打开；完整命书分析仍需要网络连接同站私人规则服务。

项目的线上版本由 Sites 托管；`.openai/hosting.json` 只保存公开项目编号，不包含密钥。私人规则原始文档、环境变量、构建缓存与本机开发说明均已从源码提交范围排除。

## 排盘实现说明

核心实现位于 `src/lib/bazi/engine.ts`，参考数据位于 `src/data/solar-terms.json`。当前支持 1901–2100 年出生资料。

- 以 IANA 时区处理当地历史标准时间和夏令时
- 真太阳时先消除夏令时，再加入经度修正与均时差
- 年柱以立春为界，月柱以十二“节”为界
- 日柱使用 JDN，并以 2024-10-27 甲子日为锚点
- 月干使用五虎遁，时干使用五鼠遁
- 大运顺逆按性别和年干阴阳判断
- 起运按出生时刻到相邻节的间隔换算，3 日为 1 年、1 日为 4 个月
- 节气、时辰与换日边界附近会在结果中显示复核警告

城市列表位于 `src/data/cities.ts`。新增城市时必须填写国家／地区、显示名称、纬度、经度和 IANA 时区；不要只填写固定 UTC 偏移。

## 数据与隐私边界

第一阶段特意不设置数据库：

- 出生资料在用户点击生成后发送给同站 `/api/analyze`，只在请求内存中即时使用
- 近年反馈只写入当前浏览器的 `sessionStorage`，关闭工作阶段后失效
- 规则服务不写文件、不写数据库、不记录请求正文，也没有用户账号
- 只有用户主动点击复制、电子邮件或外部社交渠道时，咨询资料才会离开页面
- `docs/`、`.codex_work/`、Word、Excel 和测试文件不会进入公开部署上传范围
- 老师规则只在服务端执行；浏览器响应仅包含最终结果，不返回规则编号、依据或内部评分

如果下一阶段需要保存预约，建议只在用户明确提交后保存最少字段，并增加单独的隐私同意、删除期限、访问权限和服务端加密；不要直接把当前页面状态自动上传。

## 项目结构

```text
src/
  App.tsx                         完整页面流程与交互
  styles.css                     手机优先视觉系统
  data/cities.ts                 城市、经纬度与 IANA 时区
  data/solar-terms.json          1900–2101 节气边界参考数据
  lib/bazi/engine.ts             确定性排盘引擎
  lib/bazi/acceptance.ts         1994 台南运行时安全闸门
  lib/bazi/*.test.ts             排盘与固定命例测试
  lib/report/api.ts              调用同站私人规则服务
  lib/report/consultation.ts     真人咨询摘要整理
public/
  _headers                       静态部署安全响应头
  manifest.webmanifest           PWA 安装清单
  sw.js                          离线应用壳
server/
  private-analysis.mjs           老师规则库的服务端执行层
  private-analysis.test.ts       私人规则输出测试
  pwa.test.ts                    可安装 App 测试
  index.mjs                      本机页面与规则 API 服务
scripts/
  build-sites-worker.mjs         线上 Worker 打包工具
api/analyze.mjs                  Vercel Serverless 入口
functions/api/analyze.js         Cloudflare Pages Functions 入口
```

## 自动化测试

```powershell
pnpm test              # 当前全部 13 项测试
pnpm test:acceptance   # 只跑 1994 台南固定命例
pnpm build             # TypeScript 检查与 Vite 生产构建
```

当前测试覆盖固定命例的真太阳时、四柱、大运顺逆、起运、八步序列、2026 岁运，另覆盖历史时区、真太阳时开关、日柱锚点、公开特点数量、五年回看和当年概要。

## 免费部署

### Cloudflare Pages

1. 把项目推送到私有 Git 仓库。不能使用只上传 `dist/` 的方式，因为近年分析需要 Pages Functions 执行私人规则。
2. 新建 Pages 项目，框架选择 `Vite`。
3. Build command 填 `pnpm build`，Build output directory 填 `dist`。
4. Node 版本设为 20；按需添加与 `.env.example` 同名的公开环境变量。
5. 部署后用 HTTPS 地址重新跑一次台南示例和咨询按钮。

`functions/api/analyze.js` 会提供同站分析接口；`public/_headers` 会随构建复制到 `dist/`，Cloudflare Pages 会应用其中的内容安全、禁用嵌入和权限策略。

### Vercel

1. 导入私有项目仓库，不要把服务端规则放入公开仓库。
2. Framework Preset 选择 `Vite`，Build Command 使用 `pnpm build`，Output Directory 使用 `dist`。
3. 在 Project Settings → Environment Variables 中配置公开联系方式。
4. 部署前确认 `.vercelignore` 保持存在，它会排除 `docs`、Word、Excel、测试和本地提取文件。

两种方案的免费层都足以运行本阶段 App；需要平台提供的免费 Serverless Function，但不需要数据库或 API 密钥。上线后联系方式、隐私文案和真人服务价格仍应由运营方最终确认。

## 内容边界

免费页只说明整体趋势，不免费提供完整十年逐年分析、月份细节、具体事件发生时间或处理方式。咨询区明确把这些内容留给真人老师结合客户实际情况判断。页面底部始终显示：

> 本服务提供传统命理文化分析与娱乐参考，不应作为医疗、法律、投资或其他重大决定的唯一依据。
