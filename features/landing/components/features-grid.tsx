'use client';

import * as motion from 'motion/react-client';
import Image, { type StaticImageData } from 'next/image';

import { Item } from '@/features/global/components/item/item';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import BarcodeImg from '@/features/landing/assets/features/barcode.svg';
import SubdomainsImg from '@/features/landing/assets/features/custom-subdomains.svg';
import DevicesImg from '@/features/landing/assets/features/devices.svg';
import SpeedImg from '@/features/landing/assets/features/speed.svg';
import type { FeatureItem } from '@/features/landing/types/features-grid.types';

const imageMap: Record<FeatureItem['id'], StaticImageData> = {
  barcode: BarcodeImg,
  allinone: DevicesImg,
  domain: SubdomainsImg,
  speed: SpeedImg,
};

const itemVariants = {
  hidden: { opacity: 0, y: 26, scale: 0.5 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring' as const, stiffness: 400, damping: 28 } },
};

export function FeaturesGrid({ items }: { items: FeatureItem[] }) {
  const isMobile = useIsMobile();

  return (
    <motion.div
      className="grid grid-cols-2 gap-3 w-full md:w-2/3 h-full md:h-2/3 max-md:mask-t-from-transparent max-md:mask-t-to-background/80"
      initial="hidden"
      animate="visible"
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.15 } } }}
    >
      {items.map((item) => {
        const img = imageMap[item.id];
        return (
          <motion.div key={item.id} variants={itemVariants}>
            <Item
              variant="muted"
              padding={isMobile ? "sm" : "lg"}
              rounded="lg"
              layout="vertical"
              hover="primary"
              size={isMobile ? "sm" : "lg"}
              icon={<Image src={img} alt="" aria-hidden="true" className={isMobile ? 'size-6' : 'size-16'} />}
              iconSize={isMobile ? "sm" : "2xl"}
              iconVariant="primary"
              label={item.title}
              description={item.description}
              className="h-full shadow-2xl"
            />
          </motion.div>
        );
      })}
    </motion.div>
  );
}
