import React, { Suspense, lazy } from 'react';

const ChristmasOverlay = lazy(() => import('./ChristmasOverlay'));
const FiestasPatriasOverlay = lazy(() => import('./FiestasPatriasOverlay'));

export default function SeasonalThemeLayer({ theme }) {
  if (theme === 'christmas') {
    return (
      <Suspense fallback={null}>
        <ChristmasOverlay />
      </Suspense>
    );
  }

  if (theme === 'fiestas_patrias') {
    return (
      <Suspense fallback={null}>
        <FiestasPatriasOverlay />
      </Suspense>
    );
  }

  return null;
}
