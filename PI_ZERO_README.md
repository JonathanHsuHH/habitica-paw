# 习惯与心愿看板（轻量自托管版）

基于 Habitica 开源前端精简改造的个人与家庭习惯养成看板，聚焦「习惯 · 每日任务 · 待办事项 · 自定义奖励 · 心愿清单」核心体验，零数据库依赖，单文件 JSON 持久化，适配桌面端、iPad 端与移动端，并可直接运行于 Raspberry Pi Zero。

## 核心功能

- **任务看板**：四列任务管理（习惯、每日任务、待办事项、日常小奖励），完成任务获得金币与经验值。
- **心愿清单**：自由录入心愿名称、具体内容与金币价格，清晰区分「待实现的心愿」与「已实现的心愿」，支持攒够金币一键兑换与退回。
- **多端适配**：桌面端 4 列视图、iPad 端 2 列网格、手机端 Tab 切换视图 + 底部弹出式心愿编辑面板。
- **LLM 友好 REST API (`/api/v1/*`)**：标准 JSON + CORS，便于 LLM / Agent / 快捷指令直接调用。
- **零依赖单文件存储**：`pi-server/server.mjs` 仅依赖 Node.js 内置模块，自动原子写入 `pi-server/data/state.json`。

## 本地启动与构建

```bash
# 启动服务（默认监听 0.0.0.0:3000，可通过 PORT 指定端口）
PORT=8766 node pi-server/server.mjs

# 修改前端后重新构建静态产物
cd website/client
npm run build
```

## LLM / 外部调用接口 (`/api/v1`)

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/v1/endpoints` | 获取接口清单与参数说明 |
| `GET` | `/api/v1/score` | 查询当前金币、等级、经验值、生命值及任务/心愿概览 |
| `GET` | `/api/v1/todos?status=pending\|completed\|all&search=` | 查询待办事项列表 |
| `POST` | `/api/v1/todos` | 新增待办事项（`{ title, notes, priority, dueDate }`） |
| `PATCH` | `/api/v1/todos/:id` | 更新待办事项 |
| `POST` | `/api/v1/todos/:id/complete` | 完成待办事项并结算金币/经验 |
| `DELETE` | `/api/v1/todos/:id` | 删除待办事项 |
| `GET` | `/api/v1/wishes?status=pending\|fulfilled\|all&search=` | 查询心愿清单 |
| `POST` | `/api/v1/wishes` | 新增心愿（`{ title, description, price }`） |
| `PATCH` | `/api/v1/wishes/:id` | 更新心愿 |
| `POST` | `/api/v1/wishes/:id/fulfill` | 消耗金币实现心愿 |
| `POST` | `/api/v1/wishes/:id/reopen` | 退回待实现（默认退还金币，`{ refund: true }`） |
| `DELETE` | `/api/v1/wishes/:id` | 删除心愿 |

## 部署到 Raspberry Pi Zero

只需同步以下 3 个目录（无需 `node_modules`）：

1. `pi-server/`
2. `website/client/dist/`
3. `website/common/locales/`

在树莓派上运行（Node 18+）：

```bash
PORT=8080 HOST=0.0.0.0 node pi-server/server.mjs
```
