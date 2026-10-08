export type GeneralSettingsFormState = {
  isEnabled: boolean;
  storefrontEnabled: boolean;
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
