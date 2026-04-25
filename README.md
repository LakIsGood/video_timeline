# VideoTimeline - 视频智能分析时间轴

基于 AI 大模型的视频智能分析工具。上传视频后，系统自动提取关键帧并通过多模态大模型分析视频内容，生成结构化时间轴和分析总结。

## 功能特性

- 🎬 视频上传：支持 MP4/MOV/AVI/WebM 格式，最大 2GB
- 🖼️ 智能帧提取：自适应间隔，自动压缩分辨率
- 🤖 多模型支持：OpenAI / Anthropic / Gemini / DeepSeek / Ollama
- 📊 时间轴展示：5种事件分类 + 3级重要程度 + 筛选 + 帧预览
- 📝 分析总结：整体概述 + 关键发现
- 💾 本地存储：SQLite 嵌入式数据库，无需额外部署
- 🖥️ 跨平台：macOS / Windows 均可运行

## 快速开始

### 前置依赖

| 依赖 | 说明 |
|------|------|
| Node.js >= 18 | 运行时环境 |
| ffmpeg | 无需手动安装，`ffmpeg-static` npm 包自动提供对应平台二进制 |

> **Windows 用户注意**：`better-sqlite3` 需要编译原生模块，需确保系统有 C++ 编译工具链。安装方式：`npm install --global windows-build-tools`，或安装 Visual Studio Build Tools。

### 安装步骤

```bash
# 1. 进入项目目录
cd video_timeline

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 文件，填入大模型 API 配置（见下方配置说明）
```

### 启动项目

```bash
# 启动开发环境（前端 + 后端同时启动）
npm run dev
```

启动成功后终端会显示：
- 前端：http://localhost:5173/ （Vite 开发服务器）
- 后端：http://localhost:3001/ （Express API 服务）

在浏览器中打开 **http://localhost:5173/** 即可使用。

### 关闭项目

在运行 `npm run dev` 的终端中按 `Ctrl + C` 即可同时停止前端和后端服务。

> 如果是分别启动的前端和后端，需要在各自的终端中按 `Ctrl + C` 停止。

### 单独启动前端或后端

```bash
# 仅启动前端（Vite 开发服务器，端口 5173）
npm run client:dev

# 仅启动后端（Express API，端口 3001，支持热重载）
npm run server:dev
```

## 大模型配置

系统通过 `.env` 文件配置大模型提供商，支持以下选项：

### OpenAI GPT-4o

```env
LLM_PROVIDER=openai
LLM_API_KEY=sk-xxxxxxxx
LLM_MODEL=gpt-4o
```

### Anthropic Claude

```env
LLM_PROVIDER=anthropic
LLM_API_KEY=sk-ant-xxxxxxxx
LLM_MODEL=claude-sonnet-4-20250514
```

### Google Gemini

```env
LLM_PROVIDER=gemini
LLM_API_KEY=AIzaSyxxxxxxxx
LLM_MODEL=gemini-1.5-pro
```

### DeepSeek

```env
LLM_PROVIDER=deepseek
LLM_API_KEY=sk-xxxxxxxx
LLM_MODEL=deepseek-chat
```

### 本地 Ollama

需先安装 [Ollama](https://ollama.ai/) 并拉取多模态模型：

```bash
ollama pull llava
```

然后配置：

```env
LLM_PROVIDER=ollama
LLM_API_KEY=ollama
LLM_API_BASE_URL=http://localhost:11434/v1
LLM_MODEL=llava
```

### 自定义兼容 API

任何兼容 OpenAI 协议的 API 均可使用：

```env
LLM_PROVIDER=custom
LLM_API_KEY=your-key
LLM_API_BASE_URL=https://your-api-endpoint/v1
LLM_MODEL=your-model-name
```

## 完整配置项

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LLM_PROVIDER` | openai | 大模型提供商：openai / anthropic / gemini / deepseek / ollama / custom |
| `LLM_API_KEY` | - | API 密钥（Ollama 本地模式可填任意值） |
| `LLM_API_BASE_URL` | 根据提供商自动填充 | API 基础地址，自定义时必填 |
| `LLM_MODEL` | gpt-4o | 模型名称，需支持多模态（图片输入） |
| `LLM_BATCH_SIZE` | 15 | LLM 分批调用时每批帧数 |
| `LLM_TIMEOUT` | 120000 | 单次 LLM 请求超时（毫秒） |
| `PORT` | 3001 | 后端服务端口 |
| `MAX_FILE_SIZE` | 2147483648 | 最大上传文件大小（字节，默认 2GB） |
| `FRAME_INTERVAL` | 0 | 帧提取间隔（秒），0=自动 |
| `MAX_FRAMES` | 120 | 最大提取帧数 |
| `FRAME_WIDTH` | 720 | 帧图片宽度（像素） |
| `FRAME_QUALITY` | 80 | JPEG 压缩质量（1-100） |

### 帧提取自动间隔策略

`FRAME_INTERVAL=0` 时，系统根据视频时长自动选择间隔：

| 视频时长 | 提取间隔 |
|---------|---------|
| < 1 分钟 | 每 2 秒 |
| 1-5 分钟 | 每 5 秒 |
| 5-10 分钟 | 每 10 秒 |
| 10-30 分钟 | 每 15 秒 |
| 30-60 分钟 | 每 20 秒 |
| > 1 小时 | 每 30 秒 |

## 大视频处理方案

以 1 小时视频为例：

| 阶段 | 处理方式 | 预计耗时 |
|------|---------|---------|
| 上传 | 流式写入磁盘，不占内存 | 取决于文件大小 |
| 帧提取 | 每 30 秒提取 1 帧，共 120 帧，压缩至 720p | 1-3 分钟 |
| LLM 分析 | 120 帧分 8 批调用，每批携带前序上下文 | 4-8 分钟 |

进度反馈：帧提取阶段 5%-40%，LLM 分析阶段 40%-95%，保存结果 95%-100%。

## 项目结构

```
video_timeline/
├── api/                        # 后端
│   ├── routes/videos.ts        # API 路由
│   ├── services/
│   │   ├── frameExtractor.ts   # ffmpeg 帧提取
│   │   ├── llmService.ts       # LLM 调用（OpenAI + Anthropic）
│   │   └── videoService.ts     # 业务逻辑
│   ├── database.ts             # SQLite 初始化
│   ├── config.ts               # 环境变量配置
│   ├── types.ts                # 类型定义
│   ├── app.ts                  # Express 应用
│   ├── server.ts               # 服务入口
│   └── nodemon.json            # 后端热重载配置
├── src/                        # 前端
│   ├── components/             # 组件
│   ├── pages/                  # 页面
│   ├── stores/                 # Zustand 状态管理
│   ├── services/api.ts         # API 请求
│   └── types/                  # 类型定义
├── .env.example                # 环境变量示例
├── .gitignore
└── README.md
```

## 常用命令

```bash
npm run dev          # 启动开发环境（前端 + 后端同时启动）
npm run client:dev   # 仅启动前端开发服务器
npm run server:dev   # 仅启动后端开发服务器（支持热重载）
npm run build        # 构建前端生产版本
npm run preview      # 预览前端生产版本
npm run check        # TypeScript 类型检查
npm run lint         # ESLint 代码检查
```

## 数据存储

项目数据全部存储在本地，无需外部数据库服务：

| 目录 | 说明 |
|------|------|
| `api/data/` | SQLite 数据库文件 |
| `api/uploads/` | 上传的视频文件 |
| `api/frames/` | 提取的视频帧图片 |

如需清理数据，直接删除对应目录即可。
