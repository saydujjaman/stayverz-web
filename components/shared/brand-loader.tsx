import { getI18n } from "@/lib/i18n/server";

/**
 * Application-level loader: the Stayverz S from the app icon, white,
 * without its orange tile or any container. Page navigation uses skeletons instead.
 */
export async function BrandLoader() {
  const { t } = await getI18n();
  return (
    <div role="status" aria-live="polite" className="flex min-h-[60dvh] flex-col items-center justify-center gap-6">
      <span className="sr-only">{t("loading.app")}</span>
      <span aria-hidden="true" className="relative flex size-24 items-center justify-center">
        <span className="brand-loader-ring absolute inset-0 rounded-full" />
        <svg viewBox="41.86 37.67 92.1 104.66" className="brand-loader-mark h-12 w-auto text-white" fill="currentColor">
          <path d="M85.1425 93.2316L87.9374 90.3962L90.7324 93.2316L97.581 100.175L109.141 111.893L124.594 127.545C127.916 122.656 129.599 117.188 129.599 111.17C129.599 104.067 127.696 98.4539 123.921 94.3166C120.13 90.1794 115.653 87.1703 110.487 85.2608C105.322 83.3656 98.7953 81.5862 90.9228 79.9371C83.928 78.476 78.8648 77.0728 75.7187 75.6985C72.5725 74.3386 70.9921 72.2989 70.9921 69.5648C70.9921 66.8307 72.3237 64.6319 74.9723 62.9249C77.6356 61.2178 81.8646 60.3643 87.674 60.3643C96.9221 60.3643 106.478 62.9972 116.311 68.2484L125.311 46.795C120.291 43.8728 114.482 41.6594 107.883 40.1549C101.283 38.6504 94.5956 37.8982 87.8057 37.8982C77.8698 37.8982 69.4703 39.3593 62.6365 42.2815C55.7881 45.2037 50.6519 49.1674 47.2131 54.1727C43.7743 59.1925 42.0475 64.8054 42.0475 71.0259C42.0475 78.1288 43.9206 83.7707 47.652 87.9512C51.3835 92.1321 55.8613 95.1703 61.0854 97.0798C65.4461 98.6707 70.7287 100.175 76.8893 101.578L78.2795 100.161L85.1278 93.2171L85.1425 93.2316Z" />
          <path d="M122.809 131.263L106.346 114.583L94.7862 102.865L87.9377 95.9357L81.0893 102.865L64.5391 119.631L42.6038 141.866L42.3551 142.112H42.6038H64.5976L86.7964 119.631L87.9377 118.474L89.0791 119.631L109.375 140.203L111.263 142.112H133.52L122.809 131.263Z" />
          <path d="M86.7231 128.962H80.8551V134.763H86.7231V128.962Z" />
          <path d="M94.0977 128.962H88.2297V134.763H94.0977V128.962Z" />
          <path d="M86.7231 136.309H80.8551V142.11H86.7231V136.309Z" />
          <path d="M94.0977 136.309H88.2297V142.11H94.0977V136.309Z" />
        </svg>
      </span>
      <span aria-hidden="true" className="flex gap-1.5">
        {[0, 1, 2].map((dot) => (
          <span key={dot} className="brand-loader-dot size-1.5 rounded-full bg-ink-disabled" style={{ animationDelay: `${dot * 160}ms` }} />
        ))}
      </span>
    </div>
  );
}
