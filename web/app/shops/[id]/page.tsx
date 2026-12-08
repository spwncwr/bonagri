import Link from "next/link";
import { notFound } from "next/navigation";
import { buildImageUrl } from "../../../lib/media";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MapPinIcon,
  StarIcon,
  StoreIcon,
  VerifiedIcon,
} from "../../../components/mobile/icons";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://" + "localhost" + ":3000";

type StorefrontProduct = {
  id: string;
  name: string;
  unit: string;
  price: string;
  imageUrl: string | null;
  ratingAverage?: number | null;
  ratingCount?: number;
  category: { name: string };
  inventory: { quantity: number; reservedQuantity: number } | null;
};

type Storefront = {
  id: string;
  businessName: string;
  description: string | null;
  logoUrl: string | null;
  city: string | null;
  province: string | null;
  verified: boolean;
  createdAt: string;
  products: StorefrontProduct[];
};

async function loadStorefront(id: string): Promise<Storefront | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/suppliers/${encodeURIComponent(id)}/storefront`,
      { cache: "no-store" },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Unable to load shop");
    return (await response.json()) as Storefront;
  } catch {
    return null;
  }
}

function formatPrice(value: string) {
  return `R ${Number(value).toFixed(2)}`;
}

// Public destination for FEATURED_SHOPS promotions. It shows only the public
// storefront payload (no owner data); adding to cart still happens inside the
// guarded product screen.
export default async function ShopPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const shop = await loadStorefront(id);

  if (!shop) {
    notFound();
  }

  const logo = buildImageUrl(shop.logoUrl, 160);

  // Shop-level rating: review-weighted average across rated listings (only
  // products that carry a count contribute — unrated ones stay silent).
  const rated = shop.products.filter(
    (product) => (product.ratingCount ?? 0) > 0 && product.ratingAverage != null,
  );
  const totalReviews = rated.reduce(
    (sum, product) => sum + (product.ratingCount ?? 0),
    0,
  );
  const avgRating =
    totalReviews > 0
      ? rated.reduce(
          (sum, product) =>
            sum + Number(product.ratingAverage) * (product.ratingCount ?? 0),
          0,
        ) / totalReviews
      : null;
  const memberSince = new Date(shop.createdAt).toLocaleDateString("en-ZA", {
    month: "long",
    year: "numeric",
  });

  return (
    <main className="min-h-screen bg-[#f7f9f6] pb-16 text-[#17251b]">
      {/* ── Hero: emerald gradient banner the profile card overlaps ── */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#17633a] via-[#1f7c49] to-[#2d9d5e]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 bottom-0 h-44 w-44 rounded-full bg-white/5 blur-xl"
        />
        <div className="relative mx-auto max-w-5xl px-4 pb-20 pt-5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-white/80 transition hover:text-white"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" strokeWidth={2.6} />
            BonAgri marketplace
          </Link>
        </div>
      </header>

      {/* ── Profile card, pulled up over the banner ── */}
      <section className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 sm:px-6">
        <div className="rounded-3xl border border-[#e3e8e1] bg-white p-5 shadow-[0_20px_50px_-24px_rgba(23,99,58,0.45)] sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-3xl border border-[#e3e8e1] bg-gradient-to-br from-[#eef6f0] to-[#dfeee3] shadow-lg ring-4 ring-white">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo}
                  alt={shop.businessName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-3xl font-black text-[#17633a]">
                  {shop.businessName.slice(0, 1)}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                  {shop.businessName}
                </h1>
                {shop.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#dcf0e2] px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-[#17633a]">
                    <VerifiedIcon className="h-3 w-3" strokeWidth={2.6} />
                    Business verified
                  </span>
                ) : null}
              </div>

              {shop.city || shop.province ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5d695f]">
                  <MapPinIcon className="h-4 w-4" strokeWidth={2} />
                  {[shop.city, shop.province].filter(Boolean).join(", ")}
                </p>
              ) : null}

              {shop.description ? (
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d5a50]">
                  {shop.description}
                </p>
              ) : null}
            </div>
          </div>

          {/* stat strip: listings, rating, tenure */}
          <dl
            className={`mt-6 grid grid-cols-2 gap-3 border-t border-[#eef1ec] pt-5 ${
              avgRating !== null ? "sm:grid-cols-3" : "sm:grid-cols-2"
            }`}
          >
            <div className="rounded-2xl bg-[#f4f7f2] px-4 py-3">
              <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-[#7b867d]">
                Listings
              </dt>
              <dd className="mt-0.5 text-lg font-black text-[#17251b]">
                {shop.products.length}
                <span className="ml-1.5 text-[11px] font-bold text-[#7b867d]">
                  live on the market
                </span>
              </dd>
            </div>

            {avgRating !== null ? (
              <div className="rounded-2xl bg-[#f4f7f2] px-4 py-3">
                <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-[#7b867d]">
                  Rating
                </dt>
                <dd className="mt-0.5 flex items-center gap-1.5 text-lg font-black text-[#17251b]">
                  <StarIcon
                    className="h-4 w-4 text-[#eab308]"
                    strokeWidth={2.2}
                  />
                  {avgRating.toFixed(1)}
                  <span className="text-[11px] font-bold text-[#7b867d]">
                    · {totalReviews}{" "}
                    {totalReviews === 1 ? "review" : "reviews"}
                  </span>
                </dd>
              </div>
            ) : null}

            <div className="rounded-2xl bg-[#f4f7f2] px-4 py-3">
              <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-[#7b867d]">
                On BonAgri since
              </dt>
              <dd className="mt-0.5 text-lg font-black text-[#17251b]">
                {memberSince}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ── Listings ── */}
      <section className="mx-auto max-w-5xl px-4 pt-9 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#7b867d]">
            Products
          </h2>
          <span className="rounded-full border border-[#e3e8e1] bg-white px-3 py-1 text-[10px] font-black uppercase tracking-[0.1em] text-[#7b867d]">
            {shop.products.length}{" "}
            {shop.products.length === 1 ? "listing" : "listings"}
          </span>
        </div>

        {shop.products.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-[#cbd5ca] bg-white p-10 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eef6f0] text-[#17633a]">
              <StoreIcon className="h-7 w-7" strokeWidth={2} />
            </span>
            <p className="mt-4 text-sm font-black text-[#243229]">
              This shop has no active products right now
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex rounded-xl bg-[#17633a] px-5 py-2.5 text-xs font-black text-white transition hover:bg-[#0f4d2b]"
            >
              Browse the marketplace
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {shop.products.map((product) => {
              const image = buildImageUrl(product.imageUrl, 480);
              const available =
                (product.inventory?.quantity ?? 0) -
                (product.inventory?.reservedQuantity ?? 0);

              return (
                <Link
                  key={product.id}
                  href={`/products/${product.id}`}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#e3e8e1] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#cfe3d4] hover:shadow-[0_18px_40px_-20px_rgba(23,99,58,0.35)]"
                >
                  <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-[#f2f6f1] to-[#e7eee6]">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/85 text-2xl font-black text-[#17633a] shadow-sm">
                          {product.name.slice(0, 1)}
                        </span>
                      </div>
                    )}
                    {available <= 0 ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                        <span className="rounded-full bg-[#17251b] px-3 py-1 text-[10px] font-black uppercase tracking-wide text-white">
                          Out of stock
                        </span>
                      </div>
                    ) : available <= 5 ? (
                      <span className="absolute left-2 top-2 rounded-full bg-[#fff4e0] px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#a16207] shadow-sm">
                        Only {available} left
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col p-3.5">
                    <span className="w-fit rounded-full bg-[#f1f5ef] px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#7b867d]">
                      {product.category.name}
                    </span>
                    <h3 className="mt-1.5 line-clamp-2 text-[13px] font-bold leading-snug text-[#243229] transition group-hover:text-[#17633a]">
                      {product.name}
                    </h3>

                    {(product.ratingCount ?? 0) > 0 ? (
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#7b867d]">
                        <StarIcon
                          className="h-3.5 w-3.5 text-[#eab308]"
                          strokeWidth={2.2}
                        />
                        {Number(product.ratingAverage ?? 0).toFixed(1)}
                        <span className="font-semibold text-[#9aa69c]">
                          ({product.ratingCount})
                        </span>
                      </p>
                    ) : null}

                    <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
                      <p className="text-base font-black text-[#17633a]">
                        {formatPrice(product.price)}
                        <span className="ml-1 text-[10px] font-bold text-[#7b867d]">
                          / {product.unit}
                        </span>
                      </p>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eef6f0] text-[#17633a] opacity-0 transition group-hover:opacity-100">
                        <ArrowRightIcon className="h-4 w-4" strokeWidth={2.2} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
