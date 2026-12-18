export type TenantSummary = {
  id: number;
  name: string;
  slug: string;
  status: "active" | "suspended";
  roles: string[];
};

export type Me = {
  user: { id: number; name: string; email: string; is_super_admin: boolean };
  tenants: TenantSummary[];
};

export type TenantContextData = {
  tenant: { id: number; name: string; slug: string; status: string; timezone: string; currency: string };
  modules: { slug: string; name: string; icon: string | null }[];
  permissions: string[];
  roles: string[];
};

export type RoleRef = { id: number; name: string; slug: string };

export type Member = {
  id: number;
  status: "active" | "inactive";
  joined_at: string | null;
  user: { id: number; name: string; email: string; last_login_at: string | null };
  roles: RoleRef[];
};

export type Role = RoleRef & {
  is_system: boolean;
  is_owner: boolean;
  members_count?: number;
  permissions?: string[];
};

export type PermissionGroup = {
  slug: string;
  name: string;
  permissions: { slug: string; name: string }[];
};

export type AdminTenant = {
  id: number;
  name: string;
  slug: string;
  business_type: string | null;
  status: "active" | "suspended";
  timezone: string;
  currency: string;
  members_count?: number;
  domains?: TenantDomain[];
  created_at: string;
};

export type TenantDomain = { id: number; domain: string; is_primary: boolean; status: string };

export type TenantModuleState = {
  slug: string;
  name: string;
  description: string | null;
  is_core: boolean;
  is_enabled: boolean;
};

export type TenantApiKey = {
  id: number;
  name: string;
  key_prefix: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};
