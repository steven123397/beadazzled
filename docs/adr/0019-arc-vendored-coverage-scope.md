# ADR-0019: Arc vendored 代码的覆盖率口径与首屏 bundle 预算

状态：已接受（2026-12-08，Phase 1 迁移执行中，用户批准「感觉可以正式迁移了」）
影响模块：前端测试、质量门禁、CI 预算
决策票：bza-edp.3（Phase 1 epic bza-edp）

## 背景

Phase 1 把控件层（src/components/ui 与共享组件）适配到 Arc 原语，`src/components/arc/**` 以 vendored
registry 代码形式进入仓库（shadcn CLI 安装，本地仅做 lint/格式与移除 default export 的机械修正，无自研逻辑）。
连同迁移期的一次性原型 `src/features/prototype/**` 一起计数时，`npm run test:unit:coverage` 实测
lines 74.16%（2965/3998），远低于 ADR-0018 的 92% floor；拖累几乎全部来自未被测的 vendored 组件
（如 card/select/tabs 等 Phase 2 尚未接入页面的组件为 0%）与原型代码，而不是应用代码本身。
同一轮实测首屏 JS（index.html 及其 preload，`npm run check:bundle` 口径）为 198.3 KB gzip，
超过现行 150 KB 预算（迁移前因原型地基已达 150.4 KB）；增量主要来自入口图经 ui 适配层引入的
Arc Badge/Button/Input 与 motion 共享 chunk（badge chunk 约 40.5 KB 被 preload），以及
0.5 KB 的主题预水合脚本 `public/theme-bootstrap.js`。

## 决策

1. **覆盖率口径**：vitest.config.ts 的 coverage.exclude 增加 `src/components/arc/**`（vendored
   registry 代码，其行为由上游测试与我们的适配层测试间接覆盖，不单独设门槛）与
   `src/features/prototype/**`（一次性评估原型，Phase 3 删除，届时同步移除该排除项）。
   lines 92% 门槛不变，应用代码与全部 ui 适配层分支继续计数。
   排除后实测（2026-12-08）：lines 92.94%（2793/3005）、statements 92.87%、branches 87.51%、functions 93.46%，通过门禁。
2. **bundle 预算**：首屏预算由 150 KB gzip 上调至 200 KB（实测 198.3 KB 向上取整到 5 KB 的下一档），
   `scripts/check-bundle-budget.mjs` 的 BUDGET_BYTES 与 CONSTRAINTS.md 预算表同轮同步。
   启动影响：首屏 gzip 增加约 48 KB（约 +32%），WebView2 解析/执行成本随之上升；看板/详情/设置/原型仍为
   lazy route chunk，不在首屏口径内，此次增量来自壳层共享控件的底层依赖，无法靠拆分路由消除。
3. 预算与口径的后续收紧只能凭新的实测记录人工上调/下调并同步本 ADR 与 CONSTRAINTS.md；
   不得为空过门禁而调低覆盖率 floor（ratchet 只收紧，见 ADR-0018）。

## 后果

- `test:unit:coverage` 在新口径下通过（92.94% ≥ 92%）；应用与适配层新分支仍须补测。
- `check:size` 在新预算下通过；198.3 KB 的实测值下一次结构变动（Phase 2 页面迁移）后须复测，
  若继续上涨须另立 ADR，不得静默抬高。
- vendored 代码的逻辑变更（上游升级、本地修正）不受覆盖率门禁保护，质量靠适配层契约测试、
  类型检查与手动截图回归。

## 被拒绝的备选

- **把 vendored 代码计入覆盖率**：会激励为凑数测试厂商内部实现，或反过来为了过门禁删减未接入组件；
  且 Phase 2 逐页接入时数字会无意义地波动，掩盖应用代码的真实覆盖变化。
- **调低 lines 门槛至与含 vendored 口径匹配**：与 ADR-0018「只收紧」冲突，且会把应用代码回退藏进新口径。
- **为守 150 KB 做架构变通**（如把壳层控件改回手写、入口图拆分绕过 preload 口径）：首屏增量来自
  共享控件的合法依赖，变通只会扭曲设计；按实测记账并在本 ADR 留痕更可复核。
- **per-file 覆盖率门禁**：与 ADR-0018 的拒绝理由相同，维护与噪声成本不成比例。