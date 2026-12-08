# ADR-0018: 前端覆盖率 lines-only ratchet 门禁

状态：已接受（2026-12-08 复核定案，用户批准 Ask-first 变更）
影响模块：前端测试、质量门禁、CI
决策票：bza-c99.3；执行票：bza-c99.3.1

## 背景

CI 此前从未采集前端覆盖率，CONSTRAINTS.md 以「尚无历史基线」为例外，到期日 2026-12-31。旧观测值 91.17% 在仓库无可复现出处，PR1-6 大搬移后作废，不能直接作为 floor；bridge 的 80% 门槛独立保留，不并入前端。

## 决策

1. 在干净工作区用 npm run test:unit:coverage 重测，四项指标与日期写入 [2026-12-08-vitest-coverage.md](../measurements/2026-12-08-vitest-coverage.md)：lines 92.88%（2767/2979）、statements 92.82%、branches 87.5%、functions 93.68%。
2. package.json 新增 test:unit:coverage（vitest run --coverage）；test:unit 保持不变，继续服务编辑循环。check:task 与 CI 的 Frontend unit tests 步骤改用 coverage 版，tests/quality/ci-workflow.node-test.mjs 的脚本清单断言同步。
3. vitest.config.ts 的 coverage.thresholds 只设 lines: 92（实测 92.88% 向下取整），不设 branches、functions、statements 门禁，不设 per-file 门禁，不开 autoUpdate。
4. CONSTRAINTS.md 预算表新增「前端行覆盖 ≥92%」行（test:unit:coverage，CI + 交还前，block），并关闭无门槛例外行；branches/functions/statements 只记录、不设门禁。

### 上调规则

floor 只收紧：凭新的重测记录人工上调 thresholds.lines，并同步 measurements、本 ADR 与 CONSTRAINTS.md。不得为让检查通过而下调，不得用 autoUpdate 自动改写，不得以删测试换绿灯（CONSTRAINTS.md Floor）。

## 后果

- 交还前（check:task）与 CI 会在 lines < 92% 时 block；新增未覆盖前端代码必须补测或说明。
- 编辑循环仍跑无覆盖率的 test:unit，不受采集开销影响。
- branches 等三项数值随重测记录变化可见，但不会单独让门禁变红。

## 被拒绝的备选

- **per-file ratchet**：逐文件门槛的维护与噪声成本在单维护者规模上大于收益，全局 lines floor 已能捕获整体回退；确有需要时再凭新数据另立决策。
- **warn 分层**：Vitest thresholds 本无 warn 语义，只有通过/失败；做 warn 要另写脚本，且 warn 容易被静默忽略。本次直接定为 block，其余三项只记录。
- **autoUpdate**：自动把阈值改写为当前实测值会悄悄降低 floor、掩盖回退，与「ratchet 只收紧、须人工改并留 ADR 记录」冲突。
- **沿用旧 91.17%**：无生成元数据、无复现命令，已作废。
- **四项全部门禁**：branches 等噪声更大，冻结四项会增加单维护者摩擦；先只守 lines。
