-- Multi-region AWS S3 selection on profiles (default for new trips) and trips (immutable per trip)
alter table public.profiles
  add column if not exists preferred_aws_region text not null default 'eu-west-1'
    check (preferred_aws_region in ('eu-west-1', 'eu-south-2', 'eu-central-1', 'us-east-1', 'ap-northeast-1', 'sa-east-1'));

alter table public.trips
  add column if not exists aws_region text not null default 'eu-west-1'
    check (aws_region in ('eu-west-1', 'eu-south-2', 'eu-central-1', 'us-east-1', 'ap-northeast-1', 'sa-east-1'));
