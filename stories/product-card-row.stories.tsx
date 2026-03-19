import { NextIntlClientProvider } from 'next-intl';
import React from 'react';

import { ProductCardRow } from '@/features/products/components/product-card-row';
import type { ProductListItem } from '@/features/products/types';
import messages from '@/messages/es.json';
import {
  actionControl,
  booleanControl,
  objectControl,
  textControl,
} from '@/stories/_shared/storybook-controls';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const meta = {
  title: 'Products/ProductCardRow',
  component: ProductCardRow,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="es" messages={messages}>
        <Story />
      </NextIntlClientProvider>
    ),
  ],
  argTypes: {
    product: objectControl,
    subdomain: textControl,
    isSelected: booleanControl,
    onToggleSelect: actionControl('onToggleSelect'),
  },
} satisfies Meta<typeof ProductCardRow>;

export default meta;
type Story = StoryObj<typeof meta>;

const demoProducts = [
  {
    id: 'prod_1',
    name: 'Italcrí — Yogur bebible frutilla 1L (pack x6) con nombre largo',
    brand: 'Italcrí',
    status: 'ACTIVE',
    images: [],
    variants: [
      {
        id: 'var_1',
        sku: 'ITL-YOG-1L-FRU',
        price: 1500,
        promotionalPrice: null,
        cost: null,
        totalStock: 12,
        attributeValues: [{ value: 'Frutilla', attribute: { name: 'Sabor', type: 'TEXT' } }],
      },
      {
        id: 'var_2',
        sku: 'ITL-YOG-1L-VAN',
        price: 1500,
        promotionalPrice: 1200,
        cost: null,
        totalStock: 3,
        attributeValues: [{ value: 'Vainilla', attribute: { name: 'Sabor', type: 'TEXT' } }],
      },
    ],
  },
  {
    id: 'prod_2',
    name: 'Coca-Cola 500ml',
    brand: 'Coca-Cola',
    status: 'DRAFT',
    images: [],
    variants: [
      {
        id: 'var_3',
        sku: 'CC-500',
        price: 900,
        promotionalPrice: null,
        cost: null,
        totalStock: 0,
        attributeValues: [],
      },
    ],
  },
  {
    id: 'prod_3',
    name: 'Caja sorpresa',
    brand: '',
    status: 'ARCHIVED',
    images: [],
    variants: [],
  },
] as unknown as ProductListItem[];

function DemoList({ maxWidth }: { maxWidth?: number }) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  return (
    <div className="flex flex-col gap-2" style={maxWidth ? { maxWidth } : undefined}>
      {demoProducts.map((product) => (
        <ProductCardRow
          key={product.id}
          product={product}
          subdomain="demo"
          storeId="demo-store"
          isSelected={selected.has(product.id)}
          onToggleSelect={(productId) => {
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(productId)) next.delete(productId);
              else next.add(productId);
              return next;
            });
          }}
        />
      ))}
    </div>
  );
}

export const Desktop: Story = {
  args: {
    product: demoProducts[0]!,
    isSelected: false,
    onToggleSelect: () => undefined,
    subdomain: 'demo',
    storeId: 'demo-store',
  },
  render: () => <DemoList />,
};

export const Mobile: Story = {
  args: {
    product: demoProducts[0]!,
    isSelected: false,
    onToggleSelect: () => undefined,
    subdomain: 'demo',
    storeId: 'demo-store',
  },
  render: () => <DemoList maxWidth={390} />,
};

export const Playground: Story = {
  parameters: {
    controls: {
      include: ['product', 'subdomain', 'isSelected'],
    },
  },
  args: {
    product: demoProducts[0]!,
    subdomain: 'demo',
    storeId: 'demo-store',
    isSelected: false,
    onToggleSelect : () => undefined,
  },
  render: (args, { updateArgs }) => {
    const isSelected = args.isSelected ?? false;
    return (
      <div className="flex flex-col gap-2">
        <ProductCardRow
          {...args}
          isSelected={isSelected}
          onToggleSelect={(productId) => {
            updateArgs({ isSelected: !isSelected });
            args.onToggleSelect?.(productId);
          }}
        />
      </div>
    );
  },
};
