import api from "./client";
import type { Asset, AssetChangeRec } from "./types";

export interface ProjectAssetPage {
  items: Asset[]; total: number; page: number; page_size: number;
  summary: { total: number; by_type: Record<string, number>; by_status: Record<string, number> };
}
export const getProjectAssets = async (projectId: number, params: { q?: string; asset_type?: string; status?: string; page?: number; page_size?: number } = {}, signal?: AbortSignal) =>
  (await api.get<ProjectAssetPage>(`/api/copilot/projects/${projectId}/assets`, { params, signal })).data;

export interface ProjectAssetChangePage {
  items: AssetChangeRec[]; total: number; page: number; page_size: number;
}
export const getProjectAssetChanges = async (projectId: number, assetId: number, page = 1, signal?: AbortSignal) =>
  (await api.get<ProjectAssetChangePage>(`/api/copilot/projects/${projectId}/assets/${assetId}/changes`, { params: { page, page_size: 10 }, signal })).data;
