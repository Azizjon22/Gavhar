export interface ExtraOption {
  id: string;
  name: string;
  defaultPrice: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExtraOptionPayload {
  name: string;
  defaultPrice?: string | null;
}
