import type { Database } from "./database.types.js";

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type Profile = Tables<"profiles">;
export type Group = Tables<"groups">;
export type GroupMember = Tables<"group_members">;
export type GroupInvite = Tables<"group_invites">;
export type GroupJoinRequest = Tables<"group_join_requests">;
export type Equipment = Tables<"equipment">;
export type Booking = Tables<"bookings">;
