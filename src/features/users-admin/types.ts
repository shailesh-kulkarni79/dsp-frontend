export interface AdminUser {
  userId: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  roles: Array<{ role: { roleId: string; roleCode: string; roleName: string } }>;
}

export interface UsersListResponse {
  items: AdminUser[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
