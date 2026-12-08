import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AssetOverviewCards } from "./AssetOverviewCards";
import type { Project } from "../api/types";

describe("AssetOverviewCards", () => {
  const mockProject: Project = {
    id: 101,
    name: "knossos-跨网段渗透-094856 [CLI scope]",
    status: "ACTIVE",
    profile: {},
    asset_count: 20,
    task_count: 1,
    candidate_count: 0,
    verified_count: 0,
  };

  it("展示紧凑指标并保留完整项目名称供悬停查看", () => {
    render(<AssetOverviewCards selectedProject={mockProject} total={20} exposedServices={30} findings={107} />);
    expect(screen.getByText("当前项目")).toBeInTheDocument();
    expect(screen.getByTitle(mockProject.name)).toHaveTextContent(mockProject.name);
    expect(screen.getByText("地址 / 目标记录")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();
    expect(screen.getByText("本页服务数")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
    expect(screen.getByText("本页关联发现")).toBeInTheDocument();
    expect(screen.getByText("107")).toBeInTheDocument();
  });

  it("全部项目和零发现时仍只显示项目范围与实际计数", () => {
    render(<AssetOverviewCards total={50} exposedServices={12} findings={0} />);
    expect(screen.getByText("全部项目")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText("当前资产集无未决高危发现")).not.toBeInTheDocument();
  });
});
