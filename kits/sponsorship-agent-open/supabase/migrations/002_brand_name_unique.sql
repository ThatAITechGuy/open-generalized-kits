-- Add unique constraint on brand name for upsert support
ALTER TABLE public.brands ADD CONSTRAINT brands_name_unique UNIQUE (name);
