export interface SettingsNextLinkProps {
  subdomain: string;
}

export interface SettingsIndexItem {
  /** Id of the card the entry scrolls to. */
  id: string;
  /** Already translated name of the card. */
  label: string;
}

export interface SettingsIndexProps {
  items: SettingsIndexItem[];
  /** Accessible name of the navigation. Already translated. */
  label: string;
}
