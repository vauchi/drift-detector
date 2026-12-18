/**
 * Scenario annotations in Python tests and shell CI scripts.
 *
 * SPDX-FileCopyrightText: 2026 Mattia Egloff <mattia.egloff@pm.me>
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { basename, extname } from "node:path";
import type {
  Layer,
  LayerParser,
  ParseResult,
  ParsedEntity,
  ReferenceHint,
} from "../types.js";

interface ScenarioAnnotation {
  feature: string;
  scenario: string;
}

function parseAnnotation(value: string): ScenarioAnnotation | null {
  const separator = value.indexOf(" :: ");
  if (separator <= 0) return null;
  const feature = value.slice(0, separator).trim();
  const scenario = value.slice(separator + 4).trim();
  return feature && scenario ? { feature, scenario } : null;
}

function detectLayer(path: string): Layer {
  if (path.includes("/ci/") || path.includes("/e2e/")) return "e2e_test";
  if (path.includes("/tests/")) return "unit_test";
  return "source";
}

export class ScenarioEvidenceParser implements LayerParser {
  readonly languageId = "scenario-evidence";
  readonly filePatterns = ["**/*.py", "**/*.sh"];

  parseFile(path: string, content: string): ParseResult {
    const entities: ParsedEntity[] = [];
    const references: ReferenceHint[] = [];
    const annotations: ScenarioAnnotation[] = [];
    const layer = detectLayer(path);
    const extension = extname(path);

    for (const [index, line] of content.split("\n").entries()) {
      const lineNumber = index + 1;
      const match = line.match(/^\s*#\s*@scenario:\s*(.+)/);
      if (match) {
        const annotation = parseAnnotation(match[1].trim());
        if (annotation) {
          annotations.push(annotation);
          references.push({
            type: "annotation",
            target: match[1].trim(),
            line: lineNumber,
          });
        }
        continue;
      }

      if (extension !== ".py") continue;
      const test = line.match(/^\s*def\s+(test_\w+)\s*\(/);
      if (!test) continue;
      entities.push({
        name: test[1],
        qualifiedName: `${basename(path)}::${test[1]}`,
        entityType: "test_fn",
        layer,
        startLine: lineNumber,
        endLine: lineNumber,
        signature: line.trim(),
        tags: [],
        metadata: annotations.length
          ? { scenarioAnnotations: [...annotations] }
          : {},
      });
      annotations.length = 0;
    }

    if (extension === ".sh" && annotations.length > 0) {
      const name = basename(path, extension);
      entities.push({
        name,
        qualifiedName: `${basename(path)}::${name}`,
        entityType: "test_suite",
        layer,
        startLine: 1,
        endLine: content.split("\n").length,
        tags: [],
        metadata: { scenarioAnnotations: annotations },
      });
    }

    return { entities, references, errors: [] };
  }
}
