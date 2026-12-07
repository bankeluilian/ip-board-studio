# IP Board Studio｜Modular IP Design Board Builder (v2)

面向 IP 形象设计的模块化展板在线编辑器。实现完整设计工作流闭环：**内容规划 → 素材上传与 IP 母版锁定 → 模块自由组合与精密排版 → 实时模板样式/布局参数/多格式 AI 提示词编译 → 高清导出与系列交付**。

---

## 技术栈

- **前端框架**：React 19 + TypeScript + Vite 8
- **UI 与样式**：Tailwind CSS v4 + shadcn/ui 原语（Radix UI）+ Lucide Icons
- **二维画布**：Konva + React Konva（物理 mm 标尺、点阵绘图台、缩放/旋转吸附、右键菜单、300 DPI 离线裁剪渲染）
- **拖拽系统**：`@dnd-kit/core` + `@dnd-kit/sortable`（模块库/素材库精准落槽拖入 + 底部系列展板缩略图排序）
- **状态管理与持久化**：Zustand + 不可变历史栈（失焦/400ms 防抖合并入栈）+ Dexie (IndexedDB `assets` 独立分表存储与 800ms 防抖自动保存)
- **数据校验与导出**：Zod v4 + `jspdf`（按需动态分包）+ `jszip`（按需动态分包）
- **字体系统**：`@fontsource/*` 内置 7 款字体（思源黑体 / 思源宋体 / 站酷小薇体 / 马善政楷书 / Inter / Source Serif 4 / JetBrains Mono），按需懒加载 woff2 子集 + 导出前字形覆盖校验
- **自动化测试**：Vitest + Testing Library + `fake-indexeddb`

---

## 安装与启动

```bash
cd ip-board-studio
pnpm install
pnpm dev
```

打开浏览器访问本地地址（例如 `http://localhost:5173`）。

### 常用命令

```bash
pnpm test     # 运行核心引擎、Asset 分离存储、质检与 UI 组件自动化测试
pnpm lint     # 运行 oxlint 代码静态检查
pnpm build    # 运行 TypeScript 类型检查与 Vite 生产构建
pnpm preview  # 预览构建产物
```

---

## 项目目录结构

```text
src/
├── components/
│   ├── canvas/       # BoardCanvas / BoardRulers (mm物理标尺) / ModuleNode (遮罩+色卡比例条) / SnapGuidesLayer
│   ├── editor/       # AI 规划/4方案布局/风格提取/BYOK配置/贴图精准裁剪/快捷键/微缩预览弹窗
│   ├── inspector/    # 属性编辑(设计/内容/画布) + 实时样式与提示词抽屉 + 交付质检面板
│   ├── layout/       # 顶部导航栏
│   ├── library/      # 左侧面板：8大类手风琴模块库 + IP素材库与母版锁定 + 图层管理
│   ├── pages/        # 五大页面：首页 / 项目中心 / 模板中心 / 编辑工作台 / 导出中心
│   ├── pages-bar/    # 底部系列展板缩略图条与全局风格同步
│   ├── toolbar/      # 顶部画布工具栏（标尺/网格/边距/出血/吸附/对齐/AI/保存）
│   └── ui/           # shadcn/ui 原语与 CommitInput/CommitNumberField
├── engine/
│   ├── canvas.ts     # 内部槽位几何、对齐/分布、Z-Index 排序、适应画布
│   ├── collision.ts  # 旋转 AABB 碰撞检测、边界约束与空位检索
│   ├── export.ts     # 1:1 离屏高倍 Konva 渲染（300 DPI PNG / 带出血裁切线 PDF / 双格式 JSON / ZIP）
│   ├── history.ts    # 不可变 Undo/Redo 历史栈
│   ├── layout.ts     # 4 方案确定性自动布局引擎（主视觉中心/模块网格/杂志编辑/三视图矩阵）
│   ├── promptBuilder.ts # 实时编译 4 种 AI 提示词 + Design Tokens JSON/CSS + 轻量布局蓝图
│   ├── qualityCheck.ts  # 6 项交付质检引擎（边距/重叠/空槽/分辨率/截断/跨页色彩一致）
│   └── snap.ts       # 屏幕像素阈值智能吸附（移动 + 缩放边缘 + Shift 15°旋转）
├── modules/
│   ├── index.ts      # 模块汇总与实例化工厂（49 个可编辑模块）
│   ├── categories.ts # 八大分类元数据
│   ├── helpers.ts    # 子槽位构造助手
│   ├── character/    # 01 角色基础
│   ├── profile/      # 02 角色档案
│   ├── visual/       # 03 视觉规范
│   ├── expression/   # 04 表情动作
│   ├── narrative/    # 05 文化叙事
│   ├── merchandise/  # 06 文创衍生（含徽章/挂件轮廓遮罩）
│   ├── branding/     # 07 品牌应用
│   ├── custom/       # 08 自定义模块
│   └── presets/      # 8 套内置视觉主题、8 大分类可编辑模板、小晦翁 5 页系列示例工程
├── schemas/          # Zod v4 模型（Project / Board / Module / Asset / Theme / Template / Bundle）
├── services/
│   ├── aiConfig.ts        # BYOK 远程大模型配置与连通测试（localStorage）
│   ├── aiInterfaces.ts    # 可替换 AI 服务接口契约
│   ├── aiPlanner.ts       # AI 内容规划（主题改写 + 一键生成多页系列）
│   ├── aiLayout.ts        # AI 自动布局适配器
│   ├── aiStyleAnalyzer.ts # Canvas 像素色板提取与风格分析
│   └── storage.ts         # Dexie IndexedDB（Project 与 Asset 独立分表存储与迁移）
├── store/
│   ├── editorStore.ts     # 选中态、缩放平移、标尺、吸附线、剪贴板、样式刷
│   └── projectStore.ts    # 项目/展板/模块/素材母版状态、防抖历史栈与 800ms 自动保存
└── utils/
    ├── assetResolver.ts   # Asset ID 轻量解析与内存缓存
    ├── geometry.ts        # 旋转 AABB 包围盒与合并计算
    ├── id.ts              # 唯一 ID 生成器
    ├── image.ts           # 图片读取、Cover/Contain 裁剪几何与参考图像素聚类
    └── units.ts           # mm / Stage px / pt / 300 DPI export px 换算工具
```

---

## 字体系统与导出校验

画布文字是用浏览器当下可用的字体栅格化的，因此「画布好看、导出跑版」是这类工具最常见的静默故障。字体系统从三个层面堵住它：

1. **内置字体**：`src/services/fonts.ts` 注册 7 款随包分发的字体（woff2，按需懒加载，不依赖外网 CDN）。中文子集含完整 ASCII 与 7300+ 汉字，中英混排不会回退。
2. **字体栈回退**：所有渲染点（画布、离屏导出）统一走 `getFontStack()`。系统字体（如 `PingFang SC`）不可用时回退到内置字体，而不是浏览器默认字体，因此 Windows 与 macOS 导出的版式一致。
3. **导出前校验**：`src/engine/fontCheck.ts` 收集展板上每一个字体使用点及其真实文本，报告四类问题——字体未安装、内置字体未加载、**缺字（豆腐块）**、字重未内置。导出中心顶部会显示检查结果，导出管线在渲染前自动 `ensureBoardFonts()`。

字形覆盖表 `src/services/fontCoverage.generated.ts` 由脚本生成，改动字体后重新生成：

```
pip install fonttools brotli
python scripts/gen-font-coverage.py
```

---

## AI 模型配置说明（本地模拟 vs BYOK 远程 API）

- 未配置远程 API Key 时，工作台默认运行在**本地模拟模式**（确定性规则规划、4 方案防碰撞布局、Canvas 像素聚类提色、12 项实时画布提示词编译），界面会明确标注，无需外网即可全功能使用。
- 点击工作台顶部工具栏的 **钥匙图标（模型设置）**，可配置 **OpenAI 兼容接口** 或 **Google Gemini API Key** 并执行连通测试，密钥仅保存于本地浏览器 `localStorage`。

---

## 后续演进清单

1. **云端账号与团队协作**：多人实时协同编辑、云端项目仓库与在线模板分享市场。
2. **原生矢量文本与中文字体子集 PDF**：当前 PDF 导出以 200 DPI 高清画布页嵌入保障中文零乱码，后续可通过服务端字体子集化输出全矢量可检索 PDF。
3. **直接对接生图工作流 API**：将编译后的区域提示词与锁定母版参考图一键推流至 ComfyUI / Flux / 生图队列回填模块槽位。
