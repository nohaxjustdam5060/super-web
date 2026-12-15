import React, { Suspense, lazy } from 'react';

const ChristmasOverlay = lazy(() => import('./ChristmasOverlay'));

export default function SeasonalThemeLayer({ theme }) {
  if (theme !== 'christmas') {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <ChristmasOverlay />
    </Suspense>
  );
}
