export type DonationSource = "stripe" | "manual" | "test";

export interface Donation {
  id: string;
  stripe_event_id: string | null;
  donor_name: string | null;
  amount_cents: number;
  source: string;
  created_at: string;
}
