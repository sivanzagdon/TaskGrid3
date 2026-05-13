export type ServiceRequestStatus = "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type ServiceRequestPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type ServiceRequestListRow = {
  id: string;
  title: string;
  status: string;
  priority: string;
  customer_id: string;
  customer_name: string;
  assigned_user_id: string | null;
  assignee_email: string | null;
  created_at: string;
  updated_at: string;
};

export type ServiceRequestDetail = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  customer_id: string;
  customer_name: string;
  assigned_user_id: string | null;
  assignee_email: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type RequestActivity = {
  id: string;
  type: string;
  message: string | null;
  meta: unknown;
  created_at: string;
  actor_user_id: string | null;
  actor_email: string | null;
};

export type TechnicianOption = { id: string; email: string };
