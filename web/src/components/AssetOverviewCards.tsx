import type { Project } from "../api/types";
import { MetricStrip } from "../ui";

interface AssetOverviewCardsProps {
  selectedProject?: Project;
  total: number;
  exposedServices: number;
  findings: number;
  className?: string;
}

export function AssetOverviewCards({
  selectedProject,
  total,
  exposedServices,
  findings,
  className,
}: AssetOverviewCardsProps) {
  const projectName = selectedProject?.name ?? "全部项目";
  return <MetricStrip
    className={className}
    items={[
      {
        label: "当前项目",
        value: <span className="block truncate text-sm leading-[27.5px]" title={projectName}>{projectName}</span>,
      },
      { label: "地址 / 目标记录", value: total },
      { label: "本页服务数", value: exposedServices, tone: "accent" },
      { label: "本页关联发现", value: findings, tone: findings > 0 ? "warn" : "default" },
    ]}
  />;
}
