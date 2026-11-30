#!/usr/bin/env node
'use strict';

/**
 * Normalize Tea (DataFinder / tea-next) dashboard layout to the 60-column grid.
 *
 * Why this exists:
 * Legacy Tea v1 dashboards (where page_config was originally null) store card
 * coordinates on a 12-column grid (w = 3 / 4 / 6, h = 6 / 7 / 8).
 * Tea-Next (page_config.props.layout) uses a 60-column grid (minW = 12, maxW = 60,
 * minH = 2, maxH = 8; standard 2-col = 30x4, 3-col = 20x4, 4-col = 15x4).
 * `internal-cli tea dashboard subscribe-reports` copies legacy 12-col entries unscaled
 * into the 60-col page_config.props.layout alongside new 30x4 cards, squashing all
 * existing cards into 5%-10% skinny strips on the left.
 *
 * Usage:
 *   node fix-tea-dashboard-layout.cjs --project-id 55 --dashboard-id 7293363600452747782 [--dry-run]
 *   node fix-tea-dashboard-layout.cjs --project-id 55 --dashboard-id 7293363600452747782,7114340080268870149
 *
 * Options:
 *   --project-id <id>     Tea project_id (required, e.g. 55)
 *   --dashboard-id <ids>  Dashboard ID or comma-separated IDs (required)
 *   --tea-host <url>      Tea host origin (default: https://<internal-analytics-platform>)
 *   --site <site>         internal-cli Titan passport site (default: i18n-tt)
 *   --default-h <int>     Standardized card height in 60-col grid (default: 4)
 *   --dry-run             Inspect and print normalized layout without PATCHing
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = {
    projectId: '',
    dashboardIds: [],
    teaHost: process.env.TEA_HOST || 'https://<internal-analytics-platform>',
    site: process.env.BYTEDCLI_SITE || 'i18n-tt',
    defaultH: 4,
    dryRun: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--project-id') args.projectId = String(argv[++i] || '').trim();
    else if (k === '--dashboard-id') {
      args.dashboardIds = String(argv[++i] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (k === '--tea-host') args.teaHost = String(argv[++i] || '').replace(/\/+$/, '');
    else if (k === '--site') args.site = String(argv[++i] || '').trim();
    else if (k === '--default-h') args.defaultH = Number(argv[++i] || 4);
    else if (k === '--dry-run') args.dryRun = true;
    else if (k === '--help' || k === '-h') {
      console.log(
        'Usage: node fix-tea-dashboard-layout.cjs --project-id <pid> --dashboard-id <did[,did2]> [--tea-host <origin>] [--site i18n-tt] [--default-h 4] [--dry-run]'
      );
      process.exit(0);
    }
  }
  if (!args.projectId || args.dashboardIds.length === 0) {
    console.error('Error: --project-id and --dashboard-id are required. Pass --help for usage.');
    process.exit(1);
  }
  return args;
}

function loadTitanCookieGetter() {
  const candidates = [];
  if (process.env.BYTEDCLI_ROOT) {
    candidates.push(path.join(process.env.BYTEDCLI_ROOT, 'dist/auth/titan_passport.js'));
  }
  try {
    const binPath = execFileSync('which', ['internal-cli'], { encoding: 'utf8' }).trim();
    if (binPath) {
      const realBin = fs.realpathSync(binPath);
      const pkgRoot = path.resolve(path.dirname(realBin), '..');
      candidates.push(path.join(pkgRoot, 'dist/auth/titan_passport.js'));
    }
  } catch {}
  candidates.push('/opt/homebrew/lib/node_modules/@internal-scope/internal-cli/dist/auth/titan_passport.js');

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return require(p).getTitanPassportCookieHeader;
    }
  }
  throw new Error('Cannot locate internal-cli dist/auth/titan_passport.js. Ensure internal-cli is installed.');
}

function makeCard60(i, x, y, w, h) {
  return {
    i: String(i),
    x,
    y,
    w,
    h,
    minW: 12,
    maxW: 60,
    minH: 2,
    maxH: 8,
    moved: false,
    static: false,
  };
}

function validateLayout60(cards) {
  const issues = [];
  for (let idx = 0; idx < cards.length; idx++) {
    const a = cards[idx];
    if (
      typeof a.x !== 'number' ||
      typeof a.y !== 'number' ||
      typeof a.w !== 'number' ||
      typeof a.h !== 'number' ||
      !Number.isFinite(a.x + a.y + a.w + a.h)
    ) {
      issues.push(`non-numeric coords on ${a.i}: ${JSON.stringify(a)}`);
      continue;
    }
    if (a.w < 12 || a.w > 60 || a.x < 0 || a.x + a.w > 60) {
      issues.push(`invalid 60-col width/bounds on ${a.i}: x=${a.x}, w=${a.w}`);
    }
    if (a.h < 2 || a.h > 8 || a.y < 0) {
      issues.push(`invalid 60-col height/y on ${a.i}: y=${a.y}, h=${a.h}`);
    }
    for (let j = idx + 1; j < cards.length; j++) {
      const b = cards[j];
      const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
      const overlapY = a.y < b.y + b.h && a.y + a.h > b.y;
      if (overlapX && overlapY) {
        issues.push(`overlap between ${a.i} (${a.x},${a.y},${a.w}x${a.h}) and ${b.i} (${b.x},${b.y},${b.w}x${b.h})`);
      }
    }
  }
  return issues;
}

function normalizeDashboardLayout(dashboard, defaultH = 4) {
  const legacyList = Array.isArray(dashboard.layout) ? dashboard.layout : [];
  const pcList = Array.isArray(dashboard.page_config?.props?.layout) ? dashboard.page_config.props.layout : [];
  const childrenIds = Array.isArray(dashboard.page_config?.children)
    ? dashboard.page_config.children.map((c) => String(c.componentId)).filter(Boolean)
    : [];

  // Build ordered union of all report IDs on the dashboard
  const orderedIds = [];
  const seen = new Set();
  for (const id of [
    ...childrenIds,
    ...pcList.map((c) => String(c.i)),
    ...legacyList.map((c) => String(c.i)),
  ]) {
    if (id && !seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }

  const currentIssues = pcList.length > 0 ? validateLayout60(pcList) : ['page_config.props.layout is empty'];
  if (currentIssues.length === 0 && pcList.length === orderedIds.length) {
    return { needsFix: false, issues: [], normalized: pcList };
  }

  const legacyById = new Map(legacyList.map((c) => [String(c.i), c]));
  const pcById = new Map(pcList.map((c) => [String(c.i), c]));

  // Separate positioned legacy/existing cards vs unpositioned/appended cards
  const positioned = [];
  const unpositionedIds = [];

  for (const id of orderedIds) {
    const leg = legacyById.get(id);
    const pc = pcById.get(id);

    if (leg && typeof leg.x === 'number' && typeof leg.y === 'number' && typeof leg.w === 'number') {
      const is12Col = leg.w <= 12 && leg.x + leg.w <= 12;
      const w60 = Math.min(60, Math.max(12, is12Col ? leg.w * 5 : leg.w));
      const x60 = Math.min(60 - w60, Math.max(0, is12Col ? leg.x * 5 : leg.x));
      positioned.push({ id, rawY: leg.y, x: x60, w: w60 });
    } else if (pc && typeof pc.x === 'number' && typeof pc.y === 'number' && typeof pc.w === 'number' && pc.w >= 12) {
      // Keep valid 60-col cards that came after subscribe-reports in unpositioned tail so y rows pack cleanly
      unpositionedIds.push(id);
    } else {
      unpositionedIds.push(id);
    }
  }

  // Group positioned cards by original rawY, sort rows & columns, and pack rows cleanly without gaps/overlaps
  const rowMap = new Map();
  for (const item of positioned) {
    if (!rowMap.has(item.rawY)) rowMap.set(item.rawY, []);
    rowMap.get(item.rawY).push(item);
  }
  const sortedRawYs = [...rowMap.keys()].sort((a, b) => a - b);

  const result = [];
  let cursorY = 0;

  for (const ry of sortedRawYs) {
    const rowItems = rowMap.get(ry).sort((a, b) => a.x - b.x);
    let rowX = 0;
    for (const item of rowItems) {
      const placeX = item.x >= rowX && item.x + item.w <= 60 ? item.x : rowX;
      if (placeX + item.w > 60) {
        cursorY += defaultH;
        rowX = 0;
        result.push(makeCard60(item.id, 0, cursorY, item.w, defaultH));
        rowX = item.w;
      } else {
        result.push(makeCard60(item.id, placeX, cursorY, item.w, defaultH));
        rowX = placeX + item.w;
      }
    }
    cursorY += defaultH;
  }

  // Pack remaining cards in clean 2-column (w=30, h=defaultH) rows
  for (let idx = 0; idx < unpositionedIds.length; idx++) {
    const col = idx % 2;
    const y = cursorY + Math.floor(idx / 2) * defaultH;
    result.push(makeCard60(unpositionedIds[idx], col * 30, y, 30, defaultH));
  }

  const postIssues = validateLayout60(result);
  if (postIssues.length > 0) {
    throw new Error(`Internal normalization produced invalid layout: ${postIssues.join('; ')}`);
  }

  return { needsFix: true, issues: currentIssues, normalized: result };
}

async function main() {
  const args = parseArgs(process.argv);
  const getTitanPassportCookieHeader = loadTitanCookieGetter();
  const cookie = await getTitanPassportCookieHeader(args.teaHost, args.site);

  for (const did of args.dashboardIds) {
    const url = `${args.teaHost}/datafinder/api/v1/projects/${args.projectId}/dashboards/${did}`;
    const getRes = await fetch(url, { headers: { Cookie: cookie, Accept: 'application/json' } });
    const getJson = await getRes.json();
    const current = getJson?.data?.[did];
    if (!current) {
      console.error(`[ERROR] Dashboard ${did} not found or inaccessible: ${JSON.stringify(getJson)}`);
      process.exitCode = 1;
      continue;
    }

    const { needsFix, issues, normalized } = normalizeDashboardLayout(current, args.defaultH);
    console.log(
      `[Dashboard ${did}] "${current.name}" | cards=${normalized.length} | needsFix=${needsFix}` +
        (issues.length ? ` | detected=${issues.slice(0, 3).join('; ')}${issues.length > 3 ? '...' : ''}` : '')
    );

    if (!needsFix) continue;

    if (args.dryRun) {
      console.log(`  [dry-run] Normalized 60-col layout preview (${normalized.length} cards):`);
      for (const c of normalized) {
        console.log(`    id=${c.i} -> x=${c.x}, y=${c.y}, w=${c.w}, h=${c.h}`);
      }
      continue;
    }

    const reportIds = normalized.map((c) => c.i);
    const payload = {
      dashboard_id: did,
      name: current.name,
      description: current.description || '',
      extra: { ...(current.extra || {}), edit_tag: 1 },
      layout: normalized,
      page_config: {
        componentName: 'dashboard-page',
        componentId: did,
        children: reportIds.map((rid) => ({ componentName: 'Report', componentId: rid })),
        props: {
          dashboardName: current.name,
          dashboardDesc: current.description || '',
          layout: normalized,
        },
      },
    };

    const patchRes = await fetch(url, {
      method: 'PATCH',
      headers: { Cookie: cookie, Accept: 'application/json', 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    const patchJson = await patchRes.json();
    if (patchJson.code !== 200) {
      console.error(`  [ERROR] PATCH failed on ${did}: ${JSON.stringify(patchJson)}`);
      process.exitCode = 1;
      continue;
    }

    const verifyRes = await fetch(url, { headers: { Cookie: cookie, Accept: 'application/json' } });
    const verified = (await verifyRes.json())?.data?.[did];
    const vLayout = verified?.page_config?.props?.layout || [];
    const verifyIssues = validateLayout60(vLayout);
    if (verifyIssues.length > 0 || vLayout.length !== normalized.length) {
      console.error(`  [ERROR] Read-back verification failed on ${did}: ${verifyIssues.join('; ')}`);
      process.exitCode = 1;
      continue;
    }
    console.log(
      `  [OK] PATCH + read-back verified on ${did}: ${vLayout.length} cards, widths=${JSON.stringify([
        ...new Set(vLayout.map((c) => c.w)),
      ])}, heights=${JSON.stringify([...new Set(vLayout.map((c) => c.h))])}`
    );
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { normalizeDashboardLayout, validateLayout60 };
