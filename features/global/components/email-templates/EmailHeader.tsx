import { Heading, Img, Section, Text } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LOGO_URL } from '@/features/global/components/email-templates/constants';

interface EmailHeaderProps {
  subtitle: string;
  heading?: string;
}

export function EmailHeader({ subtitle, heading = 'Lanzate' }: EmailHeaderProps) {
  return (
    <Section className="text-center mb-8">
      <Img
        src={LOGO_URL}
        width={48}
        height={48}
        alt="Lanzate"
        style={{ margin: '0 auto 12px' }}
      />
      <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
        {heading}
      </Heading>
      <Text className="text-gray-400 text-sm m-0">{subtitle}</Text>
    </Section>
  );
}
