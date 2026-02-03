"use strict";

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function printHelp() {
  const msg = `
Git code line statistics

Usage:
  git-stat --repos <path1,path2> --author <name> --since <YYYY-MM-DD> --until <YYYY-MM-DD> [--branch <branch>] [--json] [--out <file>]
  git-stat --repo <path> --author <name> --since <YYYY-MM-DD> --until <YYYY-MM-DD> [--branch <branch>] [--json] [--out <file>]

Options:
  --repo <path>          Repo path (can be repeated)
  --repos <p1,p2>        Comma-separated repo paths
  --author <name>        Git author filter
  --since <date>         Start date (inclusive)
  --until <date>         End date (inclusive)
  --branch <branch>      Branch name (optional; defaults to current)
  --json                 Output JSON
  --out <file>           Write output to file
  --help                 Show help

Examples:
  git-stat --repos e:\\a,e:\\b --author jiangpengzhen --since 2025-11-01 --until 2025-11-30
  git-stat --repo . --author jiangpengzhen --since 2025-11-01 --until 2025-11-30 --branch main
`;
  console.log(msg.trim());
}

function parseArgs(argv) {
  const args = {
    repos: [],
    author: null,
    since: null,
    until: null,
    branch: null,
    json: false,
    out: null,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") {
      args.help = true;
      continue;
    }
    if (a === "--repo") {
      const v = argv[++i];
      if (!v) throw new Error("--repo requires a value");
      args.repos.push(v);
      continue;
    }
    if (a === "--repos") {
      const v = argv[++i];
      if (!v) throw new Error("--repos requires a value");
      const parts = v.split(",").map(s => s.trim()).filter(Boolean);
      args.repos.push(...parts);
      continue;
    }
    if (a === "--author") {
      const v = argv[++i];
      if (!v) throw new Error("--author requires a value");
      args.author = v;
      continue;
    }
    if (a === "--since") {
      const v = argv[++i];
      if (!v) throw new Error("--since requires a value");
      args.since = v;
      continue;
    }
    if (a === "--until") {
      const v = argv[++i];
      if (!v) throw new Error("--until requires a value");
      args.until = v;
      continue;
    }
    if (a === "--branch") {
      const v = argv[++i];
      if (!v) throw new Error("--branch requires a value");
      args.branch = v;
      continue;
    }
    if (a === "--json") {
      args.json = true;
      continue;
    }
    if (a === "--out") {
      const v = argv[++i];
      if (!v) throw new Error("--out requires a value");
      args.out = v;
      continue;
    }
    throw new Error(`Unknown argument: ${a}`);
  }

  return args;
}

function runGit(repo, args) {
  const gitArgs = [
    "-C",
    repo,
    "log",
  ];

  if (args.branch) {
    gitArgs.push(args.branch);
  }

  gitArgs.push(
    `--author=${args.author}`,
    `--since=${args.since}`,
    `--until=${args.until}`,
    "--pretty=tformat:",
    "--numstat"
  );

  const res = spawnSync("git", gitArgs, { encoding: "utf8" });
  if (res.error) {
    throw res.error;
  }
  if (res.status !== 0) {
    const err = (res.stderr || "").trim();
    throw new Error(err || `git log failed for ${repo}`);
  }
  return res.stdout || "";
}

function isGitRepo(repo) {
  if (!fs.existsSync(repo)) return false;
  const res = spawnSync("git", ["-C", repo, "rev-parse", "--is-inside-work-tree"], { encoding: "utf8" });
  return res.status === 0 && (res.stdout || "").trim() === "true";
}

function parseNumstat(output) {
  let add = 0;
  let subs = 0;
  const lines = output.split(/\r?\n/);
  for (const line of lines) {
    if (!line) continue;
    const parts = line.split("\t");
    if (parts.length < 2) continue;
    const a = parts[0];
    const s = parts[1];
    if (a === "-" || s === "-") continue; // binary
    const ai = Number(a);
    const si = Number(s);
    if (Number.isNaN(ai) || Number.isNaN(si)) continue;
    add += ai;
    subs += si;
  }
  const loc = add - subs;
  return { add, subs, loc };
}

function padRight(s, n) {
  return s + " ".repeat(Math.max(0, n - s.length));
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv);
  } catch (e) {
    console.error(String(e.message || e));
    printHelp();
    process.exit(2);
  }

  if (args.help) {
    printHelp();
    return;
  }

  if (!args.repos.length || !args.author || !args.since || !args.until) {
    console.error("Missing required arguments.");
    printHelp();
    process.exit(2);
  }

  const repos = args.repos.map(r => path.resolve(r));

  let totalAdd = 0;
  let totalSubs = 0;

  const results = [];

  for (const repo of repos) {
    if (!isGitRepo(repo)) {
      console.error(`Not a git repo: ${repo}`);
      continue;
    }

    let out;
    try {
      out = runGit(repo, args);
    } catch (e) {
      console.error(`Failed to run git for ${repo}: ${String(e.message || e)}`);
      continue;
    }

    const r = parseNumstat(out);
    totalAdd += r.add;
    totalSubs += r.subs;
    results.push({ repo, ...r });
  }

  if (!results.length) {
    console.error("No valid repo results.");
    process.exit(1);
  }

  const totalLoc = totalAdd - totalSubs;
  let output = "";

  if (args.json) {
    const payload = {
      meta: {
        author: args.author,
        since: args.since,
        until: args.until,
        branch: args.branch || null,
        repos: repos,
      },
      results: results,
      totals: {
        added: totalAdd,
        removed: totalSubs,
        total: totalLoc,
      },
    };
    output = JSON.stringify(payload, null, 2) + "\n";
  } else {
    const maxRepoLen = Math.max(...results.map(r => r.repo.length), "repo".length);
    const header = [
      padRight("repo", maxRepoLen),
      padRight("added", 10),
      padRight("removed", 10),
      padRight("total", 10)
    ].join("  ");
    output += header + "\n";
    output += "-".repeat(header.length) + "\n";

    for (const r of results) {
      const row = [
        padRight(r.repo, maxRepoLen),
        padRight(String(r.add), 10),
        padRight(String(r.subs), 10),
        padRight(String(r.loc), 10)
      ].join("  ");
      output += row + "\n";
    }

    output += "-".repeat(header.length) + "\n";
    const totalRow = [
      padRight("TOTAL", maxRepoLen),
      padRight(String(totalAdd), 10),
      padRight(String(totalSubs), 10),
      padRight(String(totalLoc), 10)
    ].join("  ");
    output += totalRow + "\n";
  }

  if (args.out) {
    fs.writeFileSync(path.resolve(args.out), output, "utf8");
  }
  process.stdout.write(output);
}

main();
