#!/usr/bin/env node
/**
 * Workspace Icon Library Automated Enforcement Script (check-icons.mjs)
 * Wire into package.json prebuild/build and post-merge scripts.
 *
 * Flags:
 *   --root <dir>          Directory to scan (default: process.cwd())
 *   --manifest <path>     Path to manifest.json (default: <root>/manifest.json)
 *   --registry <path>     Path to icons-registry.ts (optional tamper check)
 *   --allowlist <path>    Optional JSON allowlist for phased migration of legacy files
 *   --report-only         Print violations without exiting non-zero
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const BANNED_LIBRARY_PATTERNS = [
  { name: "lucide-react", re: /from\s+["']lucide-react(?:\/[^"']*)?["']|require\(["']lucide-react["']\)/g },
  { name: "@heroicons", re: /from\s+["']@heroicons\/[^"']+["']/g },
  { name: "@fortawesome", re: /from\s+["']@fortawesome\/[^"']+["']/g },
  { name: "react-icons", re: /from\s+["']react-icons(?:\/[^"']*)?["']/g },
  { name: "@mui/icons-material", re: /from\s+["']@mui\/icons-material(?:\/[^"']*)?["']/g },
  { name: "Material Icons font link", re: /fonts\.googleapis\.com\/icon\?family=Material|material-icons|material-symbols/gi },
  { name: "FontAwesome CSS/class", re: /font-awesome|fontawesome|<i\s+[^>]*class(?:Name)?=["'][^"']*\bfa-[a-z0-9-]+/gi },
  { name: "/figmaAssets icon path", re: /\/figmaAssets\/[^"'\s)]+\.svg/gi },
];

const IGNORE_COMMENT_RE = /icon-lint-disable|check-icons-ignore|no-icon-check/i;
const SOURCE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".html", ".css", ".scss"]);
const SKIP_DIRS = new Set(["node_modules", "dist", "build", ".git", ".next", "coverage"]);

function sha256(content) {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (SOURCE_EXTS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

export function runIconCheck(options) {
  const rootDir = path.resolve(options.rootDir || process.cwd());
  const manifestPath = options.manifestPath
    ? path.resolve(options.manifestPath)
    : path.join(rootDir, "manifest.json");
  const allowlist = new Set();

  if (options.allowlistPath && fs.existsSync(options.allowlistPath)) {
    const raw = JSON.parse(fs.readFileSync(options.allowlistPath, "utf8"));
    for (const entry of Array.isArray(raw) ? raw : raw.files || []) {
      allowlist.add(path.resolve(rootDir, entry));
    }
  }

  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    : { activeIcons: [], deprecated: {}, retired: {}, verifiedRequestIds: [] };

  const activeSet = new Set((manifest.activeIcons || []).map((i) => i.name));
  const deprecatedMap = manifest.deprecated || {};
  const retiredMap = manifest.retired || {};
  const verifiedRequests = new Set(manifest.verifiedRequestIds || []);

  const violations = [];

  // 1. Check icons-registry.ts tamper checksum if provided or present
  const registryPath = options.registryPath
    ? path.resolve(options.registryPath)
    : path.join(rootDir, "icons-registry.ts");
  if (fs.existsSync(registryPath)) {
    const regContent = fs.readFileSync(registryPath, "utf8");
    const m = regContent.match(/export const REGISTRY_TAMPER_SHA256 = "([a-f0-9]{64})" as const;/);
    if (!m) {
      violations.push({
        file: path.relative(rootDir, registryPath),
        rule: "tampered-bundle",
        message: "Local icons-registry.ts is missing REGISTRY_TAMPER_SHA256 checksum.",
      });
    } else {
      const bodyBeforeHash = regContent.slice(0, m.index);
      const actualHash = sha256(bodyBeforeHash);
      if (actualHash !== m[1]) {
        violations.push({
          file: path.relative(rootDir, registryPath),
          rule: "tampered-bundle",
          message: `Local icons-registry.ts was modified (expected ${m[1].slice(0, 12)}, got ${actualHash.slice(0, 12)}).`,
        });
      }
    }
  }

  const files = walkFiles(rootDir);
  for (const file of files) {
    const rel = path.relative(rootDir, file);
    if (allowlist.has(file)) continue;
    // Skip the official icon package implementation files themselves
    if (
      rel.endsWith("icons-registry.ts") ||
      rel.endsWith("react/Icon.tsx") ||
      rel.endsWith("angular/app-icon.component.ts") ||
      rel.endsWith("check-icons.mjs")
    ) {
      continue;
    }

    const content = fs.readFileSync(file, "utf8");
    const isDesignSystemInternal =
      rel.includes("design-system/") ||
      rel.includes("code-a-ton/") ||
      rel.includes("emanager/");
    const isBrandLogoBoundary =
      rel.includes("brand-logos/") || /data-brand-logo(?:=["']true["'])?/.test(content);

    // 2. Reject generic ignore comments
    if (IGNORE_COMMENT_RE.test(content)) {
      violations.push({
        file: rel,
        rule: "no-ignore-comments",
        message: "Generic icon-lint ignore comments are forbidden.",
      });
    }

    // 3. Banned icon library imports / font links
    for (const pat of BANNED_LIBRARY_PATTERNS) {
      pat.re.lastIndex = 0;
      if (pat.re.test(content)) {
        violations.push({
          file: rel,
          rule: "banned-icon-library",
          message: `Banned icon library or asset usage detected (${pat.name}). Use <Icon> or <app-icon> from Workspace Icon Library.`,
        });
      }
    }

    // 4. Inline <svg> outside chart libraries (node_modules) and designated brand-logo boundary
    if (/<svg[\s>]/i.test(content) && !isBrandLogoBoundary) {
      violations.push({
        file: rel,
        rule: "inline-svg-banned",
        message: "Hand-drawn inline <svg> is forbidden outside node_modules chart libraries and the designated brand-logo boundary (Figma Logos frame 7843:596).",
      });
    }

    // 5. Check <Icon ...> and <app-icon ...> usages
    const iconTagRe = /<(Icon|app-icon)\b([^>]*?)(?:\/>|>)/g;
    let tagMatch;
    while ((tagMatch = iconTagRe.exec(content)) !== null) {
      const tagName = tagMatch[1];
      const attrs = tagMatch[2] || "";

      // 5a. Forbidden consumer override props (size, color, src, className, style)
      if (!isDesignSystemInternal) {
        const forbiddenProp = attrs.match(/\b(size|color|src|className|class|style)\s*=/);
        if (forbiddenProp) {
          violations.push({
            file: rel,
            rule: "forbidden-icon-override",
            message: `<${tagName}> does not allow "${forbiddenProp[1]}" override outside design-system components.`,
          });
        }
      }

      // 5b. Placeholder requestId validation
      const isPlaceholder = /\bplaceholder(?:\s*=\s*(?:\{true\}|["']true["']))?(?:\s|$)/.test(attrs);
      if (isPlaceholder) {
        const reqMatch = attrs.match(/\brequestId\s*=\s*["']([^"']+)["']/);
        if (!reqMatch || !reqMatch[1].trim()) {
          violations.push({
            file: rel,
            rule: "placeholder-missing-request-id",
            message: `<${tagName} placeholder> is missing a required verified requestId.`,
          });
        } else if (!verifiedRequests.has(reqMatch[1].trim())) {
          violations.push({
            file: rel,
            rule: "placeholder-unverified-request-id",
            message: `Placeholder requestId "${reqMatch[1].trim()}" is not in manifest.json verifiedRequestIds.`,
          });
        }
        continue;
      }

      // 5c. Validate icon name against active / deprecated / retired lists
      const nameMatch = attrs.match(/\bname\s*=\s*["']([^"']+)["']/);
      if (nameMatch) {
        const iconName = nameMatch[1];
        if (Object.prototype.hasOwnProperty.call(deprecatedMap, iconName)) {
          const rep = deprecatedMap[iconName];
          violations.push({
            file: rel,
            rule: "deprecated-icon",
            message: `Deprecated icon "${iconName}" is forbidden.${rep ? ` Replace with "${rep}".` : ""}`,
          });
        } else if (Object.prototype.hasOwnProperty.call(retiredMap, iconName)) {
          const rep = retiredMap[iconName];
          violations.push({
            file: rel,
            rule: "retired-icon",
            message: `Retired icon "${iconName}" was permanently removed.${rep ? ` Replace with "${rep}".` : ""}`,
          });
        } else if (activeSet.size > 0 && !activeSet.has(iconName)) {
          violations.push({
            file: rel,
            rule: "unknown-icon",
            message: `Unknown icon name "${iconName}" is not in manifest.json activeIcons.`,
          });
        }
      }
    }

    // 6. CSS overrides targeting app-icon or data-icon-name outside design-system components
    if ((file.endsWith(".css") || file.endsWith(".scss")) && !isDesignSystemInternal) {
      const cssOverrideRe = /(?:app-icon|\[data-icon-name[^\]]*\])[^{]*\{[^}]*\b(?:width|height|transform|scale|opacity|filter|color|fill|stroke)\s*:/gi;
      if (cssOverrideRe.test(content)) {
        violations.push({
          file: rel,
          rule: "css-icon-override",
          message: "CSS sizing, scaling, opacity, filter, or color overrides on <app-icon>/<Icon> are forbidden outside design-system components.",
        });
      }
    }
  }

  return {
    ok: violations.length === 0,
    violations,
    filesScanned: files.length,
  };
}

// CLI entrypoint
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const getFlag = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const reportOnly = args.includes("--report-only");
  const result = runIconCheck({
    rootDir: getFlag("--root") || process.cwd(),
    manifestPath: getFlag("--manifest"),
    registryPath: getFlag("--registry"),
    allowlistPath: getFlag("--allowlist"),
  });

  if (result.ok) {
    console.log(`[check-icons] OK (${result.filesScanned} files scanned, 0 violations).`);
    process.exit(0);
  } else {
    console.error(`[check-icons] Found ${result.violations.length} violation(s):`);
    for (const v of result.violations) {
      console.error(`  - [${v.rule}] ${v.file}: ${v.message}`);
    }
    process.exit(reportOnly ? 0 : 1);
  }
}
