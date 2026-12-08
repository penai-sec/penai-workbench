export interface User {
  account_version?: string;
  company_model_access?: boolean;
  workbench_capabilities?: string[];
  workbench_limits?: Record<string, number | null>;
  management_project_ids?: number[];
  management_user_ids?: number[];

  id: number;
  username: string;
  role: string;
  is_active: boolean;
  must_change_password: boolean;
  is_default_admin?: boolean;
  has_model_config?: boolean;
  created_by_id?: number | null;
  created_at?: string;
  last_login_at?: string;
}

// 用户模型库里的一条模型（多模型增删改查）
export interface UserModel {
  id: number;
  label?: string | null;
  provider: string;
  model: string;
  base_url?: string | null;
  max_context?: number | null;
  is_active: boolean;
  api_key?: string | null;
}

export interface CatalogModel {
  id: string;
  label?: string;
}

export interface CatalogProvider {
  label: string;
  models: CatalogModel[];
  model_freeform: boolean;
  base_url_editable: boolean;
  base_url_required: boolean;
  default_base_url: string;
  default_max_context: number;
}

export interface ModelCatalog {
  providers: Record<string, CatalogProvider>;
}
