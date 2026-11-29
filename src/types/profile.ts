export type AvailabilityStatus = "online" | "away" | "busy" | "offline";

export interface UserProfile {
  displayName: string;
  username: string;
  bio: string;
  status: AvailabilityStatus;
  avatarDataUrl: string | null;
}
