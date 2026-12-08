# Vitest 前端覆盖率测量（2026-12-08）

状态：B13（bza-c99.3 / bza-c99.3.1）重测基线，[ADR-0018](../adr/0018-frontend-coverage-ratchet.md) 的测量依据。旧票面 91.17% 在仓库无可复现出处，已作废，不作为 floor。

## 环境与方法

| 项 | 值 |
|---|---|
| 日期 | 2026-12-08 |
| 基线提交 | 8da9604dab16ecf709b4872ca70d0442088e4fbb（测量时工作区仅新增 test:unit:coverage 脚本，未设阈值） |
| 命令 | npm run test:unit:coverage（即 vitest run --coverage，v8 provider） |
| 工具 | Node v24.15.0、npm 11.12.1、Vitest 5.0.5 |
| 结果规模 | 87 个测试文件、719 个测试全部通过 |

## 结果

| 指标 | 覆盖率 | 计数 |
|---|---:|---:|
| Statements | 92.82% | 2896/3120 |
| Branches | 87.5% | 2093/2392 |
| Functions | 93.68% | 801/855 |
| Lines | 92.88% | 2767/2979 |

## 结论

- lines floor 取实测 92.88% 向下取整为 **92%**，只在 vitest.config.ts 的 coverage.thresholds.lines 设门禁（block），见 ADR-0018。
- branches、functions、statements 只记录、不设门禁；不设 per-file 门禁，不开 autoUpdate。
- floor 只可凭新的重测记录人工上调，不得为让检查通过而下调。
