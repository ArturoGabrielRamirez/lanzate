"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowUpDown,
  Box,
  Boxes,
  CalendarClock,
  CalendarDays,
  DollarSign,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  HardDrive,
  Hash,
  Infinity as InfinityIcon,
  Info,
  Layers,
  Link as LinkIcon,
  Package,
  Plus,
  ScanLine,
  Tag,
  Trash2,
  Weight,
  X,
} from "lucide-react";
import { motion, AnimatePresence, LayoutGroup } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, FormProvider, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";

import { Badge } from "@/features/global/components/badge/badge";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { ActionButton } from "@/features/global/components/button/action-button";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { InputField, NumberField, SelectField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { BarcodeScannerButton } from "@/features/global/components/media/camera/barcode-scanner-button";
import { Switch } from "@/features/global/components/switch/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { useReducedMotion } from "@/features/global/hooks/use-reduced-motion";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { AddVariantDialog } from "@/features/products/components/create-form/add-variant-dialog";
import { FormStockAdjustButton } from "@/features/products/components/create-form/form-stock-adjust-button";
import { InitialStockBranchField } from "@/features/products/components/create-form/initial-stock-branch-field";
import { AttributeNameCombobox } from "@/features/products/components/create-form/steps/attribute-name-combobox";
import { DIMENSION_UNIT_OPTIONS, WEIGHT_UNIT_OPTIONS } from "@/features/products/constants/physical-units.constants";
import { PRODUCT_DETAIL_TAB_PARAM, PRODUCT_DETAIL_TABS } from "@/features/products/constants/product-detail-tabs.constants";
import { useCreateProductContext } from "@/features/products/hooks";
// Direct import, not the schemas barrel: the barrel also re-exports the zod scan-product schema,
// which would pull zod (~28 KB) into every store page that mounts this form.
import { simpleVariantSchema } from "@/features/products/schemas/product.schema";
import type { InitialBatchFormData } from "@/features/products/types";
import type {
  CreateProductOption,
  CreateProductOptionValue,
  CreateProductSimpleVariant,
  CreateProductVariantForm,
} from "@/features/products/types";
import type { InitialStockBranchOption } from "@/features/products/types/initial-stock-branch-field.types";
import type { FormStockAdjust, StockBranchRow } from "@/features/products/types/product-form-stock.types";
import { combinationKey, mergeVariantCombinations } from "@/features/products/utils";
import { InputGroupButton } from "@/features/shadcn/components/ui/input-group";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/features/shadcn/components/ui/radio-group";
import { getBranchesAction } from "@/features/stores/actions/get-branches.action";

import type { AttributeType } from "@prisma/client";

/**
 * Per-variant price field — a standalone component (not an inline render
 * helper) specifically so it can hold its own local text buffer. InputField
 * is a plain string input: if its `value` were re-derived from
 * `String(variant.price)` on every keystroke (as the other controlled
 * numeric fields in this file do), typing "8" then "." would round-trip
 * through `Number("8.") === 8` and immediately snap the display back to "8",
 * silently eating the decimal point before the next digit can be typed. The
 * local buffer lets the user freely type "8.5" while still committing the
 * parsed number upstream on every valid keystroke. Not needed for stock/
 * quantity fields (integer-only, no separator character to lose) or for any
 * RHF-mode field elsewhere in this file (RHF's own Controller already owns
 * the live display string independently of the parsed side-effect value).
 */
function VariantPriceField({
  variant,
  fullWidth,
  onPriceChange,
}: {
  variant: CreateProductVariantForm;
  fullWidth: boolean;
  onPriceChange: (price: number) => void;
}) {
  const t = useTranslations("products.create.steps.optionsVariants");
  const [text, setText] = useState(() => String(variant.price ?? ""));

  return (
    <InputField
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const parsed = raw.trim() === "" ? 0 : Number(raw);
        if (!Number.isNaN(parsed)) onPriceChange(parsed);
      }}
      label={t("variantColumnPrice")}
      hideLabel
      placeholder={t("pricePlaceholder")}
      startIcon={<DollarSign />}
      inputMode="decimal"
      numericFilter="decimal"
      className={`${fullWidth ? "w-full" : "w-40"} h-8`}
    />
  );
}

/**
 * OptionsVariantsStep - Step 3 of product creation
 *
 * Handles product options and variants:
 * - Choice cards to select simple product vs product with variants
 * - Simple product: price, stock, SKU, barcode fields
 * - With variants: add/remove options, generate variant combinations,
 *   set price/stock/sku per variant
 */
export function OptionsVariantsStep({
  storeId,
  isEditing = false,
  activeBatchQuantitySum = 0,
  onPickingStageChange,
  productId,
  canManageStock = false,
  stockAdjust,
  openAddVariant = false,
}: {
  storeId?: string;
  /** Opens the "Nueva variante" panel on mount (the detail's "Agregar variante" button). */
  openAddVariant?: boolean;
  /** True when editing an existing product — hasVariants/isDigital are then
   *  real, persisted values (never ambiguous with "not yet answered"), so the
   *  kind/type picker should never replay; see the stage initializer below. */
  isEditing?: boolean;
  /** Sum of active (quantity > 0) ProductBatch quantities for this product.
   *  0/undefined in create mode (nothing could exist yet). Drives both the
   *  tracksExpiry switch lock and the stock-vs-batches warning below. */
  activeBatchQuantitySum?: number;
  /** Called whenever the kind/type picker is on-screen (stage !== "resolved") — lets the
   *  wizard footer hide its generic "complete required fields" hint, since the kind/type
   *  picker shows its own inline instruction and nothing to actually fill in yet. */
  onPickingStageChange?: (isPicking: boolean) => void;
  /** The product's real id — only set in edit mode. Used to link each variant
   *  row to its own detail page once price/stock editing is locked out of this
   *  table (see the tracksExpiry + isEditing branch below). */
  productId?: string;
  /** Owner or employee with can_manage_stock — shows "Ajustar stock" next to
   *  the stock an existing variant already has (edit mode only). */
  canManageStock?: boolean;
  /** Edit mode: the stock each variant has, so the stock of a variant that already has some is
   *  adjusted (add or take out units) and not typed again — typing it replaced the stock of every
   *  branch with one number in the main branch. See FormStockAdjustButton. */
  stockAdjust?: FormStockAdjust;
}) {
  const t = useTranslations("products.create.steps.optionsVariants");
  const tConfig = useTranslations("products.create.steps.configurations");
  const tType = useTranslations("products.create.steps.typeSpecific");
  const tForm = useTranslations("global.form");
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { variants } = values;
  const { hasVariants, options, variants: variantsList, simpleVariant } = variants;
  // Combinations that are not variants of this product (deleted, or left out when one was added on its own)
  const removedCombinations = variants.removedCombinations ?? [];
  const [addVariantOpen, setAddVariantOpen] = useState(openAddVariant);
  const { trackInventory, tracksExpiry, initialBatch, isDigital, physical, digital } = values.configurations;
  // Edit mode, the product does not track expiry in the database (basicInfo.tracksExpiry is seeded from it and
  // never changes during the session): the switch here saves nothing, so there is no lot to load in this form.
  // The product is activated from its detail page, where the lots are loaded (see the notice below)
  const expiryPendingActivation = isEditing && !values.basicInfo?.tracksExpiry;
  // The switch locks the stock only when the product really tracks expiry; while the activation is pending nothing changes
  const expiryLocksStock = tracksExpiry && !expiryPendingActivation;
  // Edit mode, simple product that already has stock rows: the stock is shown
  // read-only and changes only through "Ajustar stock" (or lotes) — sending it
  // back on save is what used to collapse every branch into the main one
  // (sales-full-audit-2026-10-28.md, C5)
  const simpleHasStock = isEditing && !!simpleVariant.id && simpleVariant.totalStock != null && trackInventory;
  // Stock the simple product holds right now — the saved total when it has
  // stock rows, otherwise whatever was typed as initial stock
  const simpleCurrentStock = simpleHasStock ? simpleVariant.totalStock ?? 0 : simpleVariant.stock;
  const params = useParams();
  const locale = params.locale as string;
  const subdomain = params.subdomain as string;

  const [branches, setBranches] = useState<InitialStockBranchOption[]>([]);
  const prefersReducedMotion = useReducedMotion();

  /**
   * Progressive reveal for the kind (simple/variants) and type (físico/digital)
   * choices — one question at a time, collapsing into a badge once answered.
   * Since the step unmounts/remounts on every step navigation (Stepper only
   * renders the active step), this stage is seeded rather than always starting
   * at "pick-kind": revisiting step 3 (back navigation, edit, duplicate) should
   * show the resolved view immediately instead of replaying the reveal.
   *
   * In edit mode, hasVariants/isDigital are real, persisted DB values — never
   * ambiguous — so the step is always resolved from the start; a physical
   * product with no weight/dimensions filled in is still unambiguously
   * "físico", not "not yet answered". In create mode those same fields default
   * to false, which IS indistinguishable from "not yet answered", so evidence
   * of actual data (price, options, physical/digital fields) is what confirms
   * a choice was really made there.
   */
  const hasKindEvidence = isEditing || hasVariants || options.length > 0 || variantsList.length > 0 ||
    (simpleVariant?.price ?? 0) > 0 || !!simpleVariant?.sku || !!simpleVariant?.barcode;
  const hasTypeEvidence = isEditing || isDigital ||
    !!(physical && (physical.weight || physical.width || physical.height || physical.depth)) ||
    !!(digital && (digital.downloadUrl || digital.fileName));

  const [stage, setStage] = useState<"pick-kind" | "pick-type" | "resolved">(() => {
    if (hasKindEvidence && hasTypeEvidence) return "resolved";
    if (hasKindEvidence) return "pick-type";
    return "pick-kind";
  });

  useEffect(() => {
    onPickingStageChange?.(stage !== "resolved");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Which choice badge is being re-picked in the edit drawer — null means closed.
  const [editingChoice, setEditingChoice] = useState<"kind" | "type" | null>(null);

  // Visual-only "nothing picked yet" state for the two first-time picker cards
  // (hasVariants/isDigital already default to false, which would otherwise make
  // "simple"/"físico" look pre-selected before the merchant has actually chosen
  // anything). Only used while stage is "pick-kind"/"pick-type" — once resolved,
  // the cards' selected state reflects the real hasVariants/isDigital values.
  const [kindChoice, setKindChoice] = useState<"simple" | "variants" | null>(null);
  const [typeChoice, setTypeChoice] = useState<"physical" | "digital" | null>(null);

  // Pre-fill barcode from Step 1 lookup on mount (one-shot)
  useEffect(() => {
    const code = values.lookupBarcode;
    if (!code || simpleVariantMethods.getValues('barcode')) return;
    simpleVariantMethods.setValue('barcode', code, { shouldValidate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch branches when expiry tracking is toggled on, when creating (the opening stock asks which branch gets it)
  // and when editing (so does the first load of stock of a variant that has none)
  useEffect(() => {
    const needsBranches = tracksExpiry || isEditing || trackInventory;
    if (!needsBranches || !storeId || branches.length > 0) return;
    getBranchesAction({ storeId, page: 1, pageSize: 100 }).then((result) => {
      if (!result.hasError && result.payload) {
        const list = (result.payload as { data: InitialStockBranchOption[] }).data ?? [];
        setBranches(list);
        if (list.length === 1 && !initialBatch?.branchId) {
          updateInitialBatch({ branchId: list[0].id });
        }
      } else {
        toast.error(tConfig("branchLoadError"));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracksExpiry, trackInventory, isEditing, storeId]);

  const handleTrackInventoryToggle = (enabled: boolean) => {
    setValues({
      configurations: {
        ...values.configurations,
        trackInventory: enabled,
      },
    });
    // Keep "Stock ilimitado" (null stock → no VariantInventory row created)
    // in sync with this flag for the simple-product path, so there's one
    // consistent concept instead of two switches that can disagree — see
    // conversation: unlimited stock with trackInventory still on left the
    // variant with 0 available everywhere (no inventory row, but sales still
    // check for one). The mappers save this flag on the simple product's
    // hidden variant, never on the product (sales-bajo-restock-untracked.md);
    // with variants it is only what new variants start with — each variant
    // row has its own switch.
    if (!hasVariants) {
      simpleVariantMethods.setValue("stock", enabled ? 0 : null, { shouldValidate: true });
    }
  };

  /**
   * Físico/Digital choice — also silently defaults trackInventory (físico →
   * tracked, digital → unlimited), reusing the same sync as the "Stock
   * ilimitado" switch. The merchant can still override it afterward (e.g. a
   * limited-run digital license).
   */
  const handleTypeChange = (value: string) => {
    const isDigitalProduct = value === "digital";
    setValues({
      configurations: {
        ...values.configurations,
        isDigital: isDigitalProduct,
        trackInventory: !isDigitalProduct,
        // Vencimiento never applies to digital products — the switch is
        // hidden once isDigital is true, so it must also be turned off here;
        // otherwise a tracksExpiry left on from a prior físico selection
        // silently blocks the step with no visible way to fix it.
        ...(isDigitalProduct ? { tracksExpiry: false, initialBatch: null } : {}),
        physical: isDigitalProduct
          ? null
          : physical || {
            weight: null,
            weightUnit: "kg",
            width: null,
            widthUnit: "cm",
            height: null,
            heightUnit: "cm",
            depth: null,
            depthUnit: "cm",
          },
        digital: isDigitalProduct
          ? digital || {
            downloadUrl: "",
            fileName: "",
            fileType: "",
            fileSize: 0,
            downloadLimit: null,
          }
          : null,
      },
      // With variants, "Digital" puts every variant on "Stock ilimitado" and
      // "Físico" back on counted stock — the same per-variant switch, so the
      // table shows what will happen (sales-bajo-restock-untracked.md). Only
      // when the type really changes: re-picking it keeps each variant's choice.
      ...(hasVariants && isDigitalProduct !== values.configurations.isDigital
        ? {
          variants: {
            ...variants,
            variants: variantsList.map((v) =>
              isDigitalProduct
                ? { ...v, trackInventory: false, stock: null }
                : { ...v, trackInventory: true, stock: v.stock ?? 0 }
            ),
          },
        }
        : {}),
    });
    if (!hasVariants) {
      simpleVariantMethods.setValue("stock", isDigitalProduct ? null : 0, { shouldValidate: true });
    }
  };

  // Delay before collapsing the picked card into its badge — long enough to
  // see the selection highlight land on the chosen card before it morphs.
  const REVEAL_COLLAPSE_DELAY_MS = 420;

  /**
   * Kind picker (simple/variants) during the progressive reveal — applies the
   * choice immediately (so the clicked card shows its "selected" state right
   * away) and, only while still in the picking stage, advances to the next
   * question after a short beat.
   */
  const handleSelectKind = (value: string) => {
    setKindChoice(value as "simple" | "variants");
    handleToggleVariants(value === "variants");
    if (stage !== "pick-kind") return;
    const delay = prefersReducedMotion ? 0 : REVEAL_COLLAPSE_DELAY_MS;
    window.setTimeout(() => setStage("pick-type"), delay);
  };

  /** Type picker (físico/digital) during the progressive reveal — same timing as handleSelectKind. */
  const handleSelectType = (value: string) => {
    setTypeChoice(value as "physical" | "digital");
    handleTypeChange(value);
    if (stage !== "pick-type") return;
    const delay = prefersReducedMotion ? 0 : REVEAL_COLLAPSE_DELAY_MS;
    window.setTimeout(() => setStage("resolved"), delay);
  };

  /** Re-picking the kind from the badge's edit drawer — applies and closes immediately. */
  const handleEditKindSelect = (value: string) => {
    handleToggleVariants(value === "variants");
    setEditingChoice(null);
  };

  /** Re-picking the type from the badge's edit drawer — applies and closes immediately. */
  const handleEditTypeSelect = (value: string) => {
    handleTypeChange(value);
    setEditingChoice(null);
  };

  /**
   * Update physical product config
   */
  const handlePhysicalChange = (
    field: keyof NonNullable<typeof physical>,
    value: string | number | null
  ) => {
    if (!physical) return;
    setValues({
      configurations: {
        ...values.configurations,
        physical: {
          ...physical,
          [field]: value,
        },
      },
    });
  };

  /**
   * Update digital product config
   */
  const handleDigitalChange = (
    field: keyof NonNullable<typeof digital>,
    value: string | number | Date | null
  ) => {
    if (!digital) return;
    setValues({
      configurations: {
        ...values.configurations,
        digital: {
          ...digital,
          [field]: value,
        },
      },
    });
  };

  /** Empty simple-product lote, its quantity pre-filled with the stock already entered. */
  const freshSimpleBatch = (): InitialBatchFormData => ({
    quantity: simpleCurrentStock ?? null,
    expiryDate: null,
    batchCode: null,
    branchId: null,
  });

  const handleTracksExpiryToggle = (enabled: boolean) => {
    setValues({
      configurations: {
        ...values.configurations,
        tracksExpiry: enabled,
        // Lotes need tracked stock: "Stock ilimitado" is locked while this is on,
        // and an unlimited product's initial lote would never be created (A9)
        ...(enabled && !isEditing ? { trackInventory: true } : {}),
        ...(!enabled
          ? { initialBatch: null }
          // Pre-fill the initial lote's quantity with the stock already
          // entered above — the merchant just told us the number, no reason
          // to make them retype it. Only applies to simple products; each
          // variant of a variant product has its own lote.
          : !hasVariants
            ? { initialBatch: freshSimpleBatch() }
            : {}),
      },
      // Turned off: no variant keeps a lote that would never be shown again (A9)
      ...(!enabled && variantsList.some((v) => v.initialBatch)
        ? { variants: { ...variants, variants: variantsList.map((v) => ({ ...v, initialBatch: null })) } }
        : {}),
    });
    // Same stock sync as leaving "Stock ilimitado" (handleTrackInventoryToggle)
    if (enabled && !isEditing && !trackInventory && !hasVariants) {
      simpleVariantMethods.setValue("stock", 0, { shouldValidate: true });
    }
  };


  const batchCodeAutoGenerated = useRef(true);

  function autoCodeFromDate(dateStr: string): string {
    if (!dateStr) return '';
    return `LOT-${dateStr}`;
  }

  function handleExpiryDateChange(value: string) {
    const patch: Partial<InitialBatchFormData> = { expiryDate: value || null };
    if (batchCodeAutoGenerated.current) {
      patch.batchCode = value ? autoCodeFromDate(value) : null;
    }
    updateInitialBatch(patch);
  }

  function handleBatchCodeChange(value: string) {
    const autoCode = autoCodeFromDate(initialBatch?.expiryDate ?? '');
    batchCodeAutoGenerated.current = value === '' || value === autoCode;
    updateInitialBatch({ batchCode: value || null });
  }

  const updateInitialBatch = (patch: Partial<InitialBatchFormData>) => {
    setValues({
      configurations: {
        ...values.configurations,
        initialBatch: {
          quantity: null,
          expiryDate: null,
          batchCode: null,
          branchId: null,
          ...values.configurations.initialBatch,
          ...patch,
        },
      },
    });
  };

  // The option being created/edited in the add/edit drawer — null means the
  // drawer is closed. A fresh copy (not a reference into `options`) so typing
  // in the drawer never touches form state until "Guardar" commits it —
  // "Cancelar" (or closing the drawer) just discards this draft, whether it's
  // a brand-new option or an in-progress edit of an existing one.
  const [draftOption, setDraftOption] = useState<CreateProductOption | null>(null);
  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});

  // Which variant's lote drawer is open — null means the drawer is closed.
  const [editingBatchVariantId, setEditingBatchVariantId] = useState<string | null>(null);

  // Local RHF form for simple variant (price & stock)
  const simpleVariantMethods = useForm<CreateProductSimpleVariant>({
    resolver: yupResolver(simpleVariantSchema) as Resolver<CreateProductSimpleVariant>,
    defaultValues: simpleVariant,
    mode: "onChange",
  });
  const { control, formState: { isValid: simpleVariantIsValid } } = simpleVariantMethods;

  // Stock of the variants that already had some when the form was opened, kept up to date when it is
  // adjusted from here. Those fields are read-only: the stock moves by adjustment, never by typing it.
  const [stockOverrides, setStockOverrides] = useState<Record<string, StockBranchRow[]>>({});
  const stockRowsOf = (variantId: string | undefined): StockBranchRow[] => {
    if (!stockAdjust || !variantId || expiryLocksStock) return [];
    return stockOverrides[variantId] ?? stockAdjust.variants.find((entry) => entry.variantId === variantId)?.inventory ?? [];
  };
  const totalOf = (rows: StockBranchRow[]) => rows.reduce((sum, row) => sum + row.quantity, 0);
  const handleStockAdjusted = (variantId: string, adjustment: StockBranchRow) => {
    const current = stockRowsOf(variantId);
    const next = current.some((row) => row.branchId === adjustment.branchId)
      ? current.map((row) => (row.branchId === adjustment.branchId ? adjustment : row))
      : [...current, adjustment];
    setStockOverrides((previous) => ({ ...previous, [variantId]: next }));
    if (!hasVariants) simpleVariantMethods.setValue("stock", totalOf(next));
  };

  // Local RHF forms for the físico/digital detail fields (simple product only —
  // for variant products these are deferred to the variant detail page).
  const digitalMethods = useForm({
    defaultValues: {
      downloadUrl: digital?.downloadUrl ?? "",
      fileName: digital?.fileName ?? "",
      fileType: digital?.fileType ?? "",
      fileSize: digital?.fileSize ?? 0,
      downloadLimit: digital?.downloadLimit ?? null,
    },
  });

  // A lote is required once vencimiento is on — not optional: if the user
  // doesn't want to fill it in, they turn the switch off instead. Except
  // when real lotes already exist (editing): the "Lote inicial" form is
  // hidden then (nothing new to declare here, see the locked notice below),
  // so there's nothing to validate against.
  const simpleBatchValid = !tracksExpiry || expiryPendingActivation || activeBatchQuantitySum > 0 || !!(initialBatch?.branchId && initialBatch?.expiryDate && initialBatch?.quantity);

  // Sync simple variant values and validation → context (only when !hasVariants).
  // We cross-check price > 0 directly so Siguiente stays disabled on mount
  // even before RHF has run its first onChange validation pass.
  useFormStepSync(
    control,
    simpleVariantIsValid,
    3,
    (data) => setValues({ variants: { ...variants, simpleVariant: data } }),
    (step, valid) => {
      if (!hasVariants) {
        const price = simpleVariantMethods.getValues("price");
        setStepValid(step, valid && Number(price) > 0 && simpleBatchValid);
      }
    }
  );

  // Step validity for hasVariants mode: all variants must have price > 0,
  // and — same "not optional" rule as the simple-product lote — every
  // stocked variant needs its own lote once vencimiento is on.
  useEffect(() => {
    if (hasVariants) {
      const allPriced = variantsList.length > 0 && variantsList.every((v) => v.price > 0);
      const allBatched = !tracksExpiry || expiryPendingActivation || variantsList
        .filter((v) => v.trackInventory && (v.stock ?? 0) > 0)
        .every((v) => v.initialBatch?.branchId && v.initialBatch?.expiryDate);
      setStepValid(3, allPriced && allBatched);
    }
  }, [hasVariants, variantsList, tracksExpiry, expiryPendingActivation, setStepValid]);

  // Re-check !hasVariants validity when vencimiento/lote change — these live
  // outside the RHF instance useFormStepSync watches above, so they need
  // their own trigger.
  useEffect(() => {
    if (hasVariants) return;
    const price = simpleVariantMethods.getValues("price");
    setStepValid(3, Number(price) > 0 && simpleBatchValid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasVariants, tracksExpiry, initialBatch, simpleBatchValid, setStepValid]);

  // Auto-generate the variant table as options/values are completed — no
  // manual "Generate" button. Only (re)generates once every option has a
  // name and at least one value (same readiness the old button required);
  // otherwise leaves the table untouched instead of collapsing it to empty.
  // variantsListRef avoids re-running this merely because our own write
  // below changes variantsList (which isn't a dependency of this effect).
  const variantsListRef = useRef(variantsList);
  useEffect(() => {
    variantsListRef.current = variantsList;
  }, [variantsList]);

  useEffect(() => {
    if (!hasVariants) return;
    const ready = options.length > 0 &&
      options.every((opt) => opt.name.trim() !== "" && opt.values.length > 0);
    if (!ready) return;

    // New combinations inherit "Stock ilimitado" from the simple product (or "Digital")
    const merged = mergeVariantCombinations(options, variantsListRef.current, trackInventory, removedCombinations);
    const idsOf = (list: typeof merged) => list.map((v) => v.id).sort().join(",");
    if (idsOf(merged) === idsOf(variantsListRef.current)) return;

    setValues({ variants: { ...variants, variants: merged } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, hasVariants]);

  /**
   * Toggle variants on/off (preserves simpleVariant data)
   */
  const handleToggleVariants = (enabled: boolean) => {
    setValues({
      variants: {
        ...variants,
        hasVariants: enabled,
        options: enabled ? options : [],
        variants: enabled ? variantsList : [],
        removedCombinations: enabled ? removedCombinations : [],
      },
      // Each mode has its own lote (A9): the simple product's would otherwise
      // stay hidden in the state and be created on the first variant; going
      // back to simple starts a fresh one, like turning vencimiento on.
      ...(tracksExpiry
        ? { configurations: { ...values.configurations, initialBatch: enabled ? null : freshSimpleBatch() } }
        : {}),
    });
  };

  /**
   * Open the drawer to create a new option — nothing is written to the form
   * yet. Only "Guardar" (handleSaveOption) commits it; closing the drawer or
   * "Cancelar" (handleCloseOptionDialog) just discards this draft.
   */
  const handleAddOption = () => {
    setDraftOption({ id: uuidv4(), name: "", type: "TEXT", values: [] });
  };

  /**
   * Open an existing option in the drawer — a cloned draft, so in-progress
   * edits don't touch the real option until "Guardar" commits them.
   */
  const handleEditOption = (option: CreateProductOption) => {
    setDraftOption({ ...option, values: option.values.map((v) => ({ ...v })) });
  };

  /**
   * Update the draft's name — local only, until "Guardar" commits it.
   * `type` is set when the merchant picks an autocomplete suggestion, so the
   * draft inherits the existing definition's type instead of staying TEXT.
   */
  const handleUpdateDraftName = (name: string, type?: AttributeType) => {
    setDraftOption((prev) => (prev ? { ...prev, name, ...(type ? { type } : {}) } : prev));
  };

  /** Confirm a tag value typed in the drawer's inline input — adds it to the draft. */
  const handleConfirmDraftTagValue = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !draftOption) return;
    const newValue: CreateProductOptionValue = { id: uuidv4(), value: trimmed };
    setDraftOption((prev) => (prev ? { ...prev, values: [...prev.values, newValue] } : prev));
    setTagInputs((prev) => ({ ...prev, [draftOption.id]: "" }));
  };

  /** Remove a value from the draft — local only, until "Guardar" commits it. */
  const handleRemoveDraftValue = (valueId: string) => {
    setDraftOption((prev) => (prev ? { ...prev, values: prev.values.filter((v) => v.id !== valueId) } : prev));
  };

  /**
   * Commit the draft — appends it if it's a brand-new option, or replaces
   * the matching one if it's an edit of an existing option. Regenerates
   * variants right away (same reasoning as handleRemoveOption below) rather
   * than relying on the auto-generate effect, which only reacts to options
   * becoming "ready" and wouldn't prune variants if the save left an option
   * incomplete (e.g. all its values removed).
   */
  const handleSaveOption = () => {
    if (!draftOption) return;
    const exists = options.some((opt) => opt.id === draftOption.id);
    const updatedOptions = exists
      ? options.map((opt) => (opt.id === draftOption.id ? draftOption : opt))
      : [...options, draftOption];
    const newVariants = mergeVariantCombinations(updatedOptions, variantsList, trackInventory, removedCombinations);
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
        variants: newVariants,
      },
    });
    setDraftOption(null);
  };

  /** Discard the draft without touching the form — "Cancelar", the drawer's X, Escape, or an outside click. */
  const handleCloseOptionDialog = () => {
    setDraftOption(null);
  };

  /**
   * Remove an option entirely — the compact list's trash icon, and the
   * drawer's "Eliminar opción" (only shown once the option is real, i.e.
   * already saved — a brand-new, unsaved draft has nothing to remove here,
   * "Cancelar" already covers discarding it).
   */
  const handleRemoveOption = (optionId: string) => {
    const updatedOptions = options.filter((opt) => opt.id !== optionId);
    const newVariants = mergeVariantCombinations(updatedOptions, variantsList, trackInventory, removedCombinations);
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
        variants: newVariants,
      },
    });
  };

  /**
   * Update variant field
   */
  const handleUpdateVariant = (
    variantId: string,
    field: keyof CreateProductVariantForm,
    value: string | number | null
  ) => {
    const updatedVariants = variantsList.map((v) =>
      v.id === variantId ? { ...v, [field]: value } : v
    );
    setValues({
      variants: {
        ...variants,
        variants: updatedVariants,
      },
    });
  };

  /**
   * Toggle a variant's "Stock ilimitado" — sets trackInventory explicitly
   * instead of inferring it from stock===null, since that also means
   * "untouched" when loading an existing variant for edit (see
   * map-product-to-form-state.ts). Mirrors the product-level trackInventory
   * sync in handleTrackInventoryToggle, at the per-variant granularity.
   */
  const handleToggleVariantUnlimited = (variantId: string, unlimited: boolean) => {
    const updatedVariants = variantsList.map((v) =>
      v.id === variantId
        ? { ...v, trackInventory: !unlimited, stock: unlimited ? null : (v.stock ?? 0) }
        : v
    );
    setValues({
      variants: {
        ...variants,
        variants: updatedVariants,
      },
    });
  };

  /**
   * Update a single variant's initial lote (branch/expiry/batchCode).
   * Quantity isn't tracked here — the lote's quantity is the variant's own
   * `stock` field, not re-entered separately.
   */
  const updateVariantInitialBatch = (variantId: string, patch: Partial<InitialBatchFormData>) => {
    const updatedVariants = variantsList.map((v) =>
      v.id === variantId
        ? {
          ...v,
          initialBatch: {
            quantity: null,
            expiryDate: null,
            batchCode: null,
            branchId: null,
            ...v.initialBatch,
            ...patch,
          },
        }
        : v
    );
    setValues({ variants: { ...variants, variants: updatedVariants } });
  };

  /**
   * "Todos vencen el mismo día" — copies branch + expiry date from the source
   * variant to every other stocked variant. Never copies batchCode or
   * quantity: lot codes are usually variant-specific even when the expiry
   * date coincides, and quantity is each variant's own stock.
   */
  const handleCopyBatchToAll = (sourceVariantId: string) => {
    const source = variantsList.find((v) => v.id === sourceVariantId);
    if (!source?.initialBatch?.branchId || !source.initialBatch.expiryDate) return;
    const { branchId, expiryDate } = source.initialBatch;
    const updatedVariants = variantsList.map((v) =>
      v.id === sourceVariantId || !v.trackInventory || (v.stock ?? 0) <= 0
        ? v
        : {
          ...v,
          initialBatch: {
            quantity: null,
            batchCode: null,
            ...v.initialBatch,
            branchId,
            expiryDate,
          },
        }
    );
    setValues({ variants: { ...variants, variants: updatedVariants } });
  };

  /**
   * Remove a single variant combination from the list
   */
  const handleRemoveVariant = (variantId: string) => {
    const removed = variantsList.find((v) => v.id === variantId);
    const updatedVariants = variantsList.filter((v) => v.id !== variantId);
    // Remembered, so the combination does not come back the next time an option is edited
    const key = removed ? combinationKey(removed.attributeValueIds) : null;
    setValues({
      variants: {
        ...variants,
        variants: updatedVariants,
        removedCombinations: key && !removedCombinations.includes(key) ? [...removedCombinations, key] : removedCombinations,
      },
    });
  };

  /** "Agregar variante": the dialog already worked out the new state, this applies it. */
  const handleAddVariantConfirm = (next: { options: typeof options; variants: typeof variantsList; removedCombinations: string[] }, added: { attributeCombination: string }) => {
    setValues({
      variants: {
        ...variants,
        options: next.options,
        variants: next.variants,
        removedCombinations: next.removedCombinations,
      },
    });
    setAddVariantOpen(false);
    toast.success(t("variantAdded", { label: added.attributeCombination }));
  };

  // The dialog is in "create" mode until its draft's id matches a real,
  // already-saved option — true the whole time a brand-new draft is open,
  // regardless of what the merchant types into it before saving.
  const isExistingOption = !!draftOption && options.some((opt) => opt.id === draftOption.id);
  const isNewOption = !!draftOption && !isExistingOption;

  // What saving the open option would do to the variants: how many new ones it creates, and whether
  // adding a whole new option replaces the ones that exist (their combinations change)
  const draftNewVariantsCount = (() => {
    if (!draftOption || !draftOption.name.trim() || draftOption.values.length === 0) return 0;
    const updatedOptions = isExistingOption
      ? options.map((opt) => (opt.id === draftOption.id ? draftOption : opt))
      : [...options, draftOption];
    if (updatedOptions.some((opt) => opt.values.length === 0)) return 0;
    const have = new Set(variantsList.map((v) => combinationKey(v.attributeValueIds)));
    return mergeVariantCombinations(updatedOptions, variantsList, trackInventory, removedCombinations)
      .filter((v) => !have.has(combinationKey(v.attributeValueIds))).length;
  })();
  const draftReplacesVariants = isNewOption && variantsList.length > 0 && draftNewVariantsCount > 0;
  const pricedVariantsCount = variantsList.filter((v) => v.price > 0).length;

  const editingBatchVariant = variantsList.find((v) => v.id === editingBatchVariantId) ?? null;

  /**
   * "Lote" trigger for a variant row — only shown when vencimiento is on and
   * the variant actually carries stock (nothing to log a lote for otherwise).
   * Flags itself when the lote is still missing branch/expiry.
   */
  const renderVariantBatchButton = (variant: CreateProductVariantForm) => {
    if (!tracksExpiry || expiryPendingActivation || !variant.trackInventory || (variant.stock ?? 0) <= 0) return null;
    const complete = !!(variant.initialBatch?.branchId && variant.initialBatch?.expiryDate);
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={!complete ? "border-destructive/40 text-destructive" : undefined}
        tooltip={complete ? t("variantBatchComplete") : t("variantBatchNeeded")}
        onClick={() => setEditingBatchVariantId(variant.id)}
      >
        {complete ? (
          <CalendarClock className="h-3.5 w-3.5 mr-1.5" />
        ) : (
          <AlertCircle className="h-3.5 w-3.5 mr-1.5" />
        )}
        {t("variantBatchButton")}
      </Button>
    );
  };

  /**
   * Price field for a variant row — shared between the desktop table and the
   * mobile stacked cards, which only differ in width (table cell vs full card).
   */
  const renderVariantPriceField = (variant: CreateProductVariantForm, fullWidth: boolean) => (
    <VariantPriceField
      variant={variant}
      fullWidth={fullWidth}
      onPriceChange={(price) => handleUpdateVariant(variant.id, "price", price)}
    />
  );

  // The opening stock goes to one branch. Asked only when creating, without lotes (those carry their own
  // branch), with something that counts stock, and when there is a branch to choose between: with a
  // single branch nobody is bothered, it just goes there.
  // Editing: only when a variant with no stock rows yet has a stock typed (its first load), not for every
  // out-of-stock variant; the stock of one that already has rows changes with "Ajustar stock", by branch
  const typedStock = (stock: number | null | undefined) => Number(stock ?? 0) > 0;
  const hasStockToLoad = hasVariants
    ? variantsList.some((v) => v.trackInventory && (!isEditing || (stockRowsOf(v.id).length === 0 && typedStock(v.stock))))
    : trackInventory && (!isEditing || (!simpleHasStock && typedStock(simpleVariant.stock)));
  const showInitialStockBranch = !tracksExpiry && hasStockToLoad && branches.length > 1;
  const initialStockBranchField = showInitialStockBranch ? (
    <InitialStockBranchField
      branches={branches}
      value={values.configurations.initialStockBranchId}
      onChange={(branchId) => setValues({ configurations: { ...values.configurations, initialStockBranchId: branchId } })}
    />
  ) : null;

  /** "Stock ilimitado" toggle at the end of the simple product's stock field. */
  const renderSimpleUnlimitedToggle = () => (
    <Tooltip>
      <TooltipTrigger asChild>
        <InputGroupButton
          size="icon-xs"
          variant="ghost"
          aria-label={t("unlimitedStockLabel")}
          aria-pressed={!trackInventory}
          data-active={!trackInventory}
          disabled={expiryLocksStock}
          className="data-[active=true]:bg-primary/15! data-[active=true]:text-primary!"
          onClick={() => handleTrackInventoryToggle(!trackInventory)}
        >
          <InfinityIcon />
        </InputGroupButton>
      </TooltipTrigger>
      <TooltipContent>
        <Text size="inherit" tone="inherit">{t("unlimitedStockLabel")}</Text>
      </TooltipContent>
    </Tooltip>
  );

  /**
   * Stock cell for a variant row. A variant that already has stock (edit mode,
   * stock rows loaded) shows it read-only with "Ajustar stock" — the form never
   * rewrites existing per-branch stock (sales-full-audit-2026-10-28.md, C5).
   * New variants, or ones with no stock rows yet, keep the initial-stock input.
   */
  const renderVariantStockCell = (variant: CreateProductVariantForm, fullWidth: boolean) => {
    if (!isEditing || variant.totalStock == null || !variant.trackInventory) {
      return renderVariantStockField(variant, fullWidth);
    }
    return (
      <div className={`flex items-center gap-1.5 ${fullWidth ? "w-full" : "w-40"}`}>
        {/* Read-only on purpose: say how it is changed (and what is missing when the user cannot) */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex h-8 min-w-0 flex-1 cursor-help items-center gap-1.5 rounded-md border border-input bg-muted/40 px-2.5 text-sm tabular-nums text-muted-foreground">
              <Boxes className="size-3.5 shrink-0" />
              {variant.totalStock}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">
            <Text size="inherit" tone="inherit">{t("stockAdjustTooltip")}</Text>
            {!(canManageStock && stockAdjust) && <Text size="inherit" tone="inherit" className="mt-1">{t("stockAdjustNoPermission")}</Text>}
          </TooltipContent>
        </Tooltip>
        {canManageStock && stockAdjust && (
          <FormStockAdjustButton
            variantId={variant.id}
            storeId={stockAdjust.storeId}
            rows={stockRowsOf(variant.id)}
            onAdjusted={(_variantId, adjustment) => {
              const rows = stockRowsOf(variant.id);
              const next = rows.some((row) => row.branchId === adjustment.branchId)
                ? rows.map((row) => (row.branchId === adjustment.branchId ? adjustment : row))
                : [...rows, adjustment];
              setStockOverrides((previous) => ({ ...previous, [variant.id]: next }));
              handleUpdateVariant(variant.id, "totalStock", totalOf(next));
            }}
          />
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          tooltip={t("unlimitedStockLabel")}
          aria-label={t("unlimitedStockLabel")}
          aria-pressed={false}
          onClick={() => handleToggleVariantUnlimited(variant.id, variant.trackInventory)}
        >
          <InfinityIcon className="size-3.5" />
        </Button>
      </div>
    );
  };

  /** Stock field + "unlimited" switch for a variant row — same sharing as above. */
  const renderVariantStockField = (variant: CreateProductVariantForm, fullWidth: boolean) => {
    // A variant that already has stock: it shows its total and the pencil to adjust it, it is not typed again
    const stockRows = isEditing && variant.trackInventory ? stockRowsOf(variant.id) : [];
    const stockLocked = stockRows.length > 0;

    return (
    <InputField
      value={stockLocked ? String(totalOf(stockRows)) : variant.stock == null ? "" : String(variant.stock)}
      onChange={(e) => {
        const raw = e.target.value;
        handleUpdateVariant(variant.id, "stock", raw.trim() === "" ? null : Number(raw));
      }}
      label={t("variantColumnStock")}
      hideLabel
      placeholder="0"
      startIcon={<Boxes />}
      //tooltip={t("variantStockTooltip")}
      inputMode="numeric"
      numericFilter="integer"
      disabled={!variant.trackInventory || stockLocked}
      className={`${fullWidth ? "w-full" : "w-40"} h-8`}
      endIcon={
        <>
        {stockLocked && stockAdjust && (
          <FormStockAdjustButton
            variantId={variant.id}
            storeId={stockAdjust.storeId}
            rows={stockRows}
            onAdjusted={handleStockAdjusted}
          />
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <InputGroupButton
              size="icon-xs"
              variant="ghost"
              aria-label={t("unlimitedStockLabel")}
              aria-pressed={!variant.trackInventory}
              data-active={!variant.trackInventory}
              className="data-[active=true]:bg-primary/15! data-[active=true]:text-primary!"
              // Current trackInventory, flipped, is exactly the new "unlimited" value
              // the switch used to pass via onCheckedChange(checked) — see handleToggleVariantUnlimited.
              onClick={() => handleToggleVariantUnlimited(variant.id, variant.trackInventory)}
            >
              <InfinityIcon />
            </InputGroupButton>
          </TooltipTrigger>
          <TooltipContent>
            <Text size="inherit" tone="inherit">{t("unlimitedStockLabel")}</Text>
          </TooltipContent>
        </Tooltip>
        </>
      }
    />
    );
  };

  /**
   * Link + tooltip shown instead of the price/stock inputs once a variant's
   * row is locked (editing an existing product with vencimiento on) —
   * price and stock for that variant are only editable from its own detail
   * page from this point on, so this is the way back there.
   */
  const renderVariantDetailLink = (variant: CreateProductVariantForm) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={`/${locale}/stores/${subdomain}/products/${productId}/variants/${variant.id}`}
          target="_blank"
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline w-fit shrink-0"
        >
          <ExternalLink className="size-3.5" />
          {t("variantDetailLink")}
        </Link>
      </TooltipTrigger>
      <TooltipContent>
        <Text size="inherit" tone="inherit">{t("variantLockedTooltip")}</Text>
      </TooltipContent>
    </Tooltip>
  );

  return (
    <div className="space-y-6">

      {/* Progressive reveal: kind (simple/variants) and type (físico/digital)
          are asked one at a time. Each answer collapses its two cards into a
          badge — sharing a layoutId with the chosen card so it visually morphs
          into place — making room for the next question. Once both are
          answered the rest of the step's content appears. */}
      <LayoutGroup id="options-step-choices">
        {/* Answered choices, as badges — click one to re-pick it in a drawer. */}
        {stage !== "pick-kind" && (
          <div className="flex flex-wrap items-center gap-2">
            <AnimatePresence initial={false}>
              {/* Exception: a badge that morphs into place from the chosen card (shared layoutId), so it needs motion.button */}
              <motion.button
                key="kind-badge"
                type="button"
                layoutId="choice-kind-card"
                transition={{
                  layout: prefersReducedMotion
                    ? { duration: 0 }
                    : { type: "spring", bounce: 0.35, duration: 0.5 },
                }}
                onClick={() => setEditingChoice("kind")}
                title={t("editChoiceTooltip")}
                className="inline-flex"
              >
                <Badge variant="secondary">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={hasVariants ? "variants" : "simple"}
                      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                      transition={{ duration: 0.15 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      {hasVariants ? <Layers className="h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}
                      {hasVariants ? t("withVariantsLabel") : t("simpleLabel")}
                    </motion.span>
                  </AnimatePresence>
                </Badge>
              </motion.button>

              {stage === "resolved" && (
                // Exception: same as the badge above (shared layoutId with the type card)
                <motion.button
                  key="type-badge"
                  type="button"
                  layoutId="choice-type-card"
                  transition={{
                    layout: prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", bounce: 0.35, duration: 0.5 },
                  }}
                  onClick={() => setEditingChoice("type")}
                  title={t("editChoiceTooltip")}
                  className="inline-flex"
                >
                  <Badge variant="secondary">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={isDigital ? "digital" : "physical"}
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.15 }}
                        className="inline-flex items-center gap-1.5"
                      >
                        {isDigital ? <FileDown className="h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}
                        {isDigital ? tType("digitalLabel") : tType("physicalLabel")}
                      </motion.span>
                    </AnimatePresence>
                  </Badge>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Active question — at most one at a time. */}
        <AnimatePresence mode="wait" initial={false}>
          {stage === "pick-kind" && (
            <motion.div
              key="kind-picker"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: prefersReducedMotion ? 0.1 : 0.25, ease: "easeOut" }}
            >
              <div className="flex items-center gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2.5 mb-4">
                <Info className="h-4 w-4 text-blue-500 shrink-0" />
                <Text size="xs" tone="info">{t("pickHint")}</Text>
              </div>
              <RadioGroup
                value={kindChoice ?? ""}
                onValueChange={handleSelectKind}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <RadioGroupItem value="simple" asChild>
                  <Item
                    rounded="none"
                    iconRounded="none"
                    hoverCorners
                    size="sm"
                    padding="sm"
                    animate
                    layoutId={!hasVariants ? "choice-kind-card" : undefined}
                    layout="horizontal"
                    icon={<Package className="h-5 w-5" />}
                    iconVariant="primary"
                    label={t("simpleLabel")}
                    description={t("simpleDescription")}
                    descriptionClassName="whitespace-pre-line overflow-visible"
                    interactive
                    hover="primary"
                    selected={kindChoice === "simple"}
                    className={kindChoice === "variants" ? "opacity-50" : undefined}
                    // Neither card starts selected (see kindChoice above), so every click is a
                    // real "" → value change and Radix's onValueChange always fires — but this
                    // explicit handler is kept as a safety net for re-clicking the same card.
                    onClick={() => handleSelectKind("simple")}
                  />
                </RadioGroupItem>
                <RadioGroupItem value="variants" asChild>
                  <Item
                    rounded="none"
                    iconRounded="none"
                    hoverCorners
                    size="sm"
                    padding="sm"
                    animate
                    layoutId={hasVariants ? "choice-kind-card" : undefined}
                    layout="horizontal"
                    icon={<Layers className="h-5 w-5" />}
                    iconVariant="primary"
                    label={t("withVariantsLabel")}
                    description={t("withVariantsDescription")}
                    descriptionClassName="whitespace-pre-line overflow-visible"
                    interactive
                    hover="primary"
                    selected={kindChoice === "variants"}
                    className={kindChoice === "simple" ? "opacity-50" : undefined}
                    onClick={() => handleSelectKind("variants")}
                  />
                </RadioGroupItem>
              </RadioGroup>
            </motion.div>
          )}

          {stage === "pick-type" && (
            <motion.div
              key="type-picker"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: prefersReducedMotion ? 0.1 : 0.25, ease: "easeOut" }}
            >
              {/* Físico / Digital choice — also silently defaults trackInventory, see handleTypeChange */}
              <div className="flex items-center gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2.5 mb-4">
                <Info className="h-4 w-4 text-blue-500 shrink-0" />
                <Text size="xs" tone="info">{t("pickHint")}</Text>
              </div>
              <RadioGroup
                value={typeChoice ?? ""}
                onValueChange={handleSelectType}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <RadioGroupItem value="physical" asChild>
                  <Item
                    rounded="none"
                    iconRounded="none"
                    hoverCorners
                    size="sm"
                    padding="sm"
                    animate
                    layoutId={!isDigital ? "choice-type-card" : undefined}
                    layout="horizontal"
                    icon={<Package className="size-5" />}
                    iconVariant="primary"
                    label={tType("physicalLabel")}
                    description={tType("physicalDescription")}
                    descriptionClassName="whitespace-pre-line overflow-visible"
                    interactive
                    hover="primary"
                    selected={typeChoice === "physical"}
                    className={typeChoice === "digital" ? "opacity-50" : undefined}
                    // Neither card starts selected (see typeChoice above) — kept as a
                    // safety net for re-clicking the same card, same as the kind picker.
                    onClick={() => handleSelectType("physical")}
                  />
                </RadioGroupItem>

                <RadioGroupItem value="digital" asChild>
                  <Item
                    rounded="none"
                    iconRounded="none"
                    hoverCorners
                    size="sm"
                    padding="sm"
                    animate
                    layoutId={isDigital ? "choice-type-card" : undefined}
                    layout="horizontal"
                    icon={<FileDown className="size-5" />}
                    iconVariant="primary"
                    label={tType("digitalLabel")}
                    description={tType("digitalDescription")}
                    descriptionClassName="whitespace-pre-line overflow-visible"
                    interactive
                    hover="primary"
                    selected={typeChoice === "digital"}
                    className={typeChoice === "physical" ? "opacity-50" : undefined}
                    onClick={() => handleSelectType("digital")}
                  />
                </RadioGroupItem>
              </RadioGroup>
            </motion.div>
          )}
        </AnimatePresence>
      </LayoutGroup>

      {/* Re-pick the kind from its badge */}
      <Dialog
        open={editingChoice === "kind"}
        onOpenChange={(open) => !open && setEditingChoice(null)}
        responsive="drawer-mobile"
        nested
      >
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{t("kindChoiceDrawerTitle")}</DialogTitle>
            <DialogDescription>{t("kindChoiceDrawerDescription")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <RadioGroup
              value={hasVariants ? "variants" : "simple"}
              onValueChange={handleEditKindSelect}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <RadioGroupItem value="simple" asChild>
                <Item
                  rounded="none"
                  iconRounded="none"
                  hoverCorners
                  size="sm"
                  padding="sm"
                  layout="horizontal"
                  icon={<Package className="h-5 w-5" />}
                  iconVariant="primary"
                  label={t("simpleLabel")}
                  description={t("simpleDescription")}
                  interactive
                  hover="primary"
                  selected={!hasVariants}
                  className={hasVariants ? "opacity-50" : undefined}
                  // Re-clicking the already-selected option otherwise does nothing
                  // (Radix doesn't fire onValueChange), leaving the drawer stuck open.
                  onClick={() => handleEditKindSelect("simple")}
                />
              </RadioGroupItem>
              <RadioGroupItem value="variants" asChild>
                <Item
                  rounded="none"
                  iconRounded="none"
                  hoverCorners
                  size="sm"
                  padding="sm"
                  layout="horizontal"
                  icon={<Layers className="h-5 w-5" />}
                  iconVariant="primary"
                  label={t("withVariantsLabel")}
                  description={t("withVariantsDescription")}
                  interactive
                  hover="primary"
                  selected={hasVariants}
                  className={!hasVariants ? "opacity-50" : undefined}
                  onClick={() => handleEditKindSelect("variants")}
                />
              </RadioGroupItem>
            </RadioGroup>
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Re-pick the type from its badge */}
      <Dialog
        open={editingChoice === "type"}
        onOpenChange={(open) => !open && setEditingChoice(null)}
        responsive="drawer-mobile"
        nested
      >
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{t("typeChoiceDrawerTitle")}</DialogTitle>
            <DialogDescription>{t("typeChoiceDrawerDescription")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <RadioGroup
              value={isDigital ? "digital" : "physical"}
              onValueChange={handleEditTypeSelect}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <RadioGroupItem value="physical" asChild>
                <Item
                  rounded="none"
                  iconRounded="none"
                  hoverCorners
                  size="sm"
                  padding="sm"
                  layout="horizontal"
                  icon={<Package className="size-5" />}
                  iconVariant="primary"
                  label={tType("physicalLabel")}
                  description={tType("physicalDescription")}
                  interactive
                  hover="primary"
                  selected={!isDigital}
                  className={isDigital ? "opacity-50" : undefined}
                  onClick={() => handleEditTypeSelect("physical")}
                />
              </RadioGroupItem>
              <RadioGroupItem value="digital" asChild>
                <Item
                  rounded="none"
                  iconRounded="none"
                  hoverCorners
                  size="sm"
                  padding="sm"
                  layout="horizontal"
                  icon={<FileDown className="size-5" />}
                  iconVariant="primary"
                  label={tType("digitalLabel")}
                  description={tType("digitalDescription")}
                  interactive
                  hover="primary"
                  selected={isDigital}
                  className={!isDigital ? "opacity-50" : undefined}
                  onClick={() => handleEditTypeSelect("digital")}
                />
              </RadioGroupItem>
            </RadioGroup>
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Simple product fields / Variants section — only once both choices are answered */}
      {stage === "resolved" && (
      <AnimatePresence mode="wait">
        {!hasVariants && (
          <motion.div
            key="simple"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-4"
          >
            <FormProvider {...simpleVariantMethods}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputField
                  name="price"
                  label={t("priceLabel")}
                  placeholder={t("pricePlaceholder")}
                  startIcon={<DollarSign />}
                  inputMode="decimal"
                  numericFilter="decimal"
                  isRequired
                  autoFocus
                />
                <div className="flex flex-col gap-2">
                  {simpleHasStock ? (
                    // Existing stock: read-only, changed per branch with "Ajustar stock"
                    <InputField
                      label={t("stockLabel")}
                      placeholder="0"
                      value={String(simpleCurrentStock ?? 0)}
                      readOnly
                      startIcon={<Boxes />}
                      tooltip={expiryLocksStock ? t("stockExpiryManagedTooltip") : t("stockAdjustTooltip")}
                      description={!expiryLocksStock && !canManageStock ? t("stockAdjustNoPermission") : undefined}
                      endIcon={renderSimpleUnlimitedToggle()}
                    />
                  ) : (
                    <InputField
                      name="stock"
                      label={t("stockLabel")}
                      placeholder="0"
                      startIcon={<Boxes />}
                      inputMode="numeric"
                      numericFilter="integer"
                      disabled={expiryLocksStock || !trackInventory}
                      tooltip={expiryLocksStock ? t("stockExpiryManagedTooltip") : undefined}
                      endIcon={renderSimpleUnlimitedToggle()}
                    />
                  )}
                  {simpleHasStock && !expiryLocksStock && canManageStock && simpleVariant.id && stockAdjust && (
                    <div>
                      <FormStockAdjustButton
                        variantId={simpleVariant.id}
                        storeId={stockAdjust.storeId}
                        rows={stockRowsOf(simpleVariant.id)}
                        onAdjusted={(_variantId, adjustment) => {
                          const rows = stockRowsOf(simpleVariant.id!);
                          const next = rows.some((row) => row.branchId === adjustment.branchId)
                            ? rows.map((row) => (row.branchId === adjustment.branchId ? adjustment : row))
                            : [...rows, adjustment];
                          setStockOverrides((previous) => ({ ...previous, [simpleVariant.id!]: next }));
                          simpleVariantMethods.setValue("totalStock", totalOf(next), { shouldDirty: true });
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
              {initialStockBranchField}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputField
                  name="sku"
                  label={t("skuLabel")}
                  placeholder={t("skuPlaceholder")}
                  startIcon={<Hash />}
                  tooltip={t("skuTooltip")}
                />
                <InputField
                  name="barcode"
                  label={t("barcodeLabel")}
                  placeholder={t("barcodePlaceholder")}
                  startIcon={<ScanLine />}
                  tooltip={t("barcodeTooltip")}
                  endIcon={
                    <BarcodeScannerButton
                      onScan={(code) => simpleVariantMethods.setValue('barcode', code)}
                    />
                  }
                />
              </div>
            </FormProvider>

            {/* Físico / Digital detail fields — simple product only; for
                variant products these are set later, per variant. */}
            <AnimatePresence mode="wait">
              {!isDigital && physical && (
                <motion.div
                  key="physical-details"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <NumberField
                        label={tType("weightLabel")}
                        placeholder="0.00"
                        prefix={<Weight className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                        value={physical.weight}
                        controlledOnChange={(val) => handlePhysicalChange("weight", val)}
                        unitSelect={{
                          value: physical.weightUnit,
                          options: WEIGHT_UNIT_OPTIONS,
                          ariaLabel: tForm("unitAriaLabel"),
                          onValueChange: (value) => handlePhysicalChange("weightUnit", value),
                        }}
                      />

                      <NumberField
                        label={tType("widthLabel")}
                        placeholder="0.00"
                        prefix={<ArrowLeftRight className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                        value={physical.width}
                        controlledOnChange={(val) => handlePhysicalChange("width", val)}
                        unitSelect={{
                          value: physical.widthUnit,
                          options: DIMENSION_UNIT_OPTIONS,
                          ariaLabel: tForm("unitAriaLabel"),
                          onValueChange: (value) => handlePhysicalChange("widthUnit", value),
                        }}
                      />

                      <NumberField
                        label={tType("heightLabel")}
                        placeholder="0.00"
                        prefix={<ArrowUpDown className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                        value={physical.height}
                        controlledOnChange={(val) => handlePhysicalChange("height", val)}
                        unitSelect={{
                          value: physical.heightUnit,
                          options: DIMENSION_UNIT_OPTIONS,
                          ariaLabel: tForm("unitAriaLabel"),
                          onValueChange: (value) => handlePhysicalChange("heightUnit", value),
                        }}
                      />

                      <NumberField
                        label={tType("depthLabel")}
                        placeholder="0.00"
                        prefix={<Box className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                        value={physical.depth}
                        controlledOnChange={(val) => handlePhysicalChange("depth", val)}
                        unitSelect={{
                          value: physical.depthUnit,
                          options: DIMENSION_UNIT_OPTIONS,
                          ariaLabel: tForm("unitAriaLabel"),
                          onValueChange: (value) => handlePhysicalChange("depthUnit", value),
                        }}
                      />
                    </div>
                  </>
                </motion.div>
              )}

              {isDigital && digital && (
                <motion.div
                  key="digital-details"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <FormProvider {...digitalMethods}>
                    <InputField
                      name="downloadUrl"
                      label={tType("downloadUrlLabel")}
                      placeholder={tType("downloadUrlPlaceholder")}
                      type="url"
                      startIcon={<LinkIcon />}
                      tooltip={tType("downloadUrlTooltip")}
                      onChange={(e) => handleDigitalChange("downloadUrl", e.target.value)}
                    />

                    <div className="grid grid-cols-2 gap-4">
                      <InputField
                        name="fileName"
                        label={tType("fileNameLabel")}
                        placeholder={tType("fileNamePlaceholder")}
                        startIcon={<FileText />}
                        onChange={(e) => handleDigitalChange("fileName", e.target.value)}
                      />
                      <InputField
                        name="fileType"
                        label={tType("fileTypeLabel")}
                        placeholder={tType("fileTypePlaceholder")}
                        startIcon={<Layers />}
                        tooltip={tType("fileTypeTooltip")}
                        onChange={(e) => handleDigitalChange("fileType", e.target.value)}
                      />
                    </div>

                    <InputField
                      name="fileSize"
                      label={tType("fileSizeLabel")}
                      placeholder="0"
                      startIcon={<HardDrive />}
                      endText="MB"
                      inputMode="decimal"
                      numericFilter="decimal"
                      onChange={(e) => handleDigitalChange("fileSize", e.target.value.trim() === "" ? 0 : Number(e.target.value))}
                    />

                    <InputField
                      name="downloadLimit"
                      label={tType("downloadLimitLabel")}
                      placeholder={tType("downloadLimitPlaceholder")}
                      startIcon={<Download />}
                      inputMode="numeric"
                      numericFilter="integer"
                      description={tType("downloadLimitDescription")}
                      onChange={(e) => handleDigitalChange("downloadLimit", e.target.value.trim() === "" ? null : Number(e.target.value))}
                    />
                  </FormProvider>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {hasVariants && (
          <motion.div
            key="variants"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-6"
          >
            {/* Options Section — a compact list; naming/values happen in the drawer below */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">{t("optionsTitle")}</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddOption}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {t("addOption")}
                </Button>
              </div>
              <Text size="xs">{t("optionsHint")}</Text>

              <AnimatePresence>
                {options.length === 0 && (
                  <motion.p
                    key="empty-options"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="text-center text-sm text-muted-foreground py-4 border rounded-lg"
                  >
                    {t("noOptions")}
                  </motion.p>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {options.length > 0 && (
                  <motion.div
                    key="options-list"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    className="flex flex-col gap-2"
                  >
                    {options.map((option) => (
                      <Item
                        rounded="none"
                        iconRounded="none"
                        hoverCorners
                        size="sm"
                        padding="sm"
                        key={option.id}
                        layout="horizontal"
                        icon={<Tag className="h-4 w-4" />}
                        iconVariant="primary"
                        label={option.name || t("newOption")}
                        description={t("valuesCount", { count: option.values.length })}
                        interactive
                        hover="primary"
                        onClick={() => handleEditOption(option)}
                        suffix={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("removeOption")}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveOption(option.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        }
                      />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Add/edit option drawer — nested inside this already-open
                drawer-mobile dialog (vaul NestedRoot), same pattern as the
                barcode scanner/manual-entry dialogs in step 1. */}
            <Dialog
              open={!!draftOption}
              onOpenChange={(open) => !open && handleCloseOptionDialog()}
              responsive="drawer-mobile"
              nested
            >
              <DialogContent size="md">
                <DialogHeader>
                  <DialogTitle>
                    {isNewOption ? t("newOptionTitle") : t("editOptionTitle")}
                  </DialogTitle>
                  <DialogDescription>{t("optionDialogDescription")}</DialogDescription>
                </DialogHeader>
                <DialogBody>

                  {draftOption && (
                    <div key={draftOption.id} className="space-y-4">
                      <AttributeNameCombobox
                        storeId={storeId}
                        value={draftOption.name}
                        onChange={handleUpdateDraftName}
                        label={t("optionNameLabel")}
                        placeholder={t("optionNamePlaceholder")}
                        tooltip={t("optionNameTooltip")}
                        autoFocus
                      />
                      <Text size="caption" className="-mt-2">{t("optionNameHint")}</Text>

                      {/* Values — tag input */}
                      <div className="space-y-1.5">
                        {/* Native label on purpose: it names the chips input below (the tag input has no global field) */}
                        <label htmlFor={`tag-input-${draftOption.id}`} className="text-sm font-medium">{t("valuesLabel")}</label>
                        <div
                          className="flex flex-wrap items-center gap-1.5 min-h-10 px-3 py-2 rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring cursor-text"
                          onClick={() => document.getElementById(`tag-input-${draftOption.id}`)?.focus()}
                        >
                          <AnimatePresence initial={false}>
                            {draftOption.values.map((value) => (
                              <motion.span
                                key={value.id}
                                initial={{ opacity: 0, scale: 0.85 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.85 }}
                                transition={{ duration: 0.1 }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-sm font-medium shrink-0"
                              >
                                {value.value}
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={(e) => { e.stopPropagation(); handleRemoveDraftValue(value.id); }}
                                  className="size-4 text-primary! hover:text-destructive!"
                                  aria-label={`Eliminar ${value.value}`}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </motion.span>
                            ))}
                          </AnimatePresence>
                          <input
                            id={`tag-input-${draftOption.id}`}
                            type="text"
                            value={tagInputs[draftOption.id] ?? ""}
                            onChange={(e) => setTagInputs((prev) => ({ ...prev, [draftOption.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === ",") {
                                e.preventDefault();
                                handleConfirmDraftTagValue((tagInputs[draftOption.id] ?? "").replace(/,+$/, ""));
                              } else if (e.key === "Backspace" && !tagInputs[draftOption.id] && draftOption.values.length > 0) {
                                handleRemoveDraftValue(draftOption.values[draftOption.values.length - 1].id);
                              }
                            }}
                            onBlur={() => handleConfirmDraftTagValue(tagInputs[draftOption.id] ?? "")}
                            placeholder={draftOption.values.length === 0 ? t("valuePlaceholder") : ""}
                            className="flex-1 min-w-20 outline-none bg-transparent text-sm placeholder:text-muted-foreground"
                          />
                        </div>
                        <Text size="caption">{t("valueHint")}</Text>
                        {draftNewVariantsCount > 0 && (
                          <Text size="caption" tone="foreground" weight="medium">{t("valuesImpact", { count: draftNewVariantsCount })}</Text>
                        )}
                        {draftReplacesVariants && (
                          <Text role="alert" size="caption" tone="destructive">{t("optionReplacesVariants")}</Text>
                        )}
                      </div>
                    </div>
                  )}

                  {/* "Remove option" is a secondary red action: on the left (its own full-width row on a phone) */}
                  <DialogFooter
                    start={
                      isExistingOption ? (
                        <ActionButton
                          action="delete"
                          label={t("removeOption")}
                          onClick={() => {
                            if (draftOption) handleRemoveOption(draftOption.id);
                            setDraftOption(null);
                          }}
                        />
                      ) : undefined
                    }
                  >
                    <CancelButton label={t("cancelButton")} onClick={handleCloseOptionDialog} />
                    <ActionButton action="save" label={t("saveButton")} onClick={handleSaveOption} />
                  </DialogFooter>
                </DialogBody>
              </DialogContent>
            </Dialog>

            {/* Add one variant on its own — same nested-dialog pattern as the option editor. */}
            <AddVariantDialog
              open={addVariantOpen}
              onOpenChange={setAddVariantOpen}
              state={{ options, variants: variantsList, removedCombinations }}
              trackInventory={trackInventory}
              onConfirm={handleAddVariantConfirm}
            />

            {/* Per-variant lote drawer — same nested-drawer pattern as the
                option editor above. */}
            <Dialog
              open={!!editingBatchVariant}
              onOpenChange={(open) => !open && setEditingBatchVariantId(null)}
              responsive="drawer-mobile"
              nested
            >
              <DialogContent size="md">
                <DialogHeader>
                  <DialogTitle>
                    {t("variantBatchDrawerTitle", { variant: editingBatchVariant?.attributeCombination ?? "" })}
                  </DialogTitle>
                  <DialogDescription>{t("variantBatchDrawerDescription")}</DialogDescription>
                </DialogHeader>
                <DialogBody>

                  {editingBatchVariant && (
                    <div key={editingBatchVariant.id} className="space-y-4">
                      <SelectField
                        label={tConfig("initialBatchBranchLabel")}
                        value={editingBatchVariant.initialBatch?.branchId ?? ""}
                        onChange={(val) => updateVariantInitialBatch(editingBatchVariant.id, { branchId: val })}
                        placeholder={tConfig("initialBatchBranchPlaceholder")}
                        options={branches.map((b) => ({ value: b.id, label: b.name }))}
                      />

                      <InputField
                        label={tConfig("initialBatchExpiryLabel")}
                        placeholder=""
                        type="date"
                        startIcon={<CalendarDays />}
                        value={editingBatchVariant.initialBatch?.expiryDate ?? ""}
                        onChange={(e) => updateVariantInitialBatch(editingBatchVariant.id, { expiryDate: e.target.value || null })}
                      />

                      <InputField
                        label={tConfig("initialBatchCodeLabel")}
                        startIcon={<Hash />}
                        placeholder={tConfig("initialBatchCodePlaceholder")}
                        value={editingBatchVariant.initialBatch?.batchCode ?? ""}
                        onChange={(e) => updateVariantInitialBatch(editingBatchVariant.id, { batchCode: e.target.value || null })}
                      />

                      {variantsList.filter((v) => v.id !== editingBatchVariant.id && v.trackInventory && (v.stock ?? 0) > 0).length > 0 && (
                        <div className="space-y-1.5 border-t pt-4">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full"
                            disabled={!editingBatchVariant.initialBatch?.branchId || !editingBatchVariant.initialBatch?.expiryDate}
                            onClick={() => handleCopyBatchToAll(editingBatchVariant.id)}
                          >
                            <CalendarClock className="h-3.5 w-3.5 mr-1.5" />
                            {t("copyBatchToAll")}
                          </Button>
                          <Text size="caption">{t("copyBatchToAllHint")}</Text>
                        </div>
                      )}
                    </div>
                  )}

                  <DialogFooter>
                    <ActionButton action="done" label={t("doneButton")} onClick={() => setEditingBatchVariantId(null)} />
                  </DialogFooter>
                </DialogBody>
              </DialogContent>
            </Dialog>

            {/* Variants Table */}
            <AnimatePresence>
              {(variantsList.length > 0 || removedCombinations.length > 0) && (
                <motion.div
                  key="variants-table"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-medium">
                      {t("variantsTitle", { count: variantsList.length })}
                    </h3>
                    <div className="flex items-center gap-3">
                      <span className={`text-sm ${pricedVariantsCount === variantsList.length ? "text-emerald-500" : "text-muted-foreground"}`}>
                        {t("variantsPricedCount", { priced: pricedVariantsCount, total: variantsList.length })}
                      </span>
                      <Button type="button" variant="outline" size="sm" onClick={() => setAddVariantOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        {t("addVariant")}
                      </Button>
                    </div>
                  </div>

                  {initialStockBranchField && <div className="max-w-sm">{initialStockBranchField}</div>}

                  {variantsList.length === 0 && (
                    <Text size="xs" align="center" className="py-4 border rounded-lg">{t("variantsEmpty")}</Text>
                  )}

                  {/* Mobile: stacked cards — an HTML table forces horizontal
                      scrolling at this width, which hides the Stock field and
                      delete button off-screen. */}
                  <div className="flex flex-col gap-3 sm:hidden">
                    {variantsList.map((variant) => (
                      <div
                        key={variant.id}
                        className={`border rounded-lg p-3 space-y-3 ${!variant.price || variant.price <= 0 ? "border-destructive/40" : ""}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm min-w-0 truncate">
                            {variant.attributeCombination}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            tooltip={t("removeVariant")}
                            aria-label={t("removeVariant")}
                            onClick={() => handleRemoveVariant(variant.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                        {isEditing && expiryLocksStock ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm text-muted-foreground">
                              {formatCurrency(variant.price)} · {variant.trackInventory ? variant.totalStock ?? 0 : "∞"}
                            </span>
                            {renderVariantDetailLink(variant)}
                          </div>
                        ) : (
                          <>
                            {renderVariantPriceField(variant, true)}
                            {renderVariantStockCell(variant, true)}
                            {renderVariantBatchButton(variant)}
                          </>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop: table — there's room for columns here. */}
                  <div className={variantsList.length === 0 ? "hidden" : "hidden sm:block border rounded-lg overflow-x-auto"}>
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left p-3">{t("variantColumnVariant")}</th>
                          <th className="text-left p-3 after:content-['*'] after:text-destructive after:ml-0.5">{t("variantColumnPrice")}</th>
                          <th className="text-left p-3">{t("variantColumnStock")}</th>
                          <th className="p-3" />
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {variantsList.map((variant) => (
                          <tr key={variant.id}>
                            <td className="p-3 font-medium">
                              {variant.attributeCombination}
                            </td>
                            {isEditing && expiryLocksStock ? (
                              <>
                                <td className="p-3 text-muted-foreground">
                                  {formatCurrency(variant.price)}
                                </td>
                                <td className="p-3 text-muted-foreground">
                                  {variant.trackInventory ? variant.totalStock ?? 0 : "∞"}
                                </td>
                                <td className="p-3">
                                  <div className="flex items-center gap-1.5">
                                    {renderVariantDetailLink(variant)}
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      tooltip={t("removeVariant")}
                                      aria-label={t("removeVariant")}
                                      onClick={() => handleRemoveVariant(variant.id)}
                                    >
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className={`p-3 align-baseline ${!variant.price || variant.price <= 0 ? "bg-destructive/5" : ""}`}>
                                  {renderVariantPriceField(variant, false)}
                                </td>
                                <td className="p-3">
                                  {renderVariantStockCell(variant, false)}
                                </td>
                                <td className="p-3">
                                  <div className="flex items-center gap-1.5">
                                    {renderVariantBatchButton(variant)}
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      tooltip={t("removeVariant")}
                                      aria-label={t("removeVariant")}
                                      onClick={() => handleRemoveVariant(variant.id)}
                                    >
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {variantsList.some((v) => !v.price || v.price <= 0) && (
                    <Text as="div" size="xs" tone="destructive" className="flex items-center gap-2">
                      <AlertCircle className="size-4 shrink-0" />
                      <span>{t("variantPriceRequired")}</span>
                    </Text>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      )}

      {/* Control de vencimientos — hidden entirely for digital products.
          Always at the end: by this point físico/digital is already decided,
          and gated behind "resolved" since isDigital isn't meaningfully
          decided until then. */}
      {stage === "resolved" && !isDigital && (() => {
        // Locked (can't turn off) once there's real stock committed to
        // batches — flipping tracksExpiry off would freeze those batches,
        // desynced from VariantInventory forever. The backend already blocks
        // the save regardless (update-full-product.data.ts); this just saves
        // the round trip. See docs/product-edit-variants.md decisión 1.
        const tracksExpiryLocked = isEditing && tracksExpiry && activeBatchQuantitySum > 0;
        return (
        <div className="space-y-3">
          <Item
            rounded="none"
            iconRounded="none"
            size="sm"
            layout="horizontal"
            icon={<CalendarClock className="h-5 w-5" />}
            iconVariant="primary"
            label={tConfig("tracksExpiryLabel")}
            description={tConfig("tracksExpiryDescription")}
            descriptionClassName="whitespace-normal overflow-visible"
            interactive={!tracksExpiryLocked}
            hover="primary"
            className={tracksExpiryLocked ? "opacity-60 cursor-not-allowed" : undefined}
            tooltip={tracksExpiryLocked ? tConfig("tracksExpiryLockedTooltip") : undefined}
            onClick={tracksExpiryLocked ? undefined : () => handleTracksExpiryToggle(!tracksExpiry)}
            suffix={
              // Decorative: the whole row is the control (it toggles on click), so this switch is not focusable or announced
              <Switch
                checked={tracksExpiry}
                size="sm"
                disabled={tracksExpiryLocked}
                className="pointer-events-none"
                tabIndex={-1}
                aria-hidden
              />
            }
          />

          {/* Variant products manage their lotes per-variant from Vencimientos,
              not from this step — point there instead of repeating the simple
              product's "Lote inicial" form. */}
          {/* Editing a product that does not track expiry yet: this switch saves nothing. Point to the detail page,
              where tracking is turned on and the existing stock is loaded as lots. */}
          {expiryPendingActivation && tracksExpiry && (
            <BaseSurface variant="warning" padding="sm" role="status">
              <div className="flex flex-col gap-1 min-w-0">
                <Text size="caption" tone="warning">
                  {t("expiryActivateFromDetail")}
                </Text>
                {productId && (
                  <Link
                    href={`/${locale}/stores/${subdomain}/products/${productId}?${PRODUCT_DETAIL_TAB_PARAM}=${PRODUCT_DETAIL_TABS.BATCHES}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline w-fit"
                  >
                    <ExternalLink className="size-3" />
                    {t("expiryActivateFromDetailLink")}
                  </Link>
                )}
              </div>
            </BaseSurface>
          )}

          {hasVariants && tracksExpiry && !expiryPendingActivation && (
            <div className="flex items-start gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2.5">
              <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <div className="flex flex-col gap-1 min-w-0">
                <Text size="caption" tone="info">
                  {t("expiryVariantsNotice")}
                </Text>
                <Link
                  href={`/${locale}/stores/${subdomain}/products/expiry`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline w-fit"
                >
                  <ExternalLink className="size-3" />
                  {t("expiryManageLink")}
                </Link>
              </div>
            </div>
          )}

          {/* Already has real lotes (editing, locked) — no "Lote inicial" form
              to fill, that's for declaring the very first one. Just point at
              Vencimientos, reusing the same explanation as the switch's tooltip. */}
          {!hasVariants && tracksExpiry && tracksExpiryLocked && (
            <div className="flex items-start gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/5 px-3 py-2.5">
              <AlertCircle className="h-4 w-4 text-yellow-500 mt-0.5 shrink-0" />
              <div className="flex flex-col gap-1 min-w-0">
                <Text size="caption" tone="warning">
                  {tConfig("tracksExpiryLockedTooltip")}
                </Text>
                <Link
                  href={`/${locale}/stores/${subdomain}/products/expiry`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline w-fit"
                >
                  <ExternalLink className="size-3" />
                  {t("expiryManageLink")}
                </Link>
              </div>
            </div>
          )}

          {!hasVariants && tracksExpiry && !tracksExpiryLocked && !expiryPendingActivation && (
            <div className="flex flex-col gap-1.5">
              <Link
                href={`/${locale}/stores/${subdomain}/products/expiry`}
                target="_blank"
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline w-fit"
              >
                <ExternalLink className="size-3.5" />
                {t("expiryManageLink")}
              </Link>
              {isEditing && simpleCurrentStock != null && simpleCurrentStock !== activeBatchQuantitySum && (
                <Text size="caption" tone="warning" className="flex items-center gap-1.5">
                  <AlertCircle className="size-3.5 shrink-0" />
                  {t("expiryStockWarning", { stock: simpleCurrentStock ?? 0, batches: activeBatchQuantitySum })}
                </Text>
              )}
            </div>
          )}

          {/* Lote inicial — not optional once vencimiento is on: turn the
              switch off instead of leaving this empty. Simple product only
              in this phase; variant products manage lotes from Vencimientos.
              Hidden once real lotes already exist (editing, locked) — this
              form is only for declaring the very first one. */}
          <AnimatePresence>
            {!hasVariants && tracksExpiry && !tracksExpiryLocked && !expiryPendingActivation && (
              <motion.div
                key="initial-batch"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <div className="border rounded-lg p-4 space-y-4">
                  <Text size="xs" tone="inherit" weight="medium">{tConfig("initialBatchTitle")}</Text>
                  <Text size="caption">{tConfig("initialBatchDescription")}</Text>

                  <div className="grid grid-cols-2 gap-3">
                    <SelectField
                      label={tConfig("initialBatchBranchLabel")}
                      value={initialBatch?.branchId ?? ""}
                      onChange={(val) => updateInitialBatch({ branchId: val })}
                      placeholder={tConfig("initialBatchBranchPlaceholder")}
                      options={branches.map((b) => ({ value: b.id, label: b.name }))}
                    />
                    <InputField
                      value={initialBatch?.quantity == null ? "" : String(initialBatch.quantity)}
                      onChange={(e) => updateInitialBatch({ quantity: e.target.value.trim() === "" ? null : Number(e.target.value) })}
                      label={tConfig("initialBatchQuantityLabel")}
                      placeholder="0"
                      startIcon={<Boxes />}
                      inputMode="numeric"
                      numericFilter="integer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label={tConfig("initialBatchExpiryLabel")}
                      placeholder=""
                      type="date"
                      startIcon={<CalendarDays />}
                      value={initialBatch?.expiryDate ?? ""}
                      onChange={(e) => handleExpiryDateChange(e.target.value)}
                    />
                    <InputField
                      label={tConfig("initialBatchCodeLabel")}
                      startIcon={<Hash />}
                      placeholder={tConfig("initialBatchCodePlaceholder")}
                      value={initialBatch?.batchCode ?? ""}
                      onChange={(e) => handleBatchCodeChange(e.target.value)}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        );
      })()}
    </div>
  );
}
