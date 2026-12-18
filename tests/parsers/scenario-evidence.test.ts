/**
 * Tests for scenario evidence in Python tests and shell CI scripts.
 *
 * SPDX-FileCopyrightText: 2026 Mattia Egloff <mattia.egloff@pm.me>
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { ScenarioEvidenceParser } from "../../src/parsers/scenario-evidence.js";

describe("ScenarioEvidenceParser", () => {
  const parser = new ScenarioEvidenceParser();

  it("collects annotations on Python test functions", () => {
    const result = parser.parseFile(
      "/linux-app/tests/atspi/test_launch.py",
      `class TestAppLaunch:
    # @scenario: accessibility :: Screen reader announces app structure on desktop
    def test_window_has_title(self, gtk_app):
        assert gtk_app.get_name() == "Vauchi"
`,
    );
    const test = result.entities.find(
      (entity) => entity.name === "test_window_has_title",
    );

    expect(test).toBeDefined();
    expect(test!.layer).toBe("unit_test");
    expect(test!.entityType).toBe("test_fn");
    expect(test!.metadata.scenarioAnnotations).toEqual([
      {
        feature: "accessibility",
        scenario: "Screen reader announces app structure on desktop",
      },
    ]);
  });

  it("treats an annotated shell CI script as end-to-end evidence", () => {
    const result = parser.parseFile(
      "/relay/ci/docker-smoke.sh",
      `#!/bin/sh
# @scenario: relay_network :: Deploy relay node with Docker
set -eu
docker build .
`,
    );

    expect(result.entities).toHaveLength(1);
    expect(result.entities[0]).toMatchObject({
      name: "docker-smoke",
      entityType: "test_suite",
      layer: "e2e_test",
      metadata: {
        scenarioAnnotations: [
          {
            feature: "relay_network",
            scenario: "Deploy relay node with Docker",
          },
        ],
      },
    });
  });
});
