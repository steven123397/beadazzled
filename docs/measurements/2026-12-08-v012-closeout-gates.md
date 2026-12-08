# v0.1.2 简化收口门禁与性能预算记录（2026-12-08）

状态：bza-jkn.4 收口验收记录。本文件只记录本机实跑结果与既有基线引用，不修改任何预算阈值；未实测的项如实标注，不以推测数字代替测量。

- 分支：`feat/v012-closeout`（基线 `main@1808d3c`）
- 本批次提交：`2cf79a4` feat(v0.1.2): 降级态窗口焦点自动刷新 (bza-2uq)；`d3eb2d5` chore(v0.1.2): actions/cache 升至 v6.1.0 (bza-6wk)；本文件随 docs 提交进入同分支
- 环境：Windows 本机开发机；Node v24.15.0；npm 11.12.1；rustc/cargo 1.98.1

## 结果总表

| # | 命令 | exit | 结论 |
|---|---|---:|---|
| 1 | `npm run check:fast` | 0 | PASS |
| 2 | `npm run check:task` | 0 | PASS（含前端 lines ≥92% 门禁） |
| 3 | `npm run test:rust` | 0 | PASS |
| 4 | `npm run build` | 0 | PASS |
| 5 | `npm run check:size` | 0 | PASS（首屏预算余量仅 1.9 KB，见下） |
| 6 | 冷启动 `npm run measure:startup` | — | **本次未实测**（原因见下，沿用既有基线） |

## 逐项记录

### 1. `npm run check:fast` — exit 0

依次为 typecheck、lint、check:versions、check:secrets，全部通过：

- `tsc -b`：0 error
- `eslint .`：0 error
- check-versions：0.1.1 三处一致（package.json、Cargo.toml、tauri.conf.json）
- check-secrets：gitleaks 扫描 106 commits / ~2.86 MB，no leaks found

### 2. `npm run check:task` — exit 0

依次为 check:bindings、check:boundaries、test:quality、test:unit:coverage、test:rust:coverage：

- check-bindings：`src/bindings/bd.ts matches the generated output`
- check-boundaries：clean（340 files scanned）
- test:quality：178 pass / 0 fail（tests 178）
- test:unit:coverage：87 test files、**727 tests 全过**；覆盖率汇总 **lines 92.93%（2803/3016）≥ 92% 门禁 PASS**；仅记录项：statements 92.87%、branches 87.53%、functions 93.72%。本批次改动的 `useSync.ts` lines 98.01%
- test:rust:coverage：bridge lines **93.0%（1553/1670）≥ 80% PASS**

对照 CONSTRAINTS：前端行覆盖预算为 ≥92%（lines-only ratchet，ADR-0018），本次 92.93%，不低于既有实测基线 92.88% 的取整 floor；bridge 行覆盖 ≥80%，本次 93.0%。

### 3. `npm run test:rust` — exit 0

`cargo test --manifest-path src-tauri/Cargo.toml`：**235 passed / 0 failed**（各测试二进制汇总：149 + 29 + 13 + 10 + 10 + 5 + 5 + 4 + 3 + 3 + 2 + 1 + 1，另有 0 测试的 doc-tests 与空二进制）。无 ignored 中新增跳过。

注：cargo test 期间 `export_bindings` 会回写 `src/bindings/bd.ts`，本次仅产生行尾（LF/CRLF）churn、无文本 diff，已用 `git checkout -- src/bindings/bd.ts` 还原；工作树提交前保持干净，bindings 内容未漂移（与 check:bindings 结论一致）。

### 4. `npm run build` — exit 0

`tsc -b && vite build`：2509 modules transformed，built in 8.73s。入口 chunk `assets/index-*.js` 483.80 kB（Vite 自报 gzip 153.02 kB；预算判定以 check-bundle-budget 脚本的 gzipSync 口径为准，见下一项）。

### 5. `npm run check:size` — exit 0

- check-bundle-seam：9 bundles free of `__BEADAZZLED_E2E__`
- check-bundle-budget：**first screen 148.1 KB gzip ≤ 150.0 KB 预算 PASS**（仅入口 index chunk）。余量仅 **1.9 KB（约 1.3%）**，较 CONSTRAINTS 记录的 143.2 KB（余量约 4.5%）已明显收窄；本次焦点自动刷新只在入口路径增加了 useSync 的小段监听代码，不是收窄的主因（收窄主要发生在先前批次），但余量已薄，后续任何入口依赖增长都可能击穿该预算，提请协调方注意。
- check-size（安装包 ≤15 MB）：本地既存安装包 `beadazzled_0.1.0_x64-setup.exe` 与 `beadazzled_0.1.1_x64-setup.exe` 各 2.15 MB，均在预算内。**如实说明：本次未运行 `npm run build:app`（不在本批次门禁清单内），上述安装包是 2026-11-04 的既存产物，不是本分支代码的构建结果；当前代码的安装包体积结论待协调方在发布构建时确认。**

### 6. 冷启动：本次未实测（环境与风险判断）

已通读 `scripts/measure-startup.mjs`。判断为**不能在本环境低风险且有代表性地运行**，理由：

1. 脚本只在 release 二进制缺失时才自动构建（`tauri build --no-bundle`）；本机现有 `src-tauri/target/release/beadazzled.exe` 是 2026-11-04 的产物（5,502,464 B），早于当前源码，按脚本自身的 freshness 口径必然 stale，直接运行只会测到旧二进制上的数字，不能代表本分支。
2. 有代表性的测量要求先做完整 release 构建（不在本批次清单内），再连续启动 GUI 40 次（20 冷 + 20 热）并以 `taskkill /T /F` 结束进程树；且脚本不隔离应用配置目录（与已安装应用共用 `%APPDATA%\\com.steven123397.beadazzled\\config.json`，活动工作区随每次启动加载）。在本子智能体会话中弹出真实窗口并强制结束进程树不属于低风险操作。

沿用既有基线（不编造本次数字）：

- CONSTRAINTS「仅测量」表：冷启动 **P95 908ms（n=20，P50 648ms，2026-11-04）**，预算 ≤2000ms；热启动 P95 725–807ms（三轮 n=20），预算 ≤800ms（warn 级）。
- [2026-11-01-startup.md](2026-11-01-startup.md) 四轮（A–D）：冷启动 P95 880–947ms 全部 PASS（≤2000ms）；2026-11-04 测量节奏修复后热启动 P95 725–807ms。

残余风险：首屏 JS 已逼近 150 KB 预算（见第 5 项），本分支冷启动相较 2026-11-04 基线可能略慢；协调方应在发布构建上补测 `npm run measure:startup` 并以该结果作为最终预算结论。

## 与 CONSTRAINTS 预算对照

| 预算 | 阈值 | 本次结果 | 判定 |
|---|---|---|---|
| 类型 / lint / 格式相关编辑循环项 | 0 error | check:fast exit 0（格式在提交前另行 prettier 复查） | PASS |
| 版本一致 | 3 处一致 | 0.1.1 三处一致 | PASS |
| secrets | 0 | gitleaks 106 commits 无泄漏 | PASS |
| 架构边界 | 0 违规 | clean（340 files） | PASS |
| 前端行覆盖 | ≥92% lines | 92.93%（2803/3016） | PASS |
| bridge 行覆盖 | ≥80% | 93.0%（1553/1670） | PASS |
| 首屏 JS | ≤150 KB gzip | 148.1 KB gzip（余量 1.9 KB） | PASS（余量薄） |
| 安装包体积 | ≤15 MB | 既存产物各 2.15 MB；本分支未重建 | PASS（产物过期，待发布构建确认） |
| 冷启动 P95 | ≤2.0s（warn） | 未实测；既有基线 880–947ms | 沿用基线，未重测 |
| 热启动 P95 | ≤800ms（warn） | 未实测；既有基线 725–807ms | 沿用基线，未重测 |
| 滚动预算 | p50<18 / p95<22 / max<50ms（warn） | 未重测；见 [2026-11-03-scroll-budget-alignment.md](2026-11-03-scroll-budget-alignment.md) 既有 PASS 基线 | 沿用基线，未重测 |

## 失败与偏差处理

- 上述 5 项实跑门禁**无失败项**，无需修复后重跑；没有为通过检查而弱化 CONSTRAINTS、删除或跳过任何测试，也没有新增 suppression。
- 唯一过程偏差：test:rust 回写 bindings 文件产生行尾 churn，已还原（见第 3 项注），不构成代码变更。
- 未跑项如实声明：`measure:startup` 未实测（理由见第 6 项）；`build:app` 未跑（不在本批次清单），安装包体积为既存产物数字；浏览器 E2E、scroll/navigation/memory 测量未在本批次运行，由协调方在最终全量/CI 中负责。
- 本批次代码改动范围：useSync 焦点自动刷新（不进入滚动/渲染路径）、ci.yml 的 actions/cache 版本行及其质量测试断言；均未触及 bza-jkn.7 的任何条目。
