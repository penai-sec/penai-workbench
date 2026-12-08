import React from "react";
import { Cable } from "lucide-react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  Position,
  getSmoothStepPath,
  type EdgeProps,
} from "reactflow";
import { cn } from "../../ui/cn";
import { NODE_W, type LayoutEdge } from "./layout";

interface Point {
  x: number;
  y: number;
}

/** 将正交折点序列转为圆角 SVG 路径，避让节点卡片与平行边。 */
function buildRoundedPolylinePath(points: Point[], radius = 10): string {
  if (points.length < 2) return "";
  const cleaned: Point[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    const cur = points[i];
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0.5) {
      cleaned.push(cur);
    }
  }
  if (cleaned.length < 2) return "";
  if (cleaned.length === 2) {
    return `M ${cleaned[0].x} ${cleaned[0].y} L ${cleaned[1].x} ${cleaned[1].y}`;
  }

  let d = `M ${cleaned[0].x} ${cleaned[0].y}`;
  for (let i = 1; i < cleaned.length - 1; i++) {
    const p0 = cleaned[i - 1];
    const p1 = cleaned[i];
    const p2 = cleaned[i + 1];
    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 1) {
      d += ` L ${p1.x} ${p1.y}`;
      continue;
    }
    const startX = p1.x - (v1x / len1) * r;
    const startY = p1.y - (v1y / len1) * r;
    const endX = p1.x + (v2x / len2) * r;
    const endY = p1.y + (v2y / len2) * r;
    d += ` L ${startX} ${startY} Q ${p1.x} ${p1.y} ${endX} ${endY}`;
  }
  const last = cleaned[cleaned.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function computeEdgeGeometry(params: {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  sourcePosition: Position;
  targetPosition: Position;
  layoutEdge?: LayoutEdge;
}): { path: string; labelX: number; labelY: number } {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, layoutEdge } = params;

  if (!layoutEdge) {
    const [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
      sourcePosition,
      targetPosition,
      borderRadius: 12,
    });
    return { path: edgePath, labelX, labelY };
  }

  const {
    routeBypass,
    isSameColumnVertical,
    sameColumnDirection,
    parallelIndex,
    parallelCount,
    source,
    target,
  } = layoutEdge;

  const slot = parallelCount > 1 ? parallelIndex - (parallelCount - 1) / 2 : 0;

  if (routeBypass) {
    const outStub = 20 + (routeBypass.laneIndex % 4) * 10;
    if (routeBypass.axis === "horizontal") {
      const srcOutX = sourceX + (sourcePosition === Position.Left ? -outStub : outStub);
      const tgtInX = targetX + (targetPosition === Position.Right ? outStub : -outStub);
      const path = buildRoundedPolylinePath([
        { x: sourceX, y: sourceY },
        { x: srcOutX, y: sourceY },
        { x: srcOutX, y: routeBypass.laneCoord },
        { x: tgtInX, y: routeBypass.laneCoord },
        { x: tgtInX, y: targetY },
        { x: targetX, y: targetY },
      ]);
      return {
        path,
        labelX: (srcOutX + tgtInX) / 2 + routeBypass.labelShift,
        labelY: routeBypass.laneCoord,
      };
    }

    const srcOutY = sourceY + (sourcePosition === Position.Top ? -outStub : outStub);
    const tgtInY = targetY + (targetPosition === Position.Bottom ? outStub : -outStub);
    const path = buildRoundedPolylinePath([
      { x: sourceX, y: sourceY },
      { x: sourceX, y: srcOutY },
      { x: routeBypass.laneCoord, y: srcOutY },
      { x: routeBypass.laneCoord, y: tgtInY },
      { x: targetX, y: tgtInY },
      { x: targetX, y: targetY },
    ]);
    return {
      path,
      labelX: routeBypass.laneCoord,
      labelY: (srcOutY + tgtInY) / 2 + routeBypass.labelShift,
    };
  }

  if (isSameColumnVertical) {
    if (sourcePosition === Position.Right || sourcePosition === Position.Left) {
      const rightLaneX = Math.max(sourceX, targetX + NODE_W) + 22 + parallelIndex * 14;
      const leftLaneX = Math.min(targetX, sourceX - NODE_W) - 22 - parallelIndex * 14;
      const entryGapY =
        sameColumnDirection === "up"
          ? targetY + target.height / 2 + 28
          : targetY - target.height / 2 - 28;
      const corridorY = entryGapY + slot * 14;
      const path = buildRoundedPolylinePath([
        { x: sourceX, y: sourceY },
        { x: rightLaneX, y: sourceY },
        { x: rightLaneX, y: corridorY },
        { x: leftLaneX, y: corridorY },
        { x: leftLaneX, y: targetY },
        { x: targetX, y: targetY },
      ]);
      return {
        path,
        labelX: (leftLaneX + rightLaneX) / 2 + slot * 116,
        labelY: corridorY,
      };
    }

    const bottomLaneY = Math.max(sourceY, targetY + target.height) + 22 + parallelIndex * 14;
    const topLaneY = Math.min(targetY, sourceY - source.height) - 22 - parallelIndex * 14;
    const corridorX =
      (sameColumnDirection === "up" ? targetX + NODE_W / 2 + 22 : targetX - NODE_W / 2 - 22) +
      slot * 18;
    const path = buildRoundedPolylinePath([
      { x: sourceX, y: sourceY },
      { x: sourceX, y: bottomLaneY },
      { x: corridorX, y: bottomLaneY },
      { x: corridorX, y: topLaneY },
      { x: targetX, y: topLaneY },
      { x: targetX, y: targetY },
    ]);
    return {
      path,
      labelX: corridorX,
      labelY: (topLaneY + bottomLaneY) / 2 + slot * 28,
    };
  }

  if (parallelCount > 1) {
    const midX = (sourceX + targetX) / 2;
    const midY = (sourceY + targetY) / 2;
    const isHorizontal = sourcePosition === Position.Right || sourcePosition === Position.Left;
    const ctrlX = isHorizontal ? midX : midX + slot * 96;
    const ctrlY = isHorizontal ? midY + slot * 64 : midY;
    const path = `M ${sourceX} ${sourceY} Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`;
    const labelX = 0.25 * sourceX + 0.5 * ctrlX + 0.25 * targetX;
    const labelY = 0.25 * sourceY + 0.5 * ctrlY + 0.25 * targetY;
    return { path, labelX, labelY };
  }

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 12,
  });
  return { path: edgePath, labelX, labelY };
}

export interface AssetFlowEdgeData {
  layoutEdge: LayoutEdge;
  isSelected: boolean;
  isDimmed: boolean;
  highlightShortest: boolean;
  highlightedTunnelId?: number | null;
  isTunnelHighlighted?: boolean;
  hideNormalLabel?: boolean;
  onSelectEdge: (edgeId: LayoutEdge["edge"]["id"]) => void;
}

export const AssetFlowEdge = React.memo(function AssetFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<AssetFlowEdgeData>) {
  const { path: edgePath, labelX, labelY } = computeEdgeGeometry({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    layoutEdge: data?.layoutEdge,
  });

  if (!data) {
    return <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} />;
  }

  const {
    layoutEdge,
    isSelected,
    isDimmed,
    highlightShortest,
    highlightedTunnelId,
    isTunnelHighlighted,
    hideNormalLabel,
    onSelectEdge,
  } = data;

  const { meta, label, tunnelInfo, tunnelStyle, isPivot, isHistorical, isInferred, isOnShortestPath } =
    layoutEdge;

  const isHistoricalTunnel = isHistorical && tunnelInfo.isTunnel && Boolean(tunnelStyle);

  const matchesTunnelHighlight =
    Boolean(isTunnelHighlighted) ||
    (highlightedTunnelId != null && tunnelInfo.sessionId === highlightedTunnelId);

  const strokeColor =
    highlightShortest && isOnShortestPath
      ? "#10b981"
      : isInferred
        ? "#94a3b8"
        : isHistoricalTunnel
          ? tunnelStyle!.stroke
          : isHistorical
            ? "#64748b"
            : tunnelStyle?.stroke ?? (isPivot ? "#0d9488" : meta.badgeColor);

  const strokeWidth =
    matchesTunnelHighlight || isSelected || (highlightShortest && isOnShortestPath)
      ? 3.2
      : isPivot || isHistoricalTunnel
        ? 2.4
        : 1.8;

  const dashArray = isInferred ? "2 4" : isHistorical ? "6 4" : undefined;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={20}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray: dashArray,
          opacity: isDimmed ? 0.18 : 0.92,
        }}
      />

      {!isDimmed &&
        (!hideNormalLabel ||
          isSelected ||
          matchesTunnelHighlight ||
          isPivot ||
          (highlightShortest && isOnShortestPath)) && (
        <EdgeLabelRenderer>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectEdge(layoutEdge.edge.id);
            }}
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
              zIndex: isSelected || matchesTunnelHighlight ? 30 : 20,
              borderColor: strokeColor,
              color: strokeColor,
            }}
            className={cn(
              "nodrag nopan inline-flex cursor-pointer items-center gap-1 rounded-full border bg-surface/95 px-2 py-0.5 text-[10.5px] font-semibold shadow-xs transition-transform hover:scale-105",
              isSelected && "ring-2 ring-accent/40",
              matchesTunnelHighlight && "ring-2 ring-sky-500/40",
            )}
            title={meta.explanation}
          >
            {(isPivot || isHistoricalTunnel) && <Cable className="size-3 shrink-0" />}
            <span>{label}</span>
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
