# ADR-0020: 首屏 bundle 预算按 Phase 2 终测定为 205 KB

状态：已接受（2026-12-08，Arc UI 迁移 Phase 2 收口 checkpoint）
影响模块：质量门禁、CI 预算
决策票：bza-pko.3（迁移收口 checkpoint）
上位：ADR-0019 第 2、3 条（198.3 KB 实测值下一次结构变动后须复测，若继续上涨须另立 ADR，不得静默抬高）

## 背景

ADR-0019 按 Phase 1 实测把首屏预算定为 200 KB gzip（实测 198.3 KB）。
Phase 2 把壳层与列表页也换到 Arc 控件后，按同一口径（index.html 及其
modulepreload，gzip -6）在收口复测为 **200.3 KB**，超出预算 0.3 KB。
分项（KB gzip）：入口 118.9、motion 共享 chunk（errors-*，含 framer-motion）
57.3、add-dom-event（Radix 共享）18.4、root 4.1、theme-bootstrap 0.5、
rolldown-runtime 0.4、early-press 0.7。Phase 2 增量来自入口图的合法接入：
Welcome/列表空态的 Arc EmptyState、SkeletonScreen 与列表骨架的 Arc Skeleton、
以及原型删减后 Rolldown 共享 chunk 划分变化；57.3 KB 的 motion chunk 是已验收
的 Arc 按钮按压动效的底层依赖，入口（Shell/List 的 ui 控件）真实引用，无法靠
路由懒加载消除（manualChunks 绕 preload 只会改变记账，不改变真实加载）。

## 决策

1. 首屏预算由 200 KB 上调至 **205 KB gzip**（实测 200.3 KB 沿用 ADR-0019 的
   「向上取整到 5 KB 的下一档」规则），scripts/check-bundle-budget.mjs 的
   BUDGET_BYTES 与 CONSTRAINTS.md 预算表同轮同步。
2. 其余口径不变：看板/详情/设置仍为 lazy route chunk，不在首屏口径内；
   覆盖率口径与 92% floor 不变（ADR-0018/0019）。质量测试夹具 210 KB 仍大于
   新预算，超限断言强度不变。
3. 下一次结构变动（入口图增删共享 chunk 级依赖等）后须按同一口径复测；
   继续上涨须另立 ADR 并给出裁剪评估，不得连续静默抬高。

## 后果

- `check:size` 在新预算下通过（200.3 ≤ 205）；首屏 gzip 相对迁移前基线
  （HEAD 实测 148.9 KB）增加约 51 KB，启动解析成本随之上升，已由本 ADR
  与 ADR-0019 一并记账。
- 若后续要收紧，只能凭新的实测与裁剪方案（如移除入口图中的共享依赖）另立 ADR。

## 被拒绝的备选

- **裁掉入口图的 motion**：等于放弃已验收的 Arc 按钮动效（迁移的核心收益之一），
  为 0.3 KB 的账面超限做功能让步不成立。
- **改 chunk 策略绕开 preload 记账**：让共享 chunk 不出现在 index.html 的
  modulepreload 中只改变口径数字，真实首屏仍需下载执行，属于为过门禁弱化测量，
  与本仓库「不可弱化检查」原则冲突。
- **静默把预算改成 201 KB**：违反 ADR-0019 第 3 条的留痕要求。
