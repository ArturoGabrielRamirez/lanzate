/** Props of the public withdrawal request form. */
export interface WithdrawalRequestFormProps {
  subdomain: string
  storeName: string
  /** Order id from `?order=`, to prefill the form. */
  initialOrderReference?: string
}

/** Props of the confirmation shown once the request is registered. */
export interface WithdrawalRequestConfirmationProps {
  code: string
  storeName: string
  customerEmail: string
  emailSent: boolean
  subdomain: string
}
