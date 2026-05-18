export interface Permission {
  permissionId: string;
  moduleCode: string;
  actionCode: string;
  description: string | null;
}

export interface Role {
  roleId: string;
  roleCode: string;
  roleName: string;
  permissions: Array<{ permission: Permission }>;
  users: Array<{ userId: string }>;
}
