export type GeneralSettingsFormState = {
  isEnabled: boolean;
  storefrontEnabled: boolean;
};

/** What the page reads for the General screen: the two access switches plus the store's name and description. */
export type StoreGeneralSettingsData = GeneralSettingsFormState & {
  name: string;
  description: string | null;
};

/** State of the "Store details" card. */
export type StoreBasicInfoFormState = {
  name: string;
  description: string;
};

export type StoreBasicInfoCardProps = {
  storeId: string;
  initialValues: { name: string; description: string | null };
};

export type UpdateGeneralSettingsData = {
  isEnabled: boolean;
  storefrontEnabled: boolean;
};

export type UpdateGeneralSettingsInput = {
  storeId: string;
  isEnabled: boolean;
  storefrontEnabled: boolean;
};

export type GeneralSettingsContentProps = {
  storeId: string;
  initialSettings: GeneralSettingsFormState;
};
