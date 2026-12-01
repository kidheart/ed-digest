# Ed Digest

Ed Digest is a desktop reader for Ed Discussion. Choose the courses you want to
follow, then read scheduled summaries of new posts and replies with links back to
the original threads. The app stores course history locally and supports both local
and hosted AI providers. With a hosted provider, the content used for summaries
is sent to that provider.

The Tauri 2 and Rust edition reuses the desktop UI from the Electron edition.
It detects changes using per-course state and line hashes, checks that quoted
evidence appears in the retrieved thread, and searches local course history
before generating a sourced answer.

**Tauri quick start**

    npm ci
    npm run tauri:dev

See [Tauri setup](docs/TAURI.md) for native prerequisites. The Node regression suite
runs with npm test. The Chinese section below documents the Electron edition and
shared product features.

Ed Discussion 的本地优先课程摘要客户端。扫描账号中的全部课程，让用户明确
选择要跟踪的课程，然后定时读取新帖子和新回复。报告按课程独立保存和浏览。

## 功能

- 四步首次向导：语言 → Ed 连接与课程选择 → 大模型 → 更新时间
- 重新设计的桌面阅读器：轻量课程导航、更新时间线、模块化摘要卡片和响应式布局
- 显示历史课和归档状态，但绝不根据 `active` 字段替用户决定当前课程
- 默认“从现在开始”，避免首次处理旧学期数百条帖子和产生意外模型费用
- 界面语言与摘要语言分离
- 每门课程独立摘要、独立历史记录和增量状态
- “今日必看”跨课程汇总自上次查看以来的未读内容（最长回看 7 天），按紧急、重要、有用和低优先级排序；
  欢迎帖等低信号内容默认不占据必看列表
- 已读/未读、收藏、稍后 7 天、单帖优先级反馈，以及按课程类别继承偏好
- 每个帖子都可选择“不再检测并提醒”，扫描会在读取详情和调用模型前过滤，
  并可从已忽略列表恢复
- 每次更新保存“相对上次摘要发生了什么”，避免重复阅读整个长帖
- 行动中心提取明确待办和截止日期，支持完成状态和导出 `.ics` 日历事件
- 来源分为教学人员确认、已采纳答案、学生经验、未解决和混合来源；模型引文
  必须能在原帖文本中逐字验证，否则不会保存
- 课程知识库支持纯本地搜索，以及只根据命中来源生成带出处的回答
- 桌面通知可选仅紧急、紧急与重要或关闭；单帖可限制为只提醒教学人员回复
  或答案变化
- 上次同步、失败数量、模型请求数和 Token 用量在今日页面直接可见
- 每个更新帖子都有一条独立的一句话摘要，再按公告、考核、问答、待解决、
  资料链接和其他信息归类，文档末尾提供课程总览
- 原帖、回答和追评中的 URL 由程序直接提取并原样保存，不依赖模型复述
- DeepSeek、MiniMax、通义千问、Kimi、智谱 GLM、OpenRouter、OpenAI、
  Claude、Gemini、Ollama 与自定义 OpenAI 兼容端点
- Ed token、模型 key、本地 API token 使用 Electron `safeStorage` 加密
- 版本化 localhost REST API 与 stdio MCP server
- 响应式桌面界面，以及 `mobile/` 下的 Expo / React Native Android、iOS 客户端

## Electron 版使用

```powershell
npm install
npm start
```

首次向导中：

1. 选择界面语言和摘要语言。
2. 输入 Ed token，扫描全部课程，再手动勾选当前需要跟踪的课程。
3. 选择模型服务商并粘贴 API key。常用服务商会自动配置模型和接口地址；
   DeepSeek 默认使用 `deepseek-v4-pro`，验证时先检查模型权限，再发送一条
   最小生成请求。只有自定义接口或排错时才需要展开高级设置。
4. 从预设选项中选择自动运行时间和首次同步方式，不需要手动输入时间格式。

## Electron 版构建

```powershell
npm test
npm run dist:win
```

安装包输出到 `release/<version>/`。

## 外部集成

- REST API：[`docs/API.md`](docs/API.md)
- MCP：`mcp-server.js`
- 产品和移动端边界：[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

本地 API 默认只监听 `127.0.0.1`，需要软件中展示的 Bearer token。接口不会
返回 Ed token 或模型 API key。

## 项目结构

```text
main.js                Electron 生命周期、调度和 IPC
preload.js             安全渲染桥
src/edClient.js        Ed API 客户端
src/digest.js          课程扫描、基线和逐课程增量摘要
src/providers.js       模型提供商注册表
src/summarizer.js      OpenAI / Anthropic / Gemini 协议适配
src/priorities.js      跨课程优先级规则与降噪回退
src/attention.js       已读、收藏、稍后处理、提醒和个性化规则
src/calendar.js        行动项 ICS 日历导出
src/store.js           加密设置、课程、状态和逐课程报告
src/localApi.js        版本化 localhost REST API
mcp-server.js          stdio MCP server
renderer/              首次向导与响应式课程阅读器
mobile/                Android / iOS 客户端（SecureStore 保存访问令牌）
test/                  核心回归测试
docs/                  API 与产品架构
```

## 已知边界

- Ed API 仍是非官方接口，接口变化时需要适配。
- 定时任务目前依赖桌面应用保持运行；后端同步服务是移动端和真正后台调度的
  前置条件。
- 移动客户端不会接收 Ed token 或模型 key；访问令牌通过 SecureStore 进入
  Android Keystore / iOS Keychain。局域网模式只用于开发预览，正式的跨网络
  使用仍需要 HTTPS 同步服务。
