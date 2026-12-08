import { MarkerType, type Edge, type Node } from "reactflow";
import type {
  AttackGraphCapability,
  AttackGraphObjective,
  AttackGraphPath,
  AttackGraphResponse,
  AttackGraphTransition,
  AttackGraphVulnerability,
} from "../../api/types";
import {
  STATUS_META,
  type CausalEdgeData,
  type ChainStage,
  type GraphNodeData,
  type NodeDetailData,
  type Selection,
  type StagePreconditionItem,
} from "./types";

const STAGE_NODE_W = 286;
const STAGE_NODE_H = 196;
const COMPACT_NODE_W = 246;
const COMPACT_NODE_H = 112;
const COL_GAP = 390;
const ROW_GAP = 220;
const LANE_PAD_X = 28;
const LANE_PAD_TOP = 60;
const LANE_PAD_BOTTOM = 22;
const LANE_GAP_Y = 34;

function capabilityTitle(capability: AttackGraphCapability | undefined, fallback: string) {
  return capability?.label || capability?.capability_type || fallback;
}

function causalEdge(
  id: string,
  source: string,
  target: string,
  options?: {
    label?: string;
    routeSessionId?: number | null;
    dashed?: boolean;
    broken?: boolean;
    highlighted?: boolean;
  }
): Edge<CausalEdgeData> {
  const broken = Boolean(options?.broken);
  const dashed = Boolean(options?.dashed);
  const highlighted = Boolean(options?.highlighted);
  const color = broken ? "#ff737d" : dashed ? "#64748b" : "var(--accent)";

  return {
    id,
    source,
    target,
    sourceHandle: "right",
    targetHandle: "left",
    type: "causalEdge",
    zIndex: 5,
    animated: !broken && highlighted,
    data: {
      label: options?.label,
      routeSessionId: options?.routeSessionId,
      broken,
      dashed,
      highlighted,
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 14,
      height: 14,
      color,
    },
    style: {
      stroke: color,
      strokeWidth: broken ? 2 : highlighted ? 2.6 : 1.9,
      opacity: broken ? 0.92 : dashed ? 0.72 : 0.88,
      strokeDasharray: broken ? "5 5" : dashed ? "6 4" : undefined,
    },
  };
}

function transitionSequence(path: AttackGraphPath, data: AttackGraphResponse) {
  return data.path_steps
    .filter((item) => item.path_id === path.id)
    .sort((a, b) => a.ordinal - b.ordinal)
    .map((step) => data.transitions.find((item) => item.id === step.transition_id))
    .filter((item): item is AttackGraphTransition => Boolean(item));
}

function resolveStageContext(
  transition: AttackGraphTransition,
  vuln?: AttackGraphVulnerability,
) {
  const hostId = transition.host_id ?? vuln?.host_id ?? null;
  const assetId = transition.asset_id ?? vuln?.asset_id ?? null;
  const hostLabel = transition.host_label ?? vuln?.host_label ?? null;
  const ipAddresses = transition.ip_addresses?.length
    ? transition.ip_addresses
    : vuln?.ip_addresses || [];
  const networks = transition.networks?.length
    ? transition.networks
    : vuln?.networks || [];
  const routeSessionId =
    transition.route_session_id ??
    vuln?.route_session_id ??
    (typeof transition.trigger_action?.route_session_id === "number"
      ? transition.trigger_action.route_session_id
      : null);
  const actionTimestamp = transition.action_timestamp ?? vuln?.action_timestamp ?? null;
  return { hostId, assetId, hostLabel, ipAddresses, networks, routeSessionId, actionTimestamp };
}

function laneKeyForContext(ctx: ReturnType<typeof resolveStageContext>): string | null {
  if (ctx.hostId) return `host:${ctx.hostId}`;
  if (ctx.hostLabel) return `label:${ctx.hostLabel}`;
  if (ctx.networks.length) return `net:${ctx.networks[0]}`;
  return null;
}

export function buildTopology(
  data: AttackGraphResponse,
  objective: AttackGraphObjective,
  paths: AttackGraphPath[],
  onSelect: (selection: Selection, detail?: NodeDetailData) => void,
  options?: { includeOrphans?: boolean }
): { nodes: Node<GraphNodeData>[]; edges: Edge<CausalEdgeData>[]; orphanCount: number } {
  const nodes: Node<GraphNodeData>[] = [];
  const edges: Edge<CausalEdgeData>[] = [];
  const startX = 40;

  const requirements = data.objective_requirements.filter(
    (item) => item.objective_id === objective.id
  );
  const satisfiedCount = requirements.filter((item) => item.satisfied_by_capability_id).length;
  const pathTransitionIds = new Set<number>();
  let nextBlockY = 40;

  paths.forEach((path) => {
    const transitions = transitionSequence(path, data);
    if (!transitions.length) return;

    const pathBroken = path.status === "BROKEN";
    const transitionByCaseId = new Map<number, AttackGraphTransition>();
    const stageIndexByTransitionId = new Map<number, number>();
    transitions.forEach((t, idx) => {
      pathTransitionIds.add(t.id);
      transitionByCaseId.set(t.case_id, t);
      stageIndexByTransitionId.set(t.id, idx + 1);
    });

    const preconditionsByTransition = new Map(
      transitions.map((t) => [
        t.id,
        data.preconditions.filter((p) => p.transition_id === t.id),
      ])
    );

    // 1. 计算真实 DAG 拓扑列（显式前置优先；同路径无前置的有序后续阶段按推进序串联成利用链）
    const inPathParents = new Map<number, number[]>();
    const chainParentPairs = new Set<string>();
    const externalPreconds = new Map<
      number,
      Array<{ cap?: AttackGraphCapability; pre: (typeof data.preconditions)[number] }>
    >();

    transitions.forEach((t) => {
      const pres = preconditionsByTransition.get(t.id) || [];
      const parents: number[] = [];
      const ext: Array<{ cap?: AttackGraphCapability; pre: (typeof data.preconditions)[number] }> = [];
      pres.forEach((pre) => {
        const cap = pre.satisfied_by_capability_id
          ? data.capabilities.find((c) => c.id === pre.satisfied_by_capability_id)
          : undefined;
        const parentTransition = cap?.producer_case_id
          ? transitionByCaseId.get(cap.producer_case_id)
          : undefined;
        if (parentTransition && parentTransition.id !== t.id) {
          parents.push(parentTransition.id);
        } else {
          ext.push({ cap, pre });
        }
      });
      inPathParents.set(t.id, Array.from(new Set(parents)));
      externalPreconds.set(t.id, ext);
    });

    const explicitOutgoing = new Set<number>();
    inPathParents.forEach((pids) => {
      pids.forEach((pid) => explicitOutgoing.add(pid));
    });

    for (let idx = 1; idx < transitions.length; idx++) {
      const curr = transitions[idx];
      const prev = transitions[idx - 1];
      const currExplicitParents = inPathParents.get(curr.id) || [];
      const currExtPreconds = externalPreconds.get(curr.id) || [];
      if (!currExplicitParents.length && !currExtPreconds.length && !explicitOutgoing.has(prev.id)) {
        inPathParents.set(curr.id, [prev.id]);
        chainParentPairs.add(`${prev.id}->${curr.id}`);
      }
    }

    const stageColByTransition = new Map<number, number>();
    transitions.forEach((t) => stageColByTransition.set(t.id, 1));
    for (let iter = 0; iter < transitions.length; iter++) {
      let changed = false;
      transitions.forEach((t) => {
        const parents = inPathParents.get(t.id) || [];
        if (!parents.length) return;
        const nextCol = Math.max(...parents.map((pid) => (stageColByTransition.get(pid) ?? 1) + 1));
        if (nextCol > (stageColByTransition.get(t.id) ?? 1)) {
          stageColByTransition.set(t.id, nextCol);
          changed = true;
        }
      });
      if (!changed) break;
    }

    // 仅无任何入边（既无显式前置也无链式前驱）与外部前置的阶段连向入口节点
    const hasRootWithoutPreconds = transitions.some(
      (t) => !(inPathParents.get(t.id)?.length) && !(externalPreconds.get(t.id)?.length)
    );
    const hasExternalInputs = transitions.some(
      (t) => (externalPreconds.get(t.id)?.length ?? 0) > 0
    );

    const maxStageCol = Math.max(...stageColByTransition.values(), 1);
    const entryX = startX;
    const stageBaseX = startX + (hasRootWithoutPreconds || hasExternalInputs ? COL_GAP : 0);

    // 2. 按所属主机/网段划分水平泳道，非重叠列区间泳道沿横向排布构成紧凑利用链
    interface PlacedStage {
      transition: AttackGraphTransition;
      nodeId: string;
      stageIndex: number;
      col: number;
      x: number;
      y: number;
      laneKey: string | null;
      laneLabel: string;
      laneSub: string;
    }

    const stageCtxById = new Map(
      transitions.map((t) => {
        const vuln = data.vulnerabilities.find((v) => v.id === t.case_id);
        return [t.id, resolveStageContext(t, vuln)] as const;
      })
    );

    const hasAnyHostContext = transitions.some((t) => laneKeyForContext(stageCtxById.get(t.id)!) !== null);
    const laneOrder: string[] = [];
    const laneItems = new Map<string, AttackGraphTransition[]>();

    transitions.forEach((t) => {
      const ctx = stageCtxById.get(t.id)!;
      const key = hasAnyHostContext ? (laneKeyForContext(ctx) ?? "__unassigned__") : "__flat__";
      if (!laneItems.has(key)) {
        laneOrder.push(key);
        laneItems.set(key, []);
      }
      laneItems.get(key)!.push(t);
    });

    laneOrder.sort((a, b) => {
      const minA = Math.min(...(laneItems.get(a) || []).map((t) => stageColByTransition.get(t.id) ?? 1));
      const minB = Math.min(...(laneItems.get(b) || []).map((t) => stageColByTransition.get(t.id) ?? 1));
      return minA - minB;
    });

    const placedStages: PlacedStage[] = [];
    const laneNodesToPush: Node<GraphNodeData>[] = [];
    const stageNodesToPush: Node<GraphNodeData>[] = [];
    const nodeIdByTransition = new Map<number, string>();
    const nodeIdByCase = new Map<number, string>();

    interface TrackState {
      y: number;
      height: number;
      occupiedMaxCol: number;
    }
    const tracks: TrackState[] = [];
    const trackGap = hasAnyHostContext ? LANE_GAP_Y : 24;

    laneOrder.forEach((lKey, laneIdx) => {
      const items = laneItems.get(lKey) || [];
      const byCol = new Map<number, AttackGraphTransition[]>();
      items.forEach((t) => {
        const c = stageColByTransition.get(t.id) ?? 1;
        const arr = byCol.get(c) || [];
        arr.push(t);
        byCol.set(c, arr);
      });
      const maxRowsInLane = Math.max(1, ...Array.from(byCol.values(), (arr) => arr.length));
      const laneContentH = maxRowsInLane * STAGE_NODE_H + Math.max(0, maxRowsInLane - 1) * 24;
      const laneH = hasAnyHostContext ? laneContentH + LANE_PAD_TOP + LANE_PAD_BOTTOM : laneContentH;

      const minCol = Math.min(...byCol.keys());
      const maxCol = Math.max(...byCol.keys());
      const laneX = stageBaseX + (minCol - 1) * COL_GAP - LANE_PAD_X;
      const laneW = (maxCol - minCol) * COL_GAP + STAGE_NODE_W + LANE_PAD_X * 2;
      const laneId = `path-${path.id}-lane-${laneIdx}`;

      let track = tracks.find((tr) => minCol > tr.occupiedMaxCol);
      if (!track) {
        const lastTrack = tracks[tracks.length - 1];
        const trackY = lastTrack ? lastTrack.y + lastTrack.height + trackGap : nextBlockY;
        track = { y: trackY, height: laneH, occupiedMaxCol: maxCol };
        tracks.push(track);
      } else {
        track.occupiedMaxCol = Math.max(track.occupiedMaxCol, maxCol);
        track.height = Math.max(track.height, laneH);
      }
      const laneY = track.y;

      const repCtx = stageCtxById.get(items[0].id)!;
      const laneLabel =
        lKey === "__unassigned__"
          ? "未归属资产阶段"
          : repCtx.hostLabel || repCtx.networks[0] || "资产域";
      const laneSub = [
        repCtx.ipAddresses.slice(0, 2).join(" / "),
        repCtx.networks.slice(0, 2).join(" · "),
      ]
        .filter(Boolean)
        .join(" · ");

      if (hasAnyHostContext) {
        laneNodesToPush.push({
          id: laneId,
          type: "swimlaneGroup",
          zIndex: -1,
          position: { x: laneX, y: laneY },
          draggable: false,
          selectable: false,
          style: { width: laneW, height: laneH },
          data: {
            kind: "swimlane",
            eyebrow: "目标资产 / 网段域",
            title: laneLabel,
            laneSubtitle: laneSub || undefined,
            laneNodeCount: items.length,
            state: pathBroken ? "danger" : "active",
            onSelect,
          },
        });
      }

      byCol.forEach((colItems, col) => {
        colItems.forEach((t, rowIdx) => {
          const stageIndex = stageIndexByTransitionId.get(t.id) || 1;
          const nodeId = `path-${path.id}-transition-${t.id}`;
          nodeIdByTransition.set(t.id, nodeId);
          nodeIdByCase.set(t.case_id, nodeId);

          const absX = stageBaseX + (col - 1) * COL_GAP;
          const absY = (hasAnyHostContext ? laneY + LANE_PAD_TOP : laneY) + rowIdx * (STAGE_NODE_H + 24);

          placedStages.push({
            transition: t,
            nodeId,
            stageIndex,
            col,
            x: absX,
            y: absY,
            laneKey: hasAnyHostContext ? laneId : null,
            laneLabel,
            laneSub,
          });
        });
      });
    });

    const laneBlockEndY = tracks.length
      ? Math.max(...tracks.map((tr) => tr.y + tr.height))
      : nextBlockY + STAGE_NODE_H;
    const midY = nextBlockY + Math.max(40, (laneBlockEndY - nextBlockY - COMPACT_NODE_H) / 2);

    // 3. 构造唯一共享入口节点（仅在存在无前置条件阶段时创建）
    const entryNodeId = `path-${path.id}-entry`;
    if (hasRootWithoutPreconds) {
      nodes.push({
        id: entryNodeId,
        type: "entryNode",
        zIndex: 10,
        position: { x: entryX, y: midY - (hasExternalInputs ? 70 : 0) },
        data: {
          kind: "entry",
          eyebrow: "入口起点",
          title: "外部暴露资产 / 初始入口",
          meta: "INITIAL_STATE · 边界探测就绪",
          state: pathBroken ? "danger" : "active",
          detail: {
            kind: "entry",
            title: "外部暴露资产 / 初始入口",
            subtitle: "前置环境 · INITIAL_STATE",
            badge: {
              label: pathBroken ? "已失效" : "已具备",
              tone: pathBroken ? "danger" : "accent",
            },
            attributes: [{ label: "状态标识", value: "INITIAL_STATE", isCode: true }],
          },
          onSelect,
        },
      });
    }

    // 4. 外部前置能力节点（去重放置，不重叠）
    const externalNodesByKey = new Map<string, string>();
    let extRow = 0;
    transitions.forEach((t) => {
      const extList = externalPreconds.get(t.id) || [];
      const consumerCol = stageColByTransition.get(t.id) ?? 1;
      const consumerNodeId = nodeIdByTransition.get(t.id)!;
      extList.forEach(({ cap, pre }, idx) => {
        const dedupKey = cap ? `cap-${cap.id}` : `pre-${t.id}-${idx}`;
        let extNodeId = externalNodesByKey.get(dedupKey);
        if (!extNodeId) {
          extNodeId = `path-${path.id}-ext-${dedupKey}`;
          externalNodesByKey.set(dedupKey, extNodeId);
          const extX = Math.max(startX, stageBaseX + (consumerCol - 2) * COL_GAP);
          const extY = nextBlockY + (hasRootWithoutPreconds ? 140 : 0) + extRow * (COMPACT_NODE_H + 22);
          extRow += 1;
          const fallback = pre.description || pre.capability_type || "外部前置条件";
          const vuln = data.vulnerabilities.find((v) => v.id === t.case_id);
          const proven = vuln?.local_proof_state === "LOCALLY_PROVEN";

          nodes.push({
            id: extNodeId,
            type: "capabilityNode",
            zIndex: 10,
            position: { x: extX, y: extY },
            data: {
              kind: "capability",
              eyebrow: cap ? "外部前置能力" : "证据前置条件",
              title: capabilityTitle(cap, fallback),
              meta: cap?.capability_type || pre.capability_type || "ATTEMPT_EVIDENCE",
              state: pathBroken || cap?.status === "LOST" ? "danger" : proven ? "success" : "active",
              selection: cap ? { kind: "capability", id: cap.id } : undefined,
              detail: {
                kind: "capability",
                title: capabilityTitle(cap, fallback),
                subtitle: cap ? `外部能力 · ${cap.origin_type}` : "证据前置条件",
                badge: {
                  label: pathBroken || cap?.status === "LOST" ? "已失效" : "已具备",
                  tone: pathBroken || cap?.status === "LOST" ? "danger" : "accent",
                },
                evidenceId: cap?.evidence_id,
                attributes: [
                  {
                    label: "能力类型",
                    value: cap?.capability_type || pre.capability_type || "ATTEMPT_EVIDENCE",
                    isCode: true,
                  },
                  { label: "来源", value: cap?.origin_type || "外部观察" },
                ],
                scope: cap?.scope as Record<string, unknown>,
              },
              onSelect,
            },
          });
        }

        edges.push(
          causalEdge(`e-${extNodeId}-${consumerNodeId}-${idx}`, extNodeId, consumerNodeId, {
            label: cap?.capability_type || pre.capability_type,
            broken: pathBroken,
          })
        );
      });
    });

    // 5. 生成各阶段合并卡片（父泳道先于子节点入组）
    placedStages.forEach((ps) => {
      const t = ps.transition;
      const vuln = data.vulnerabilities.find((v) => v.id === t.case_id);
      const output = data.capabilities.find((c) => c.producer_case_id === t.case_id);
      const proven = vuln?.local_proof_state === "LOCALLY_PROVEN";
      const ctx = stageCtxById.get(t.id)!;
      const pres = preconditionsByTransition.get(t.id) || [];

      const preItems: StagePreconditionItem[] = pres.map((pre) => {
        const found = data.capabilities.find((c) => c.id === pre.satisfied_by_capability_id);
        const parentT = found?.producer_case_id
          ? transitionByCaseId.get(found.producer_case_id)
          : undefined;
        return {
          label: found?.label || found?.capability_type || pre.description || pre.capability_type,
          capabilityType: found?.capability_type || pre.capability_type,
          fromStageIndex: parentT ? stageIndexByTransitionId.get(parentT.id) : undefined,
          capabilityId: pre.satisfied_by_capability_id,
        };
      });

      const outTitle = capabilityTitle(output, t.direct_effect || t.output_capability_type);
      const detail: NodeDetailData = {
        kind: "stage",
        title: vuln?.title || `STAGE ${ps.stageIndex} 漏洞利用突破`,
        subtitle: `Stage ${ps.stageIndex} · Case #${t.case_id} · ${vuln?.severity || "HIGH"}`,
        badge: {
          label: pathBroken ? "路径失效" : proven ? "已证明成立" : "待验证",
          tone: pathBroken ? "danger" : proven ? "success" : "idle",
        },
        caseId: t.case_id,
        evidenceId: output?.evidence_id,
        brokenReason: pathBroken ? path.broken_reason || "该攻击路径已失效" : null,
        assetId: ctx.assetId,
        hostId: ctx.hostId,
        hostLabel: ctx.hostLabel,
        ipAddresses: ctx.ipAddresses,
        networks: ctx.networks,
        routeSessionId: ctx.routeSessionId,
        actionTimestamp: ctx.actionTimestamp,
        outputCapability: outTitle,
        outputCapabilityType: output?.capability_type || t.output_capability_type,
        preconditions: preItems,
        attributes: [
          { label: "违反安全约束", value: t.violated_invariant || "—" },
          { label: "直接攻击效果", value: t.direct_effect || "—" },
          {
            label: "产出能力类型",
            value: output?.capability_type || t.output_capability_type,
            isCode: true,
          },
        ],
        payload: t.trigger_action as Record<string, unknown>,
      };

      const parentNode = ps.laneKey ? laneNodesToPush.find((l) => l.id === ps.laneKey) : undefined;
      const position = parentNode
        ? { x: ps.x - parentNode.position.x, y: ps.y - parentNode.position.y }
        : { x: ps.x, y: ps.y };

      stageNodesToPush.push({
        id: ps.nodeId,
        type: "stageNode",
        zIndex: 10,
        position,
        ...(parentNode ? { parentNode: parentNode.id, extent: "parent" as const } : {}),
        data: {
          kind: "stage",
          stepIndex: ps.stageIndex,
          caseId: t.case_id,
          eyebrow: `STAGE ${ps.stageIndex}`,
          title: vuln?.title || `阶段 ${ps.stageIndex} 漏洞突破`,
          severity: vuln?.severity || "MEDIUM",
          tag: pathBroken ? "已失效" : proven ? "已证明" : "验证中",
          meta: t.direct_effect || outTitle,
          outputCapabilityType: output?.capability_type || t.output_capability_type,
          outputCapability: outTitle,
          hostId: ctx.hostId,
          assetId: ctx.assetId,
          hostLabel: ctx.hostLabel,
          networks: ctx.networks,
          routeSessionId: ctx.routeSessionId,
          preconditionCount: preItems.length,
          state: pathBroken ? "danger" : proven ? "success" : "idle",
          selection: { kind: "transition", id: t.id },
          detail,
          onSelect,
        },
      });

      // 连接入口或路径内上游阶段
      const parents = inPathParents.get(t.id) || [];
      const extPreList = externalPreconds.get(t.id) || [];
      if (!parents.length && !extPreList.length && hasRootWithoutPreconds) {
        edges.push(
          causalEdge(`e-${entryNodeId}-${ps.nodeId}`, entryNodeId, ps.nodeId, {
            label: ctx.routeSessionId ? `经隧道 #${ctx.routeSessionId}` : "入口探测",
            routeSessionId: ctx.routeSessionId,
            broken: pathBroken,
          })
        );
      } else {
        parents.forEach((parentTransitionId) => {
          const sourceNodeId = nodeIdByTransition.get(parentTransitionId);
          if (!sourceNodeId) return;
          const parentT = transitions.find((item) => item.id === parentTransitionId);
          const isChainStep = chainParentPairs.has(`${parentTransitionId}->${t.id}`);
          const edgeTitle = isChainStep
            ? ctx.routeSessionId
              ? `经隧道 #${ctx.routeSessionId}`
              : `推进 Stage ${ps.stageIndex}`
            : parentT?.output_capability_type || "能力传递";
          edges.push(
            causalEdge(`e-${sourceNodeId}-${ps.nodeId}`, sourceNodeId, ps.nodeId, {
              label: edgeTitle,
              routeSessionId: ctx.routeSessionId,
              broken: pathBroken,
              highlighted: !pathBroken,
            })
          );
        });
      }
    });

    // ReactFlow v11 要求父节点必须在子节点之前
    nodes.push(...laneNodesToPush, ...stageNodesToPush);

    // 6. 终局能力闭环节点（当终局需求由独立观测能力如凭据复用闭合时）与终局目标节点
    const terminalObservationCaps: AttackGraphCapability[] = [];
    const boundTerminalNodeIds = new Set<string>();
    requirements.forEach((req) => {
      if (!req.satisfied_by_capability_id) return;
      const cap = data.capabilities.find((c) => c.id === req.satisfied_by_capability_id);
      if (!cap) return;
      if (cap.producer_case_id && nodeIdByCase.has(cap.producer_case_id)) {
        boundTerminalNodeIds.add(nodeIdByCase.get(cap.producer_case_id)!);
      } else if (!terminalObservationCaps.some((c) => c.id === cap.id)) {
        terminalObservationCaps.push(cap);
      }
    });

    if (!boundTerminalNodeIds.size) {
      const hasOutgoingInPath = new Set<number>();
      transitions.forEach((t) => {
        (inPathParents.get(t.id) || []).forEach((pid) => hasOutgoingInPath.add(pid));
      });
      transitions.forEach((t) => {
        if (!hasOutgoingInPath.has(t.id)) {
          const nid = nodeIdByTransition.get(t.id);
          if (nid) boundTerminalNodeIds.add(nid);
        }
      });
    }

    const objectiveId = `objective-${objective.id}-path-${path.id}`;
    const hasTermCapNodes = terminalObservationCaps.length > 0;
    const objectiveColOffset = hasTermCapNodes ? maxStageCol + 1 : maxStageCol;
    const objectiveX = stageBaseX + objectiveColOffset * COL_GAP;

    if (hasTermCapNodes) {
      const termCapX = stageBaseX + maxStageCol * COL_GAP;
      terminalObservationCaps.forEach((cap, capIdx) => {
        const capNodeId = `path-${path.id}-term-cap-${cap.id}`;
        const capY =
          terminalObservationCaps.length === 1
            ? midY
            : nextBlockY + capIdx * (COMPACT_NODE_H + 24);
        nodes.push({
          id: capNodeId,
          type: "capabilityNode",
          zIndex: 10,
          position: { x: termCapX, y: capY },
          data: {
            kind: "capability",
            eyebrow: "终局能力闭环",
            title: capabilityTitle(cap, cap.capability_type),
            meta: cap.capability_type,
            state: pathBroken ? "danger" : "success",
            selection: { kind: "capability", id: cap.id },
            detail: {
              kind: "capability",
              title: capabilityTitle(cap, cap.capability_type),
              subtitle: `终局能力 #${cap.id} · ${cap.origin_type}`,
              badge: {
                label: pathBroken ? "已失效" : "已取得",
                tone: pathBroken ? "danger" : "success",
              },
              evidenceId: cap.evidence_id,
              attributes: [
                { label: "能力类型", value: cap.capability_type, isCode: true },
                { label: "来源", value: cap.origin_type },
              ],
              scope: cap.scope as Record<string, unknown>,
            },
            onSelect,
          },
        });
        Array.from(boundTerminalNodeIds).forEach((srcId) => {
          edges.push(
            causalEdge(`e-${srcId}-${capNodeId}`, srcId, capNodeId, {
              label: "能力衔接",
              broken: pathBroken,
              highlighted: !pathBroken,
            })
          );
        });
        edges.push(
          causalEdge(`e-${capNodeId}-${objectiveId}`, capNodeId, objectiveId, {
            label: objective.status === "ACHIEVED" ? "达成目标" : "目标前置",
            broken: pathBroken,
            highlighted: objective.status === "ACHIEVED" && !pathBroken,
          })
        );
      });
    } else {
      Array.from(boundTerminalNodeIds).forEach((srcId) => {
        edges.push(
          causalEdge(`e-${srcId}-${objectiveId}`, srcId, objectiveId, {
            label: objective.status === "ACHIEVED" ? "达成目标" : "目标前置",
            broken: pathBroken,
            highlighted: objective.status === "ACHIEVED" && !pathBroken,
          })
        );
      });
    }

    nodes.push({
      id: objectiveId,
      type: "objectiveNode",
      zIndex: 10,
      position: { x: objectiveX, y: midY },
      data: {
        kind: "objective",
        eyebrow: `终局目标 · ${pathBroken ? "路径失效" : STATUS_META[objective.status]?.label || objective.status}`,
        title: objective.title,
        tag: objective.status === "ACHIEVED" ? "已达成" : objective.status,
        meta: pathBroken
          ? path.broken_reason || "该攻击路径已失效"
          : objective.terminal_evidence_id
            ? `终局 Evidence #${objective.terminal_evidence_id}`
            : "等待终局动作证据",
        state: pathBroken ? "danger" : STATUS_META[objective.status]?.state || "active",
        selection: { kind: "objective", id: objective.id },
        detail: {
          kind: "objective",
          title: objective.title,
          subtitle: `终局目标 · 状态: ${STATUS_META[objective.status]?.label || objective.status}`,
          badge: {
            label: pathBroken ? "路径失效" : STATUS_META[objective.status]?.label || objective.status,
            tone: pathBroken ? "danger" : STATUS_META[objective.status]?.state || "accent",
          },
          evidenceId: objective.terminal_evidence_id,
          brokenReason: pathBroken ? path.broken_reason : null,
          attributes: [
            { label: "达成判定", value: `${satisfiedCount} / ${requirements.length} 前置能力已闭合` },
            ...(objective.achieved_at ? [{ label: "达成时间", value: objective.achieved_at }] : []),
          ],
        },
        onSelect,
      },
    });

    nextBlockY = Math.max(laneBlockEndY + 30, nextBlockY + extRow * (COMPACT_NODE_H + 22) + 40);
  });

  if (!paths.length) {
    requirements.forEach((requirement, index) => {
      const capability = data.capabilities.find(
        (item) => item.id === requirement.satisfied_by_capability_id
      );
      const capabilityId = `requirement-${requirement.id}`;
      nodes.push({
        id: capabilityId,
        type: "capabilityNode",
        zIndex: 10,
        position: { x: 40, y: index * 136 + 40 },
        data: {
          kind: "capability",
          eyebrow: requirement.satisfied_by_capability_id ? "条件已满足" : "等待能力",
          title: capabilityTitle(
            capability,
            requirement.description || requirement.capability_type
          ),
          meta: requirement.capability_type,
          state: capability ? "success" : "idle",
          selection: capability ? { kind: "capability", id: capability.id } : undefined,
          detail: {
            kind: "capability",
            title: capabilityTitle(
              capability,
              requirement.description || requirement.capability_type
            ),
            subtitle: capability ? `能力 #${capability.id}` : "目标需求条件",
            attributes: [
              { label: "要求能力类型", value: requirement.capability_type, isCode: true },
              { label: "说明", value: requirement.description || "—" },
            ],
          },
          onSelect,
        },
      });
      edges.push(
        causalEdge(`e-${capabilityId}-objective`, capabilityId, `objective-${objective.id}`, {
          label: requirement.capability_type,
          dashed: !capability,
        })
      );
    });
    nodes.push({
      id: `objective-${objective.id}`,
      type: "objectiveNode",
      zIndex: 10,
      position: { x: 400, y: Math.max(40, (requirements.length - 1) * 68) },
      data: {
        kind: "objective",
        eyebrow: `终局目标 · ${STATUS_META[objective.status]?.label || objective.status}`,
        title: objective.title,
        meta: "尚未形成漏洞转换路径",
        state: STATUS_META[objective.status]?.state || "active",
        selection: { kind: "objective", id: objective.id },
        detail: {
          kind: "objective",
          title: objective.title,
          subtitle: STATUS_META[objective.status]?.label || objective.status,
          attributes: [{ label: "达成判定", value: `${satisfiedCount} / ${requirements.length}` }],
        },
        onSelect,
      },
    });
    nextBlockY = Math.max(220, requirements.length * 140 + 40);
  }

  // 7. 旁路观察（非当前主目标路径上的独立漏洞突破，默认可折叠且采用 3 列网格防重叠）
  const orphanTransitions = data.transitions.filter((t) => !pathTransitionIds.has(t.id));
  const includeOrphans = options?.includeOrphans !== false;
  if (includeOrphans) {
    const orphanCols = 3;
    orphanTransitions.forEach((transition, index) => {
      const vulnerability = data.vulnerabilities.find((item) => item.id === transition.case_id);
      const proven = vulnerability?.local_proof_state === "LOCALLY_PROVEN";
      const ctx = resolveStageContext(transition, vulnerability);
      const colIdx = index % orphanCols;
      const rowIdx = Math.floor(index / orphanCols);
      const x = startX + colIdx * (STAGE_NODE_W + 32);
      const y = nextBlockY + 24 + rowIdx * (STAGE_NODE_H + 28);
      const transitionId = `task-transition-${transition.id}`;
      const detail: NodeDetailData = {
        kind: "stage",
        title: vulnerability?.title || `漏洞 #${transition.case_id}`,
        subtitle: `旁路观察 · Case #${transition.case_id} · ${vulnerability?.severity || "—"}`,
        badge: {
          label: proven ? "局部证明成立" : "等待验证",
          tone: proven ? "success" : "idle",
        },
        caseId: transition.case_id,
        assetId: ctx.assetId,
        hostId: ctx.hostId,
        hostLabel: ctx.hostLabel,
        ipAddresses: ctx.ipAddresses,
        networks: ctx.networks,
        routeSessionId: ctx.routeSessionId,
        actionTimestamp: ctx.actionTimestamp,
        outputCapability: transition.direct_effect || transition.output_capability_type,
        outputCapabilityType: transition.output_capability_type,
        attributes: [
          { label: "违反安全约束", value: transition.violated_invariant || "—" },
          { label: "直接攻击效果", value: transition.direct_effect || "—" },
          { label: "产出能力类型", value: transition.output_capability_type, isCode: true },
        ],
        payload: transition.trigger_action as Record<string, unknown>,
      };

      nodes.push({
        id: transitionId,
        type: "stageNode",
        zIndex: 10,
        position: { x, y },
        data: {
          kind: "stage",
          caseId: transition.case_id,
          eyebrow: `旁路观察 · ${vulnerability?.severity || "—"}`,
          title: vulnerability?.title || `漏洞 #${transition.case_id}`,
          severity: vulnerability?.severity,
          tag: proven ? "已证明" : "待验证",
          meta: proven ? "已证明（非当前目标主路径）" : "待验证（未纳入目标路径）",
          outputCapabilityType: transition.output_capability_type,
          outputCapability: transition.direct_effect || transition.output_capability_type,
          hostId: ctx.hostId,
          assetId: ctx.assetId,
          hostLabel: ctx.hostLabel,
          networks: ctx.networks,
          routeSessionId: ctx.routeSessionId,
          state: proven ? "success" : "idle",
          selection: { kind: "transition", id: transition.id },
          detail,
          onSelect,
        },
      });
    });
  }

  return { nodes, edges, orphanCount: orphanTransitions.length };
}

// 抽取结构化推进阶段列表（用于复盘故事线与步骤索引）
export function extractChainStages(
  data: AttackGraphResponse,
  activeObjective: AttackGraphObjective | undefined,
  activePaths: AttackGraphPath[]
): {
  entrypointTitle: string;
  stages: ChainStage[];
  isComplete: boolean;
} {
  if (!activeObjective || !activePaths.length) {
    return {
      entrypointTitle: "初始环境 / 外部入口",
      stages: [],
      isComplete: activeObjective?.status === "ACHIEVED",
    };
  }

  const primaryPath = activePaths.find((p) => p.status !== "BROKEN") || activePaths[0];
  const transitions = transitionSequence(primaryPath, data);
  const pathBroken = primaryPath.status === "BROKEN";

  const stageByCaseId = new Map<number, number>();
  transitions.forEach((t, idx) => stageByCaseId.set(t.case_id, idx + 1));

  const stages: ChainStage[] = transitions.map((transition, index) => {
    const vuln = data.vulnerabilities.find((v) => v.id === transition.case_id);
    const cap = data.capabilities.find((c) => c.producer_case_id === transition.case_id);
    const proven = vuln?.local_proof_state === "LOCALLY_PROVEN";
    const ctx = resolveStageContext(transition, vuln);

    const preconditionItems: StagePreconditionItem[] = data.preconditions
      .filter((p) => p.transition_id === transition.id)
      .map((p) => {
        const found = data.capabilities.find((c) => c.id === p.satisfied_by_capability_id);
        return {
          label: found?.label || found?.capability_type || p.description || p.capability_type,
          capabilityType: found?.capability_type || p.capability_type,
          fromStageIndex: found?.producer_case_id ? stageByCaseId.get(found.producer_case_id) : undefined,
          capabilityId: p.satisfied_by_capability_id,
        };
      });

    let title = vuln?.title || `阶段 ${index + 1} 漏洞突破`;
    if (/^[A-Z_]+ on \d+$/.test(title.trim())) {
      const classId = title.trim().split(" on ")[0];
      const classMap: Record<string, string> = {
        CONFIG_LEAK: "应用敏感配置与凭据泄露",
        RCE: "远程命令注入执行",
        OS_COMMAND_EXECUTION: "操作系统命令注入",
        PRIVILEGE_ESCALATION: "本地垂直提权突破",
      };
      title = classMap[classId] || title;
    }

    let outputCapability =
      cap?.label || cap?.capability_type || transition.output_capability_type;
    if (outputCapability.includes("证明有效") && transition.direct_effect) {
      outputCapability = transition.direct_effect;
    }

    return {
      stepIndex: index + 1,
      id: `stage-${transition.id}`,
      transitionId: transition.id,
      caseId: transition.case_id,
      title,
      severity: vuln?.severity || "MEDIUM",
      proven: Boolean(proven),
      proofState: vuln?.local_proof_state || "PENDING_REVIEW",
      outputCapability,
      outputCapabilityType: transition.output_capability_type,
      violatedInvariant: transition.violated_invariant,
      directEffect: transition.direct_effect,
      triggerAction: transition.trigger_action as Record<string, unknown>,
      preconditions: preconditionItems.map((item) => item.label),
      preconditionItems,
      status: pathBroken ? "BROKEN" : proven ? "COMPLETED" : "PENDING",
      brokenReason: pathBroken ? primaryPath.broken_reason : undefined,
      assetId: ctx.assetId,
      hostId: ctx.hostId,
      hostLabel: ctx.hostLabel,
      ipAddresses: ctx.ipAddresses,
      networks: ctx.networks,
      routeSessionId: ctx.routeSessionId,
      actionTimestamp: ctx.actionTimestamp,
    };
  });

  return {
    entrypointTitle: "外部暴露资产 / 初始入口",
    stages,
    isComplete: activeObjective.status === "ACHIEVED",
  };
}
