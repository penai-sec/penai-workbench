import {
  Folder,
  Server,
  ShieldCheck,
  Sparkles,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import type { User } from "../api/types";
import { APP_ROUTES } from "../product";

export interface WorkbenchNavItem {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  count?: number;
  active: boolean;
}

export interface WorkbenchNavGroup {
  id: "operations" | "capabilities";
  label: string;
  items: WorkbenchNavItem[];
}

export function buildWorkbenchNavGroups({
  pathname,
  projectRequests,
  operationApprovals,
}: {
  canAdminister?: boolean;
  pathname: string;
  search?: string;
  projectRequests: number;
  operationApprovals: number;
}): WorkbenchNavGroup[] {
  return [
    {
      id: "operations",
      label: "安全作业",
      items: [
        {
          id: "projects",
          label: "项目",
          to: APP_ROUTES.projects,
          icon: Folder,
          count: projectRequests,
          active:
            pathname === APP_ROUTES.projects || pathname.startsWith(`${APP_ROUTES.projects}/`),
        },
        {
          id: "results",
          label: "成果",
          to: "/workbench/results",
          icon: Sparkles,
          active: pathname === "/workbench/results",
        },
        {
          id: "approvals",
          label: "操作审批",
          to: APP_ROUTES.approvals,
          icon: ShieldCheck,
          count: operationApprovals,
          active: pathname === APP_ROUTES.approvals,
        },
      ],
    },
    {
      id: "capabilities",
      label: "能力扩展",
      items: [
        {
          id: "skills",
          label: "Skill 库",
          to: APP_ROUTES.workbenchSkills,
          icon: Wand2,
          active: pathname === APP_ROUTES.workbenchSkills || pathname === "/skills",
        },
        {
          id: "mcp",
          label: "MCP 服务",
          to: APP_ROUTES.workbenchMcp,
          icon: Server,
          active: pathname === APP_ROUTES.workbenchMcp || pathname === "/mcp",
        },
      ],
    },
  ];
}

export function getUserRoleLabel(
  user?: Pick<User, "role" | "is_default_admin"> | null,
): string {
  if (user?.is_default_admin || user?.role === "admin") return "平台管理员";
  if (user?.role === "manager") return "项目管理员";
  return "普通成员";
}

export function formatAccountSubtitle(
  user?: Pick<User, "role" | "is_default_admin"> | null,
): string {
  return getUserRoleLabel(user);
}
