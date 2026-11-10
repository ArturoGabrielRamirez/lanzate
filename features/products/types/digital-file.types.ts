/** The digital-file fields a ProductVariant or a DigitalProduct carry. */
export interface DigitalFileSource {
  downloadUrl: string | null
  fileName: string | null
  downloadLimit: number | null
}

/** The file a buyer downloads: the real link plus the limit copied to each purchase. */
export interface ResolvedDigitalFile {
  url: string
  fileName: string | null
  /** null = no limit */
  downloadLimit: number | null
}
