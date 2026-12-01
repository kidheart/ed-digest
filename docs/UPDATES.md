# 更新源与一键反馈说明

反馈邮箱：`masonhan@agent.qq.com`

## OSS 是什么？那个地址能长期用吗？

**不能。** 之前给的

`https://ed-digest-releases.oss-accelerate.aliyuncs.com/win`

只是**示例写法**，不是已经属于你的桶。OSS = 对象存储（阿里云 OSS / 腾讯云 COS / Cloudflare R2 都算），本质是「放安装包的网盘 + 公网 URL」。

你要长期用，必须：

1. 自己开通一个桶（或任意能挂静态文件的 CDN）
2. 把真实 URL 写进 `src/endpoints.js` 的 `UPDATE_FEED_URL`
3. 每次发版上传 3 个文件到该目录：
   - `latest.yml`
   - `Ed Digest-<version>-Windows-x64.exe`
   - `Ed Digest-<version>-Windows-x64.exe.blockmap`

发版命令：`npm run dist:win`，产物在 `release/<version>/`。

## 怎么「上传」更新包？

以阿里云 OSS 为例（腾讯 COS / R2 同理）：

1. 控制台新建 Bucket，设为公共读（或绑 CDN）
2. 建目录 `win/`
3. 用控制台 / ossbrowser / `ossutil` 上传上面 3 个文件
4. 浏览器能打开：`https://你的桶域名/win/latest.yml` 即成功
5. 把该目录 URL 填到 `src/endpoints.js` → `UPDATE_FEED_URL`

## 一键反馈（用户不用自己打包邮件）

客户端已支持「一键提交反馈」：自动打包脱敏日志 → POST 到你的服务器。

仓库里有现成接收端：`server/feedback-api/`

```bash
cd server/feedback-api
npm start
# 默认监听 http://0.0.0.0:8787
# POST /api/feedback
```

部署到 Render / Fly / 任意 VPS 后，把公网地址写进 `src/endpoints.js`：

```js
FEEDBACK_UPLOAD_URL: 'https://你的域名/api/feedback',
```

可选环境变量：

- `UPLOAD_TOKEN`：若设置，客户端需在设置里同步 token（高级）
- `INBOX_DIR`：反馈 zip 存放目录，默认 `./inbox`

未配置上传地址时：一键提交会提示，并回退到邮件 `masonhan@agent.qq.com`。

## 配置入口（开发者）

编辑一次即可，用户不用填：

`src/endpoints.js`

- `FEEDBACK_EMAIL`
- `FEEDBACK_UPLOAD_URL`
- `UPDATE_FEED_URL`
