# git-stat

Git 代码行数统计 CLI。

## 使用

```bash
node git-stat.js --repos e:\a,e:\b --author jiangpengzhen --since 2025-11-01 --until 2025-11-30
node git-stat.js --repo . --author jiangpengzhen --since 2025-11-01 --until 2025-11-30 --branch main
node git-stat.js --repo . --author jiangpengzhen --since 2025-11-01 --until 2025-11-30 --json
node git-stat.js --repo . --author jiangpengzhen --since 2025-11-01 --until 2025-11-30 --out report.txt
```

## 参数

- `--repo <path>`：单个 repo（可重复）
- `--repos <p1,p2>`：多个 repo（逗号分隔）
- `--author <name>`：作者
- `--since <date>`：开始日期（包含）
- `--until <date>`：结束日期（包含）
- `--branch <branch>`：分支（可选）
- `--json`：JSON 输出
- `--out <file>`：输出到文件

## 输出

```
repo                         added      removed    total
---------------------------------------------------------
E:\a                         28         29         -1
E:\b                         10         2          8
---------------------------------------------------------
TOTAL                        38         31         7
```

## JSON 输出示例

```json
{
  "meta": {
    "author": "jiangpengzhen",
    "since": "2025-11-01",
    "until": "2025-11-30",
    "branch": null,
    "repos": [
      "E:\\a"
    ]
  },
  "results": [
    {
      "repo": "E:\\a",
      "add": 28,
      "subs": 29,
      "loc": -1
    }
  ],
  "totals": {
    "added": 28,
    "removed": 29,
    "total": -1
  }
}
```
