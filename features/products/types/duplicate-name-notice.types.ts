export interface DuplicateNameNoticeProps {
  /** How many products of the store already have the name. */
  count: number;
  /** One of them, to link to. */
  match: { id: string; name: string };
  subdomain: string;
}
