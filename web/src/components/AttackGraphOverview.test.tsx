import { describe, expect, it, vi } from "vitest";
import type {
  AttackGraphObjective,
  AttackGraphPath,
  AttackGraphResponse,
} from "../api/types";
import { buildTopology } from "./AttackGraphOverview";

const objective: AttackGraphObjective = {
  id: 5,
  project_id: 2,
  title: "读取受保护数据",
  description: "取得受保护数据",
  predicate: { operation: "read" },
  status: "ACHIEVED",
  terminal_evidence_id: 90,
};

const paths: AttackGraphPath[] = [
  {
    id: 10,
    project_id: 2,
    objective_id: objective.id,
    title: "已失效路径",
    status: "BROKEN",
    broken_reason: "上游能力已失效",
  },
  {
    id: 11,
    project_id: 2,
    objective_id: objective.id,
    title: "有效替代路径",
    status: "COMPLETE",
  },
];

const data: AttackGraphResponse = {
  objectives: [objective],
  objective_requirements: [],
  capabilities: [
    {
      id: 20,
      project_id: 2,
      capability_type: "DATA_READ",
      label: "数据读取能力",
      scope: {},
      status: "AVAILABLE",
      origin_type: "VULNERABILITY",
      producer_case_id: 100,
    },
  ],
  vulnerabilities: [
    {
      id: 100,
      title: "访问控制缺陷",
      summary: "访问控制校验缺失",
      class_id: "AUTH_BYPASS",
      severity: "HIGH",
      local_proof_state: "LOCALLY_PROVEN",
    },
  ],
  transitions: [
    {
      id: 30,
      case_id: 100,
      trigger_action: { method: "GET" },
      violated_invariant: "受保护数据不得匿名读取",
      direct_effect: "读取数据",
      output_capability_type: "DATA_READ",
      output_capability_scope: {},
    },
  ],
  preconditions: [],
  proof_decisions: [],
  paths,
  path_steps: paths.map((path) => ({
    id: path.id,
    path_id: path.id,
    transition_id: 30,
    ordinal: 1,
  })),
};

describe("AttackGraphOverview topology", () => {
  it("uses unique visual node IDs when paths share a transition", () => {
    const topology = buildTopology(data, objective, paths, vi.fn());
    const ids = topology.nodes.map((node) => node.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("path-10-transition-30");
    expect(ids).toContain("path-11-transition-30");
  });

  it("renders broken paths with danger nodes and red dashed edges", () => {
    const topology = buildTopology(data, objective, paths, vi.fn());
    const brokenNode = topology.nodes.find(
      (node) => node.id === "path-10-transition-30"
    );
    const brokenEdge = topology.edges.find((edge) =>
      edge.id.includes("path-10-transition-30")
    );

    expect(brokenNode?.data.state).toBe("danger");
    expect(brokenEdge?.style?.stroke).toBe("#ff737d");
    expect(brokenEdge?.style?.strokeDasharray).toBe("5 5");
  });

  it("draws multiple vulnerability prerequisites as branches, not as a sequence", () => {
    const branchPath: AttackGraphPath = {
      id: 12,
      project_id: 2,
      objective_id: objective.id,
      title: "组合前置路径",
      status: "COMPLETE",
    };
    const transitions = [101, 102, 103].map((caseId) => ({
      id: caseId + 100,
      case_id: caseId,
      trigger_action: { method: "POST" },
      violated_invariant: "访问控制约束",
      direct_effect: "取得对应能力",
      output_capability_type: `CAPABILITY_${caseId}`,
      output_capability_scope: {},
    }));
    const branchData: AttackGraphResponse = {
      ...data,
      paths: [branchPath],
      path_steps: transitions.map((transition, index) => ({
        id: index + 1,
        path_id: branchPath.id,
        transition_id: transition.id,
        ordinal: index + 1,
      })),
      transitions,
      vulnerabilities: [101, 102, 103].map((id) => ({
        id,
        title: `漏洞 ${id}`,
        summary: "已验证",
        class_id: "BUSINESS_LOGIC",
        severity: "HIGH",
        local_proof_state: "LOCALLY_PROVEN",
      })),
      capabilities: [101, 102, 103].map((caseId) => ({
        id: caseId + 200,
        project_id: 2,
        capability_type: `CAPABILITY_${caseId}`,
        label: `能力 ${caseId}`,
        scope: {},
        status: "AVAILABLE" as const,
        origin_type: "VULNERABILITY" as const,
        producer_case_id: caseId,
      })),
      preconditions: [101, 102].map((caseId, index) => ({
        id: index + 1,
        transition_id: 203,
        ordinal: index + 1,
        capability_type: `CAPABILITY_${caseId}`,
        scope_predicate: {},
        description: `前置能力 ${caseId}`,
        satisfied_by_capability_id: caseId + 200,
      })),
    };

    const topology = buildTopology(branchData, objective, [branchPath], vi.fn());
    const terminalNodeId = "path-12-transition-203";

    expect(
      topology.edges.some(
        (edge) =>
          edge.source === "path-12-transition-201" &&
          edge.target === terminalNodeId
      )
    ).toBe(true);
    expect(
      topology.edges.some(
        (edge) =>
          edge.source === "path-12-transition-202" &&
          edge.target === terminalNodeId
      )
    ).toBe(true);
    expect(
      topology.edges.some(
        (edge) =>
          edge.source === "path-12-transition-201" &&
          edge.target === "path-12-transition-202"
      )
    ).toBe(false);
  });

  it("shares a single entry node for multiple root transitions and builds swimlane groups", () => {
    const multiRootData: AttackGraphResponse = {
      ...data,
      transitions: [
        {
          id: 30,
          case_id: 100,
          trigger_action: { method: "GET" },
          violated_invariant: "约束A",
          direct_effect: "取得边界执行权",
          output_capability_type: "OS_COMMAND_EXECUTION",
          output_capability_scope: {},
          host_id: "h-web",
          host_label: "Webserver",
          networks: ["192.168.10.0/24"],
        },
        {
          id: 31,
          case_id: 101,
          trigger_action: { method: "POST" },
          violated_invariant: "约束B",
          direct_effect: "泄露部署私钥",
          output_capability_type: "SSH_PRIVATE_KEY",
          output_capability_scope: {},
          host_id: "h-web",
          host_label: "Webserver",
          networks: ["192.168.10.0/24"],
        },
      ],
      vulnerabilities: [
        ...data.vulnerabilities,
        {
          id: 101,
          title: "部署私钥泄露",
          summary: "私钥泄露",
          class_id: "CONFIG_LEAK",
          severity: "HIGH",
          local_proof_state: "LOCALLY_PROVEN",
        },
      ],
      path_steps: [
        { id: 1, path_id: 11, transition_id: 30, ordinal: 1 },
        { id: 2, path_id: 11, transition_id: 31, ordinal: 2 },
      ],
    };

    const topology = buildTopology(multiRootData, objective, [paths[1]], vi.fn());
    const entryNodes = topology.nodes.filter((n) => n.type === "entryNode");
    const laneNodes = topology.nodes.filter((n) => n.type === "swimlaneGroup");
    const stageNodes = topology.nodes.filter((n) => n.type === "stageNode");

    expect(entryNodes).toHaveLength(1);
    expect(laneNodes).toHaveLength(1);
    expect(stageNodes.every((n) => n.parentNode === laneNodes[0].id)).toBe(true);
    // 父节点必须排在子节点之前
    expect(topology.nodes.indexOf(laneNodes[0])).toBeLessThan(
      topology.nodes.indexOf(stageNodes[0])
    );
  });

  it("chains ordered path steps horizontally when explicit preconditions are absent", () => {
    const seqData: AttackGraphResponse = {
      ...data,
      transitions: [101, 102, 103].map((caseId, idx) => ({
        id: caseId + 100,
        case_id: caseId,
        trigger_action: { method: "POST" },
        violated_invariant: `约束 ${idx + 1}`,
        direct_effect: `阶段 ${idx + 1} 突破`,
        output_capability_type: "OS_COMMAND_EXECUTION",
        output_capability_scope: {},
        host_id: `host-${idx + 1}`,
        host_label: `Host-${idx + 1}`,
        networks: [`192.168.${10 + idx}.0/24`],
      })),
      vulnerabilities: [101, 102, 103].map((id) => ({
        id,
        title: `漏洞 ${id}`,
        summary: "已验证",
        class_id: "RCE",
        severity: "CRITICAL",
        local_proof_state: "LOCALLY_PROVEN",
      })),
      path_steps: [101, 102, 103].map((caseId, idx) => ({
        id: idx + 1,
        path_id: paths[1].id,
        transition_id: caseId + 100,
        ordinal: idx + 1,
      })),
    };

    const topology = buildTopology(seqData, objective, [paths[1]], vi.fn());
    const entryNode = topology.nodes.find((n) => n.type === "entryNode")!;
    expect(
      topology.edges.some(
        (e) => e.source === entryNode.id && e.target === "path-11-transition-201"
      )
    ).toBe(true);
    expect(
      topology.edges.some(
        (e) => e.source === entryNode.id && e.target === "path-11-transition-202"
      )
    ).toBe(false);
    expect(
      topology.edges.some(
        (e) => e.source === "path-11-transition-201" && e.target === "path-11-transition-202"
      )
    ).toBe(true);
    expect(
      topology.edges.some(
        (e) => e.source === "path-11-transition-202" && e.target === "path-11-transition-203"
      )
    ).toBe(true);
  });
});
