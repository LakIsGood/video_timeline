## 1. 架构设计

```mermaid
graph TD
    A[用户浏览器] --> B[React 前端应用]
    B --> C[Express.js 后端服务]
    C --> D[(本地文件存储)]
    C --> E[多模态大模型 API]
    C --> F[(SQLite 数据库)]
    C --> G[ffmpeg 帧提取]

    subgraph "前端层"
        B
    end

    subgraph "后端层"
        C
        G
    end

    subgraph "数据层"
        D
        F
    end

    subgraph "外部服务"
        E
    end
```

## 2. 技术描述

- 前端：React@18 + TypeScript + Tailwind CSS@3 + Zustand@4 + Vite
- 后端：Express@4 + TypeScript + multer（文件上传）+ fluent-ffmpeg（帧提取）
- 数据库：better-sqlite3（轻量级嵌入式数据库，无需额外部署，零配置）
- 视频处理：ffmpeg-static（内嵌 ffmpeg 二进制，无需用户单独安装 ffmpeg）
- 大模型：支持多种 OpenAI 兼容 API（OpenAI / Gemini / DeepSeek / 本地 Ollama 等），用户自行配置
- 部署方式：本地部署，个人使用，无需认证，macOS 和 Windows 双平台支持

### 2.1 跨平台兼容性设计

| 组件 | macOS 方案 | Windows 方案 | 说明 |
|------|-----------|-------------|------|
| ffmpeg | ffmpeg-static（内嵌二进制） | ffmpeg-static（内嵌二进制） | 无需用户手动安装 ffmpeg，npm 包自动提供对应平台二进制 |
| 文件路径 | path.join() + path.sep | path.join() + path.sep | 统一使用 Node.js path 模块处理路径，禁止硬编码 / 或 \ |
| 文件存储 | api/uploads/ + api/frames/ | api\uploads\ + api\frames\ | 使用 path.join() 动态拼接，启动时自动创建目录 |
| 数据库 | better-sqlite3 | better-sqlite3 | 跨平台嵌入式数据库，无需额外安装 |
| 视频播放 | HTML5 video 标签 | HTML5 video 标签 | 浏览器原生支持，无平台差异 |
| 帧图片 | JPEG 格式 | JPEG 格式 | ffmpeg 输出统一 JPEG，跨平台一致 |

### 2.2 本地性能优化策略

| 场景 | 优化措施 | 说明 |
|------|---------|------|
| 大文件上传 | 流式写入磁盘 | multer 磁盘存储模式，不占用内存；限制最大 500MB |
| 帧提取 | 帧数上限控制 | 最多提取 60 帧，避免磁盘占用和 LLM token 超限 |
| 帧图片体积 | 分辨率压缩 | ffmpeg 输出时缩放至 720p 宽度，JPEG 质量 80%，单帧约 50-100KB |
| LLM 调用 | 分批发送 | 帧数 > 20 时分批发送，每批 10-15 帧，避免单次请求过大 |
| LLM 调用 | 超时与重试 | 单次请求超时 120 秒，失败自动重试 1 次 |
| 数据库 | WAL 模式 | SQLite 启用 WAL 模式，提升并发读写性能 |
| 前端轮询 | 自适应频率 | 分析中每 2 秒轮询，完成后停止；避免无效请求 |
| 视频播放 | 本地文件服务 | Express 静态文件服务提供视频流，支持 Range 请求（拖拽进度条） |

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 首页，展示产品介绍和上传入口 |
| /analysis/:id | 分析页，展示视频播放器、时间轴和分析总结 |
| /history | 历史记录页，展示所有历史分析记录 |

## 4. API 定义

### 4.1 视频分析相关

```
POST /api/videos/upload
```

Content-Type: multipart/form-data

| 参数名 | 参数类型 | 是否必填 | 描述 |
|--------|----------|----------|------|
| video | File | 是 | 视频文件（MP4/MOV/AVI/WebM，最大 500MB） |

响应：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| id | string | 分析任务 ID |
| status | string | 初始状态（queued） |

```
GET /api/videos/:id/status
```

响应：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| id | string | 分析任务 ID |
| status | string | 状态：queued / extracting / analyzing / completed / failed |
| progress | number | 进度百分比 0-100 |
| message | string | 当前步骤描述 |

```
GET /api/videos/:id/result
```

响应：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| id | string | 分析任务 ID |
| timeline | array | 时间轴事件列表 |
| summary | object | 分析总结 |
| frames | array | 关键帧信息（时间戳 + 图片路径） |

timeline 项结构：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| timestamp | number | 事件时间点（秒） |
| title | string | 事件标题 |
| description | string | 事件详细描述 |
| category | string | 事件分类（key_moment / narration / scene_change / data_display / interaction） |
| importance | string | 重要程度（high / medium / low） |
| frameUrl | string | 对应关键帧图片 URL |

summary 结构：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| overview | string | 视频整体概述 |
| keyFindings | string[] | 关键发现列表 |
| duration | string | 视频总时长 |
| eventCount | number | 事件总数 |

```
GET /api/videos/history
```

| 参数名 | 参数类型 | 是否必填 | 描述 |
|--------|----------|----------|------|
| keyword | string | 否 | 搜索关键词 |
| status | string | 否 | 按状态筛选 |
| page | number | 否 | 页码，默认 1 |
| pageSize | number | 否 | 每页条数，默认 10 |

```
DELETE /api/videos/:id
```

删除指定分析记录及其关联文件。

```
POST /api/videos/:id/reanalyze
```

重新触发分析任务。

## 5. 服务端架构图

```mermaid
graph TD
    A[客户端 / 前端] --> B[路由层 Router]
    B --> C[中间件层 Middleware]
    C --> D[控制器层 Controller]
    D --> E[服务层 Service]
    E --> F[数据访问层 Repository]
    F --> G[(SQLite 数据库)]
    E --> H[视频处理模块]
    H --> I[ffmpeg-static 帧提取]
    E --> J[大模型调用模块]
    J --> K[可配置 LLM API]
    E --> L[文件存储模块]
    L --> M[(本地文件系统)]

    subgraph Express 服务器
        B
        C
        D
        E
        F
        H
        J
        L
    end
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    ANALYSIS ||--|{ TIMELINE_EVENT : contains
    ANALYSIS ||--|{ FRAME : contains

    ANALYSIS {
        int id PK
        string video_filename
        string video_path
        string status
        int progress
        string summary_overview
        string summary_key_findings
        string error_message
        datetime created_at
        datetime updated_at
    }
    TIMELINE_EVENT {
        int id PK
        int analysis_id FK
        float timestamp
        string title
        string event_description
        string category
        string importance
        int frame_id FK
    }
    FRAME {
        int id PK
        int analysis_id FK
        float timestamp
        string image_path
    }
```

### 6.2 数据定义语言

分析记录表（analyses）
```sql
CREATE TABLE analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    video_filename VARCHAR(500) NOT NULL,
    video_path VARCHAR(1000) NOT NULL,
    status VARCHAR(20) DEFAULT 'queued' CHECK (status IN ('queued', 'extracting', 'analyzing', 'completed', 'failed')),
    progress INTEGER DEFAULT 0,
    summary_overview TEXT,
    summary_key_findings TEXT,
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_analyses_status ON analyses(status);
CREATE INDEX idx_analyses_created_at ON analyses(created_at DESC);
```

时间轴事件表（timeline_events）
```sql
CREATE TABLE timeline_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id INTEGER NOT NULL,
    timestamp REAL NOT NULL,
    title VARCHAR(200) NOT NULL,
    event_description TEXT NOT NULL,
    category VARCHAR(30) NOT NULL CHECK (category IN ('key_moment', 'narration', 'scene_change', 'data_display', 'interaction')),
    importance VARCHAR(10) NOT NULL DEFAULT 'medium' CHECK (importance IN ('high', 'medium', 'low')),
    frame_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_timeline_events_analysis_id ON timeline_events(analysis_id);
CREATE INDEX idx_timeline_events_timestamp ON timeline_events(timestamp);
CREATE INDEX idx_timeline_events_category ON timeline_events(category);
CREATE INDEX idx_timeline_events_importance ON timeline_events(importance);
```

关键帧表（frames）
```sql
CREATE TABLE frames (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id INTEGER NOT NULL,
    timestamp REAL NOT NULL,
    image_path VARCHAR(1000) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_frames_analysis_id ON frames(analysis_id);
```

## 7. 项目目录结构

```
video_timeline/
├── src/                        # 前端项目
│   ├── components/             # 通用组件
│   │   ├── VideoPlayer/        # 视频播放器组件
│   │   ├── Timeline/           # 时间轴组件
│   │   ├── FramePreview/       # 帧预览组件
│   │   ├── UploadZone/         # 上传区域组件
│   │   └── Layout/             # 布局组件（Header/Sidebar）
│   ├── pages/                  # 页面组件
│   │   ├── Home/               # 首页
│   │   ├── Analysis/           # 分析页
│   │   └── History/            # 历史记录页
│   ├── stores/                 # Zustand 状态管理
│   │   ├── useAnalysisStore.ts
│   │   └── useHistoryStore.ts
│   ├── services/               # API 请求封装
│   │   └── api.ts
│   ├── types/                  # TypeScript 类型定义
│   │   └── index.ts
│   ├── hooks/                  # 自定义 Hooks
│   ├── utils/                  # 工具函数
│   ├── App.tsx
│   └── main.tsx
├── api/                        # 后端项目
│   ├── src/
│   │   ├── routes/             # 路由定义
│   │   │   └── videos.ts
│   │   ├── controllers/        # 控制器
│   │   │   └── videoController.ts
│   │   ├── services/           # 业务逻辑
│   │   │   ├── videoService.ts
│   │   │   ├── frameExtractor.ts   # ffmpeg 帧提取
│   │   │   └── llmService.ts       # 大模型调用
│   │   ├── repositories/       # 数据访问层
│   │   │   ├── analysisRepository.ts
│   │   │   └── frameRepository.ts
│   │   ├── middleware/         # 中间件
│   │   │   ├── upload.ts       # 文件上传（multer）
│   │   │   └── errorHandler.ts # 错误处理
│   │   ├── database/           # 数据库
│   │   │   └── init.ts         # 数据库初始化
│   │   ├── types/              # TypeScript 类型定义
│   │   │   └── index.ts
│   │   ├── config/             # 配置
│   │   │   └── index.ts
│   │   └── app.ts              # Express 应用入口
│   ├── uploads/                # 视频上传目录
│   ├── frames/                 # 提取帧存储目录
│   ├── tsconfig.json
│   └── package.json
├── shared/                     # 前后端共享类型定义
│   └── types.ts
├── .env.example                # 环境变量示例文件
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
└── postcss.config.js
```

## 8. 核心处理流程

```mermaid
sequenceDiagram
    participant U as 用户
    participant F as 前端
    participant B as 后端
    participant FF as ffmpeg-static
    participant LLM as 大模型 API
    participant DB as 数据库

    U->>F: 上传视频
    F->>B: POST /api/videos/upload
    B->>DB: 创建分析记录（status: queued）
    B->>B: 保存视频文件到 uploads/
    B-->>F: 返回分析任务 ID

    loop 轮询状态
        F->>B: GET /api/videos/:id/status
        B-->>F: 返回当前状态和进度
    end

    B->>FF: 提取关键帧（每 N 秒一帧，压缩至 720p）
    FF-->>B: 返回帧图片列表
    B->>DB: 保存帧信息（status: extracting）

    B->>DB: 更新状态（status: analyzing）
    B->>LLM: 分批发送帧图片 + 分析提示词
    LLM-->>B: 返回时间轴事件和总结

    B->>DB: 保存时间轴事件（含 title/description/category/importance）和总结
    B->>DB: 更新状态（status: completed）

    F->>B: GET /api/videos/:id/result
    B-->>F: 返回完整分析结果
    F->>U: 展示视频播放器 + 时间轴 + 总结
```

## 9. 大模型调用设计

### 9.1 大模型可配置方案

系统支持两种 API 协议：OpenAI 兼容协议和 Anthropic 协议，用户通过 `.env` 文件配置大模型提供商。后端根据 LLM_PROVIDER 自动选择对应的协议适配器。

#### 支持的大模型提供商

| 提供商 | LLM_PROVIDER | 协议 | 说明 | API 地址 |
|--------|-------------|------|------|---------|
| OpenAI | openai | OpenAI 兼容 | GPT-4o 等多模态模型 | https://api.openai.com/v1 |
| Anthropic | anthropic | Anthropic 原生 | Claude 3.5 Sonnet 等多模态模型 | https://api.anthropic.com |
| Google Gemini | gemini | OpenAI 兼容 | Gemini 1.5 Pro/Flash | https://generativelanguage.googleapis.com/v1beta/openai/ |
| DeepSeek | deepseek | OpenAI 兼容 | DeepSeek-VL 等视觉模型 | https://api.deepseek.com/v1 |
| 本地 Ollama | ollama | OpenAI 兼容 | 本地运行的开源多模态模型 | http://localhost:11434/v1 |
| 自定义兼容 API | custom | OpenAI 兼容 | 任何 OpenAI 兼容 API | 用户自定义 |

#### 环境变量配置（.env）

```env
# 大模型配置
LLM_PROVIDER=openai
LLM_API_KEY=sk-your-api-key-here
LLM_API_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o

# 服务配置
PORT=3001
UPLOAD_DIR=uploads
FRAMES_DIR=frames
MAX_FILE_SIZE=524288000
DB_PATH=data/video_timeline.db

# 帧提取配置
FRAME_INTERVAL=5
MAX_FRAMES=60
FRAME_WIDTH=720
FRAME_QUALITY=80
```

#### 配置说明

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| LLM_PROVIDER | 是 | openai | 大模型提供商标识 |
| LLM_API_KEY | 是 | - | API 密钥（Ollama 本地模式可填任意值） |
| LLM_API_BASE_URL | 否 | 根据提供商自动填充 | API 基础地址，自定义时必填 |
| LLM_MODEL | 是 | gpt-4o | 模型名称，需支持多模态（图片输入） |
| PORT | 否 | 3001 | 后端服务端口 |
| UPLOAD_DIR | 否 | uploads | 视频上传存储目录 |
| FRAMES_DIR | 否 | frames | 帧图片存储目录 |
| MAX_FILE_SIZE | 否 | 524288000 | 最大上传文件大小（字节，默认 500MB） |
| DB_PATH | 否 | data/video_timeline.db | SQLite 数据库文件路径 |
| FRAME_INTERVAL | 否 | 5 | 帧提取间隔（秒） |
| MAX_FRAMES | 否 | 60 | 最大提取帧数 |
| FRAME_WIDTH | 否 | 720 | 帧图片宽度（像素），按比例缩放 |
| FRAME_QUALITY | 否 | 80 | JPEG 压缩质量（1-100） |

#### 各提供商配置示例

**OpenAI GPT-4o：**
```env
LLM_PROVIDER=openai
LLM_API_KEY=sk-xxxxxxxx
LLM_MODEL=gpt-4o
```

**Google Gemini：**
```env
LLM_PROVIDER=gemini
LLM_API_KEY=AIzaSyxxxxxxxx
LLM_MODEL=gemini-1.5-pro
```

**DeepSeek：**
```env
LLM_PROVIDER=deepseek
LLM_API_KEY=sk-xxxxxxxx
LLM_MODEL=deepseek-chat
```

**Anthropic Claude：**
```env
LLM_PROVIDER=anthropic
LLM_API_KEY=sk-ant-xxxxxxxx
LLM_MODEL=claude-sonnet-4-20250514
```

**本地 Ollama（需先安装 Ollama 并拉取多模态模型）：**
```env
LLM_PROVIDER=ollama
LLM_API_KEY=ollama
LLM_API_BASE_URL=http://localhost:11434/v1
LLM_MODEL=llava
```

### 9.2 帧提取策略

- 每隔 N 秒提取1帧（N 通过 FRAME_INTERVAL 配置，默认 5 秒）
- 视频时长 < 1分钟：每2秒1帧
- 视频时长 1-10分钟：每5秒1帧
- 视频时长 > 10分钟：每10秒1帧
- 最多提取 MAX_FRAMES 帧（默认 60），避免超出大模型 token 限制
- 帧图片压缩至 FRAME_WIDTH 宽度（默认 720p），JPEG 质量 FRAME_QUALITY（默认 80%）
- 单帧图片约 50-100KB，60 帧总计约 3-6MB

### 9.3 大模型 Prompt 设计

系统提示词核心要求：
1. 分析每一帧图片及其时间戳
2. 识别视频中的关键事件和转折点
3. 为每个事件生成结构化信息（timestamp、title、description、category、importance）
4. 生成视频整体概述和关键发现
5. 严格按 JSON 格式返回结果
6. 同一时间段（10秒内）最多标记1个事件
7. category 必须从预定义列表中选择
8. importance 根据事件对理解视频内容的重要性判断

### 9.4 分批调用策略

当帧数 > 20 时，采用分批调用策略：
- 每批 10-15 帧，包含时间戳信息
- 每批独立调用 LLM，返回该批次时间段的事件
- 最后合并所有批次结果，按时间排序
- 去重：同一时间段（10秒内）只保留 importance 最高的事件

### 9.5 结果解析与校验

后端收到大模型返回后：
1. 解析 JSON 字符串
2. 校验 timeline 数组中每个事件的字段完整性
3. 校验 category 和 importance 值是否在预定义范围内
4. 校验 timestamp 是否在视频时长范围内
5. 校验失败时使用默认值填充，确保不阻塞流程

## 10. 跨平台部署指南

### 10.1 前置依赖

| 依赖 | macOS | Windows | 说明 |
|------|-------|---------|------|
| Node.js >= 18 | 官网下载 / brew install node | 官网下载 / winget install OpenJS.NodeJS | 运行时环境 |
| ffmpeg | 无需安装（ffmpeg-static 内嵌） | 无需安装（ffmpeg-static 内嵌） | npm 包自动提供对应平台二进制 |

### 10.2 安装与启动

```bash
# 1. 克隆项目
git clone <repo-url>
cd video_timeline

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 文件，填入大模型 API 配置

# 4. 启动开发环境（前端 + 后端同时启动）
npm run dev
```

### 10.3 跨平台注意事项

1. **路径分隔符**：所有文件路径使用 `path.join()` 拼接，禁止硬编码 `/` 或 `\`
2. **换行符**：.env 文件使用 LF 换行，.gitattributes 统一配置
3. **文件权限**：uploads/ 和 frames/ 目录启动时自动创建，Windows 无需额外权限处理
4. **ffmpeg-static**：npm install 时自动下载对应平台二进制，无需手动配置
5. **better-sqlite3**：npm install 时自动编译原生模块，需确保系统有 C++ 编译工具链（macOS: Xcode Command Line Tools；Windows: Visual Studio Build Tools 或通过 npm install --global windows-build-tools）
6. **数据库路径**：默认 data/video_timeline.db，启动时自动创建 data 目录
