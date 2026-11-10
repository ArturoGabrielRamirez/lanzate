import { describe, it, expect, beforeAll, afterAll, setDefaultTimeout } from 'bun:test';

// Each test hits a remote Supabase DB with 15-20 queries — 5s default is insufficient.
setDefaultTimeout(30000);
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service';
import type { PosOrderInput } from '@/features/sales/types';
import { prisma } from '@/lib/prisma';

const testUserEmail = 'pos-order-test@example.com';
let testUserId: string;
let testStoreId: string;
let testBranchId: string;
let testProductId: string;
let testProductIdWithTracking: string;
let testVariantId: string;
let testVariantId1: string;
let testVariantId2: string;

beforeAll(async () => {
  // Cleanup FIRST (reverse dependency order) - V4 includes new models
  await prisma.inventoryMovement.deleteMany({
    where: { branch: { store: { owner: { email: testUserEmail } } } },
  });
  await prisma.orderEvent.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  });
  await prisma.orderItem.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  });
  await prisma.orderFulfillment.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  });
  await prisma.order.deleteMany({
    where: { user: { email: testUserEmail } },
  });
  await prisma.variantInventory.deleteMany({
    where: { variant: { product: { store: { owner: { email: testUserEmail } } } } },
  });
  await prisma.productVariant.deleteMany({
    where: { product: { store: { owner: { email: testUserEmail } } } },
  });
  await prisma.product.deleteMany({
    where: { store: { owner: { email: testUserEmail } } },
  });
  await prisma.branch.deleteMany({
    where: { store: { owner: { email: testUserEmail } } },
  });
  await prisma.store.deleteMany({
    where: { owner: { email: testUserEmail } },
  });
  await prisma.user.deleteMany({
    where: { email: testUserEmail },
  });

  // Create test data
  const user = await prisma.user.create({
    data: { email: testUserEmail, username: 'postest', supabaseId: 'pos-test-id' },
  });
  testUserId = user.id;

  const store = await prisma.store.create({
    data: { name: 'Test Store', subdomain: 'test-pos', ownerId: user.id },
  });
  testStoreId = store.id;

  const branch = await prisma.branch.create({
    data: { name: 'Main Branch', storeId: store.id, isMain: true },
  });
  testBranchId = branch.id;

  // The POS server only accepts payment methods enabled for the branch.
  await prisma.branchPaymentMethod.create({
    data: { branchId: branch.id, method: 'CASH' },
  });

  const product = await prisma.product.create({
    data: { status: 'ACTIVE',
      name: 'Test Product',
      slug: 'test-product',
      storeId: store.id,
      trackInventory: true,
    },
  });
  testProductId = product.id;

  const productWithTracking = await prisma.product.create({
    data: { status: 'ACTIVE',
      name: 'Test Product With Tracking',
      slug: 'test-product-tracking',
      storeId: store.id,
      trackInventory: true,
    },
  });
  testProductIdWithTracking = productWithTracking.id;

  const variant = await prisma.productVariant.create({
    data: { sku: 'TEST-001', price: 10.00, productId: product.id, storeId: product.storeId },
  });
  testVariantId = variant.id;

  const variant1 = await prisma.productVariant.create({
    data: { sku: 'TEST-002', price: 10.00, productId: product.id, storeId: product.storeId },
  });
  testVariantId1 = variant1.id;

  const variant2 = await prisma.productVariant.create({
    data: { sku: 'TEST-003', price: 25.50, productId: product.id, storeId: product.storeId },
  });
  testVariantId2 = variant2.id;

  await prisma.variantInventory.create({
    data: { variantId: variant.id, branchId: branch.id, quantity: 100 },
  });

  await prisma.variantInventory.create({
    data: { variantId: variant1.id, branchId: branch.id, quantity: 100 },
  });

  await prisma.variantInventory.create({
    data: { variantId: variant2.id, branchId: branch.id, quantity: 100 },
  });
});

afterAll(async () => {
  // Cleanup in REVERSE order (same as beforeAll)
  await prisma.inventoryMovement.deleteMany({
    where: { branch: { store: { owner: { email: testUserEmail } } } },
  });
  await prisma.orderEvent.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  });
  await prisma.orderItem.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  });
  await prisma.orderFulfillment.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  });
  await prisma.order.deleteMany({
    where: { user: { email: testUserEmail } },
  });
  await prisma.variantInventory.deleteMany({
    where: { variant: { product: { store: { owner: { email: testUserEmail } } } } },
  });
  await prisma.productVariant.deleteMany({
    where: { product: { store: { owner: { email: testUserEmail } } } },
  });
  await prisma.product.deleteMany({
    where: { store: { owner: { email: testUserEmail } } },
  });
  await prisma.branch.deleteMany({
    where: { store: { owner: { email: testUserEmail } } },
  });
  await prisma.store.deleteMany({
    where: { owner: { email: testUserEmail } },
  });
  await prisma.user.deleteMany({
    where: { email: testUserEmail },
  });
});

describe('createPosOrderData - V4', () => {
  it('should create order with v4 fields', async () => {
    const input: PosOrderInput = {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [
        { variantId: testVariantId1, productId: testProductId, quantity: 2, price: 10.00 },
      ],
      clientReferenceId: 'test-uuid-001', // NEW v4 field
      posDeviceId: 'pos-device-1', // NEW v4 field
    };

    const result = await createPosOrderService(testUserId, input);

    // V4 assertions — default checkoutMode is PAID, so order completes immediately
    expect(result.orderId).toBeDefined();
    expect(result.saleNumber).toBe(1);
    expect(result.lifecycleStatus).toBe('COMPLETED'); // PAID + fulfillment COMPLETED → lifecycle COMPLETED
    expect(result.paymentStatus).toBe('PAID'); // default PAID mode creates CASH payment

    // Verify Order v4 fields
    const order = await prisma.order.findUnique({ where: { id: result.orderId } });
    expect(order?.channel).toBe('POS');
    expect(order?.clientReferenceId).toBe('test-uuid-001');
    expect(order?.lifecycleStatus).toBe('COMPLETED');
    expect(order?.paymentStatus).toBe('PAID');
    expect(order?.placedAt).toBeDefined();

    // Verify OrderPayment created (default CASH)
    const payment = await prisma.orderPayment.findFirst({ where: { orderId: result.orderId } });
    expect(payment?.method).toBe('CASH');
    expect(payment?.status).toBe('CAPTURED');

    // Verify OrderFulfillment created
    const fulfillment = await prisma.orderFulfillment.findFirst({
      where: { orderId: result.orderId },
    });
    expect(fulfillment).toBeDefined();
    expect(fulfillment?.type).toBe('PICKUP');
    expect(fulfillment?.status).toBe('COMPLETED');
    expect(fulfillment?.pickupStatus).toBe('PICKED_UP');

    // Verify OrderEvent created
    const event = await prisma.orderEvent.findFirst({
      where: { orderId: result.orderId, type: 'CREATED' },
    });
    expect(event).toBeDefined();
    expect(event?.metadata).toBeDefined();

    // Verify InventoryMovement created
    const movement = await prisma.inventoryMovement.findFirst({
      where: { orderId: result.orderId, type: 'SALE_DEDUCT' },
    });
    expect(movement).toBeDefined();
    expect(movement?.quantityDelta).toBe(-2);

    // Verify OrderItem snapshots
    const orderItem = await prisma.orderItem.findFirst({
      where: { orderId: result.orderId },
    });
    expect(orderItem?.productNameSnapshot).toBe('Test Product');
    expect(orderItem?.fulfillmentId).toBe(fulfillment?.id);
    expect(orderItem?.currency).toBe('ARS');
    expect(orderItem?.lineSubtotal).toBeDefined();
  });

  it('should enforce offline idempotency', async () => {
    const clientRef = 'dup-idem-test';
    const input: PosOrderInput = {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: testVariantId1, productId: testProductId, quantity: 1, price: 10 }],
      clientReferenceId: clientRef,
    };

    // Create first order — should succeed
    const result = await createPosOrderService(testUserId, input);
    expect(result.orderId).toBeDefined();

    // Verify clientReferenceId was stored
    const order = await prisma.order.findUnique({ where: { id: result.orderId } });
    expect(order?.clientReferenceId).toBe(clientRef);

    // Verify the unique constraint prevents a duplicate insert via direct Prisma create.
    // We use prisma.order.create directly (outside createPosOrderData) because
    // prisma.$transaction can hang when a unique-conflict row exists (PgBouncer interaction).
    let caughtCode: string | undefined;
    try {
      await prisma.order.create({
        data: {
          userId: testUserId,
          storeId: testStoreId,
          branchId: testBranchId,
          channel: 'POS',
          saleNumber: 99999,
          clientReferenceId: clientRef,
          currency: 'ARS',
          subtotal: 10,
          total: 10,
          lifecycleStatus: 'OPEN',
          paymentStatus: 'UNPAID',
          createdByUserId: testUserId,
          placedAt: new Date(),
        },
      });
    } catch (e: any) {
      caughtCode = e.code;
    }
    expect(caughtCode).toBe('P2002');
  });

  it('should deduct stock when trackInventory is true', async () => {
    // Setup: Create variant with trackInventory = true and initial stock = 10
    const variant = await prisma.productVariant.create({
      data: {
        sku: 'TEST-SKU-001',
        price: 10.00,
        product: {
          connect: { id: testProductIdWithTracking },
        },
        store: { connect: { id: testStoreId } },
      },
    });

    await prisma.variantInventory.create({
      data: {
        variantId: variant.id,
        branchId: testBranchId,
        quantity: 10,
      },
    });

    // Create order with quantity 3
    await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: variant.id, productId: testProductIdWithTracking, quantity: 3, price: 10 }],
    });

    // Verify stock deducted
    const inventory = await prisma.variantInventory.findUnique({
      where: { variantId_branchId: { variantId: variant.id, branchId: testBranchId } },
    });
    expect(inventory?.quantity).toBe(7); // 10 - 3
  });

  it('should rollback transaction on stock validation failure', async () => {
    // Setup: Variant with insufficient stock
    const variant = await prisma.productVariant.create({
      data: { sku: 'LOW-STOCK', price: 10, product: { connect: { id: testProductIdWithTracking } }, store: { connect: { id: testStoreId } } },
    });

    await prisma.variantInventory.create({
      data: { variantId: variant.id, branchId: testBranchId, quantity: 2 },
    });

    // Count orders before attempt
    const ordersBefore = await prisma.order.findMany({ where: { userId: testUserId } });

    // Try to order quantity 5 (should fail)
    try {
      await createPosOrderService(testUserId, {
        storeId: testStoreId,
        branchId: testBranchId,
        items: [{ variantId: variant.id, productId: testProductIdWithTracking, quantity: 5, price: 10 }],
      });
      throw new Error('Should have thrown insufficient stock error');
    } catch (error) {
      // Point 11: an i18n key with product/available/reserved values for the cashier
      expect((error as Error).message).toBe('errors.order.insufficientStock');
    }

    // Verify NO new Order was created (rollback)
    const ordersAfter = await prisma.order.findMany({ where: { userId: testUserId } });
    expect(ordersAfter.length).toBe(ordersBefore.length);
  });

  it('should use DB prices, not client-provided prices', async () => {
    // Setup: Variant with price 50.00 in DB
    const variant = await prisma.productVariant.create({
      data: { sku: 'PRICE-TEST', price: 50.00, product: { connect: { id: testProductId } }, store: { connect: { id: testStoreId } } },
    });

    await prisma.variantInventory.create({
      data: { variantId: variant.id, branchId: testBranchId, quantity: 100 },
    });

    // Client tries to submit price 10.00 (attempt to manipulate)
    const result = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [
        { variantId: variant.id, productId: testProductId, quantity: 1, price: 10.00 }, // Client price ignored
      ],
    });

    // Verify total uses DB price (50.00), not client price (10.00)
    expect(result.total).toBeCloseTo(50.00, 2);
  });

  it('should charge the regular price even when a legacy promotional price is stored', async () => {
    // promotionalPrice is no longer part of pricing (campaigns replace it), but the
    // column still exists in the DB — a stale value must never change what is charged.
    const variant = await prisma.productVariant.create({
      data: {
        sku: 'PROMO-TEST',
        price: 100.00,
        promotionalPrice: 75.00,
        product: { connect: { id: testProductId } },
        store: { connect: { id: testStoreId } },
      },
    });

    await prisma.variantInventory.create({
      data: { variantId: variant.id, branchId: testBranchId, quantity: 100 },
    });

    const result = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: variant.id, productId: testProductId, quantity: 1, price: 100 }],
    });

    expect(result.total).toBeCloseTo(100.00, 2);

    const orderItem = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } });
    expect(orderItem.unitPrice.toNumber()).toBeCloseTo(100.00, 2);
    expect(orderItem.lineDiscount.toNumber()).toBeCloseTo(0, 2);
  });

  it('should track inventory movement with balance', async () => {
    const variant = await prisma.productVariant.create({
      data: { sku: 'BALANCE-TEST', price: 10, product: { connect: { id: testProductIdWithTracking } }, store: { connect: { id: testStoreId } } },
    });

    // Set initial quantity to 100
    await prisma.variantInventory.create({
      data: { variantId: variant.id, branchId: testBranchId, quantity: 100 },
    });

    const result = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: variant.id, productId: testProductIdWithTracking, quantity: 3, price: 10 }],
    });

    const movement = await prisma.inventoryMovement.findFirst({
      where: { orderId: result.orderId },
    });

    expect(movement?.quantityDelta).toBe(-3);
    expect(movement?.type).toBe('SALE_DEDUCT');
    expect(movement?.orderId).toBe(result.orderId);
  });

  it('should create type-safe OrderEvent', async () => {
    const result = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: testVariantId1, productId: testProductId, quantity: 1, price: 10 }],
    });

    // PAYMENT_UPDATED is written before CREATED in the same transaction
    const event = await prisma.orderEvent.findFirst({
      where: { orderId: result.orderId, type: 'CREATED' },
    });

    expect(event?.type).toBe('CREATED');
    expect(event?.metadata).toBeDefined();
    const metadata = event?.metadata as any;
    expect(metadata?.channel).toBe('POS');
    expect(metadata?.itemCount).toBe(1);
    expect(metadata?.branchId).toBe(testBranchId);
  });

  it('should link OrderItem to fulfillment', async () => {
    const result = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: testVariantId1, productId: testProductId, quantity: 1, price: 10 }],
    });

    const orderItem = await prisma.orderItem.findFirst({
      where: { orderId: result.orderId },
      include: { fulfillment: true },
    });

    expect(orderItem?.fulfillmentId).toBeDefined();
    expect(orderItem?.fulfillment.type).toBe('PICKUP');
    expect(orderItem?.fulfillment.status).toBe('COMPLETED');
  });
});
