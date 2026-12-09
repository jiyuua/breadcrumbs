DO $$
DECLARE
  column_type text;
BEGIN
  SELECT data_type INTO column_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'UserPreference'
    AND column_name = 'transportation';

  EXECUTE 'ALTER TABLE "UserPreference" ALTER COLUMN "transportation" DROP DEFAULT';

  IF column_type = 'text' THEN
    EXECUTE $convert$
      ALTER TABLE "UserPreference"
      ALTER COLUMN "transportation" TYPE TEXT[]
      USING CASE
        WHEN "transportation" IS NULL OR btrim("transportation") = ''
          THEN ARRAY[]::TEXT[]
        WHEN ltrim("transportation") LIKE '{%'
          THEN "transportation"::TEXT[]
        WHEN "transportation" LIKE '%,%'
          THEN regexp_split_to_array(btrim("transportation"), '\s*,\s*')
        ELSE ARRAY["transportation"]::TEXT[]
      END
    $convert$;
  ELSIF column_type <> 'ARRAY' THEN
    RAISE EXCEPTION 'Unexpected transportation column type: %', column_type;
  END IF;

  ALTER TABLE "UserPreference"
  ALTER COLUMN "transportation" SET DEFAULT ARRAY[]::TEXT[];
END $$;