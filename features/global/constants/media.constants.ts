// ─── Upload progress states (simulated) ─────────────────────────────────────
export const UPLOAD_PROGRESS_START = 10;
export const UPLOAD_PROGRESS_PROCESSING = 50;
export const UPLOAD_PROGRESS_COMPLETE = 100;

// ─── Storage ─────────────────────────────────────────────────────────────────
/** Cache-Control value for Supabase Storage uploads (seconds as string). */
export const MEDIA_CACHE_CONTROL = '3600';

// ─── Camera ──────────────────────────────────────────────────────────────────
export const CAMERA_VIDEO_IDEAL_WIDTH = 1280;
export const CAMERA_VIDEO_IDEAL_HEIGHT = 720;
/** JPEG quality for initial photo capture (before confirm). */
export const CAMERA_CAPTURE_QUALITY = 0.9;
/** WebP/JPEG quality for final image export (confirm photo, canvas export). */
export const IMAGE_EXPORT_QUALITY = 0.85;

// ─── Barcode scanner ─────────────────────────────────────────────────────────
/** Debounce to prevent the same barcode from firing twice in quick succession (ms). */
export const BARCODE_DEBOUNCE_MS = 1500;
export const BARCODE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'qr_code',
  'data_matrix',
] as const;

// ─── Canvas editor defaults ───────────────────────────────────────────────────
export const CANVAS_BRUSH_SIZE_DEFAULT = 20;
export const CANVAS_BRUSH_SIZE_MIN = 5;
export const CANVAS_BRUSH_SIZE_MAX = 100;
export const CANVAS_BRUSH_SIZE_STEP = 5;
export const CANVAS_OPACITY_DEFAULT = 100;
export const CANVAS_ZOOM_DEFAULT = 100;
export const CANVAS_ZOOM_MIN = 50;
export const CANVAS_ZOOM_MAX = 200;
export const CANVAS_ZOOM_STEP = 10;
/** Max undo/redo history states kept in memory. */
export const CANVAS_HISTORY_MAX_STATES = 20;
/** Delay before loading image into canvas after mount (ms). */
export const CANVAS_IMAGE_LOAD_DELAY_MS = 200;

// ─── Crop defaults ────────────────────────────────────────────────────────────
/** Initial crop size (%) for square aspect ratios. */
export const CROP_SIZE_SQUARE = 65;
/** Initial crop size (%) for wide (≥16:9) aspect ratios. */
export const CROP_SIZE_WIDE = 75;
/** Initial crop size (%) for other aspect ratios. */
export const CROP_SIZE_OTHER = 60;
export const CROP_MIN_WIDTH = 50;
export const CROP_MIN_HEIGHT = 50;

// ─── Background removal progress ─────────────────────────────────────────────
/**
 * Share of the progress bar (%) that downloading the AI model takes, when it has to be downloaded
 * (the first time). Processing takes the rest; when the model is already cached, all of it.
 */
export const BG_REMOVAL_DOWNLOAD_SHARE = 70;
/**
 * How far along the processing part of the bar (0 to 1) each step the library reports is:
 * decode, inference started, mask, encode and done. Inference is by far the longest and reports
 * nothing while it runs, so the bar waits at its start until the mask step.
 */
export const BG_REMOVAL_COMPUTE_STEPS = [0, 0.3, 0.9, 0.95, 1] as const;
/** While the inference reports nothing, the bar creeps toward this percent (without downloads / with them). */
export const BG_REMOVAL_CREEP_CEILING = { cached: 88, downloaded: 96 } as const;
/** Time the creeping bar takes to cover half of its remaining distance (ms). */
export const BG_REMOVAL_CREEP_HALF_LIFE_MS = 5000;
/** How often the creeping bar is refreshed (ms). */
export const BG_REMOVAL_CREEP_TICK_MS = 250;
/** Duration to show 100% progress before transitioning to editor (ms). */
export const BG_REMOVAL_COMPLETION_DELAY_MS = 300;

// ─── Checkerboard transparency pattern ───────────────────────────────────────
/** Inline CSS style for visualizing transparency (used in canvas/compare views). */
export const CHECKERBOARD_BG_STYLE = {
  backgroundImage: [
    'linear-gradient(45deg, #ccc 25%, transparent 25%)',
    'linear-gradient(-45deg, #ccc 25%, transparent 25%)',
    'linear-gradient(45deg, transparent 75%, #ccc 75%)',
    'linear-gradient(-45deg, transparent 75%, #ccc 75%)',
  ].join(', '),
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
} as const;

// ─── Who may upload or delete each kind of file ─────────────────────────────
/**
 * How the server checks that the person owns what they upload or delete, from the entityId that
 * is the first folder of every storage path:
 * - `user`: the entityId is the user's own id.
 * - `store`: the entityId is a store id (or the id of one of its products, which is where the edit form puts product images) and the person is its owner or an employee.
 * - `store-owner`: the entityId is a store id and the person is its owner (logo and banner). A
 *   folder that is not a store (the store creation form uploads before the store exists) is allowed.
 * - `unchecked`: the entityId is not an id that can be tied to the person (payment QR folders
 *   are named after the payment method), so only the sign-in is required.
 *
 * Receipts are the photos of the off-drawer expenses (cash registers, spec §4.15): their folder is
 * the store id, so they need access to the store, like product files.
 */
export const MEDIA_OWNERSHIP_RULES = {
  'user-avatar': 'user',
  'user-banner': 'user',
  'product-image': 'store',
  'product-video': 'store',
  'store-logo': 'store-owner',
  'store-banner': 'store-owner',
  'receipt': 'store',
  'payment-qr': 'unchecked',
} as const;
