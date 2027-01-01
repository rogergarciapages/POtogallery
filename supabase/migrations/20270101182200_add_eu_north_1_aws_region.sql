-- Add AWS Europe (Stockholm / eu-north-1) to allowed AWS regions on profiles and trips.

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_preferred_aws_region_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_preferred_aws_region_check
  CHECK (
    preferred_aws_region = ANY (
      ARRAY[
        'eu-west-1'::text,
        'eu-north-1'::text,
        'eu-south-2'::text,
        'eu-central-1'::text,
        'us-east-1'::text,
        'ap-northeast-1'::text,
        'sa-east-1'::text
      ]
    )
  );

ALTER TABLE public.trips
  DROP CONSTRAINT IF EXISTS trips_aws_region_check;

ALTER TABLE public.trips
  ADD CONSTRAINT trips_aws_region_check
  CHECK (
    aws_region = ANY (
      ARRAY[
        'eu-west-1'::text,
        'eu-north-1'::text,
        'eu-south-2'::text,
        'eu-central-1'::text,
        'us-east-1'::text,
        'ap-northeast-1'::text,
        'sa-east-1'::text
      ]
    )
  );
