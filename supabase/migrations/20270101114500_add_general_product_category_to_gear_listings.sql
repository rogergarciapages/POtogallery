-- Allow general products (non-photographic items) in the P2P marketplace listings table.
ALTER TABLE public.gear_listings
  DROP CONSTRAINT IF EXISTS gear_listings_category_check;

ALTER TABLE public.gear_listings
  ADD CONSTRAINT gear_listings_category_check
  CHECK (
    category = ANY (
      ARRAY[
        'camera'::text,
        'lens'::text,
        'film'::text,
        'filter'::text,
        'bag'::text,
        'accessory'::text,
        'other'::text,
        'general_product'::text
      ]
    )
  );
